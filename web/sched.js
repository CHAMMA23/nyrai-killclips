/**
 * @typedef {"off" | "setup" | "paced" | "unpaced"} DrainKind
 * @typedef {"off" | "hold" | "free" | "abort"} UploadKind
 * @typedef {"hold" | "alive" | "wait" | "final" | "hub" | "busy"} LaneKind
 * @typedef {{ kind: LaneKind, share: number, kbps: number, targetMs: number, burstMs: number, probe: "episode" | "cold" | false, confirmed: boolean, msgBytes: number }} LaneMode
 * @typedef {{ kind: DrainKind, until: number }} EncodeWindow
 * @typedef {{ capture: boolean, drain: DrainKind, until: number, upload: UploadKind, at: number, fitBy?: number, lane?: LaneMode, encode?: EncodeWindow }} Plan
 * @typedef {{ state: string, endsAt: number, phaseAt: number, recording: boolean, alive: boolean, frozen: boolean, timeout: boolean, isFinal: boolean, modeType?: string }} GamePhase
 * @typedef {{ kind: "hub" | "continue" | "other", idle: boolean }} Where
 * @typedef {{ boardLeadMs: number, swapLeadMs: number, tailMs: number, seatTailMs: number, timeoutTailMs: number }} Windows
 * @typedef {{ relay: object, newer: boolean, mbps: number, confirmed: boolean }} LaneInput
 * @typedef {{ now: number, tier: string | null, deadline: boolean, setupDone: boolean, settled: boolean, capturing: boolean, game: GamePhase | null, where: Where | null, windows: Windows, liveStartModes: string[], lane?: LaneInput, encode?: boolean, fightHold?: boolean }} PlanInput
 */

export const END_PHASES = new Set([
  'WINNER_PREVIEW',
  'REQUEST_DOUBLE',
  'DOUBLE_MAP_VOTE',
  'ELO_PROGRESSION',
]);
const LINGER_STATES = new Set(['STARTING', 'ACTIVE', 'SCOREBOARD']);
const FIT_STATES = new Set(['STARTING', 'SCOREBOARD', 'SWITCH_SIDES']);
const OFF = { kind: 'off', until: 0 };
const PACED = { kind: 'paced', until: Number.POSITIVE_INFINITY };

/**
 * @param {GamePhase} g
 * @returns {boolean}
 */
export function isLive(g) {
  return (
    g.recording &&
    g.alive &&
    !g.frozen &&
    ((g.state === 'STARTING' && !g.timeout) || g.state === 'ACTIVE')
  );
}

/**
 * @param {GamePhase} g
 * @param {number} leftAt
 * @param {number} postEnd
 * @param {number} lingerMs
 * @returns {number}
 */
export function lingerUntil(g, leftAt, postEnd, lingerMs) {
  if (!g.recording || g.frozen || !LINGER_STATES.has(g.state)) return 0;
  return Math.min(leftAt + lingerMs, postEnd);
}

/**
 * @param {UploadKind} upload
 * @returns {Plan}
 */
const closed = (upload) => ({
  capture: false,
  drain: 'off',
  until: 0,
  upload,
  at: 0,
});

/**
 * @param {PlanInput} s
 * @param {DrainKind} pace
 * @param {number} from
 * @param {number} endsAt
 * @param {number} tail
 * @param {UploadKind} upload
 * @returns {Plan}
 */
function between(s, pace, from, endsAt, tail, upload) {
  const until = endsAt - tail;
  if (!endsAt || s.now >= until) return closed(upload);
  if (s.now < from) return { capture: false, drain: 'off', until, upload, at: from };
  return {
    capture: false,
    drain: s.settled ? pace : 'off',
    until,
    upload,
    at: until,
  };
}

/**
 * @param {PlanInput} s
 * @returns {Plan}
 */
function built(s) {
  if (!s.tier) return closed('off');
  if (!s.deadline)
    return {
      capture: false,
      drain: s.setupDone ? 'off' : 'setup',
      until: Number.POSITIVE_INFINITY,
      upload: 'off',
      at: 0,
    };

  const g = s.game;
  if (s.capturing || (g && isLive(g)))
    return {
      capture: true,
      drain: 'off',
      until: 0,
      upload: g?.state === 'STARTING' && !s.liveStartModes.includes(g.modeType) ? 'free' : 'hold',
      at: 0,
    };
  if (!g) {
    if (!s.where) return closed('hold');
    return {
      capture: false,
      drain: s.settled && (s.setupDone || s.where.kind !== 'other') ? 'paced' : 'off',
      until: Number.POSITIVE_INFINITY,
      upload: 'free',
      at: 0,
    };
  }

  if (g.frozen) return closed('hold');

  const w = s.windows;
  const fast = s.tier === 'standard' && !s.fightHold ? 'unpaced' : 'paced';
  switch (g.state) {
    case 'INIT':
      return s.setupDone
        ? closed('hold')
        : {
            capture: false,
            drain: 'setup',
            until: Number.POSITIVE_INFINITY,
            upload: 'hold',
            at: 0,
          };
    case 'SEAT_SELECT':
      return s.setupDone ? closed('hold') : between(s, 'setup', 0, g.endsAt, w.seatTailMs, 'hold');
    case 'STARTING':
      if (!g.timeout) return closed('hold');
      return s.setupDone
        ? between(s, 'paced', 0, g.endsAt, w.timeoutTailMs, 'free')
        : closed('free');
    case 'SCOREBOARD':
      return between(s, fast, g.phaseAt + w.boardLeadMs, g.endsAt, w.tailMs, 'free');
    case 'SWITCH_SIDES':
      return between(s, fast, g.phaseAt + w.swapLeadMs, g.endsAt, w.tailMs, 'free');
    default:
      return END_PHASES.has(g.state)
        ? between(s, fast, g.phaseAt, g.endsAt, w.tailMs, 'free')
        : {
            capture: false,
            drain: s.settled ? 'paced' : 'off',
            until: Number.POSITIVE_INFINITY,
            upload: 'free',
            at: 0,
          };
  }
}

/**
 * @param {PlanInput} s
 * @param {GamePhase | null} g
 * @returns {number}
 */
const fightFrom = (s, g) =>
  g?.state === 'STARTING' && g.alive && !g.timeout && g.endsAt
    ? g.endsAt - s.lane.relay.aliveLeadMs
    : 0;

/**
 * @param {PlanInput} s
 * @returns {LaneKind}
 */
export function laneKind(s) {
  if (!s.tier || !s.deadline) return 'hold';
  const g = s.game;
  const liveStart = !!g && s.liveStartModes.includes(g.modeType);
  const from = fightFrom(s, g);
  const lead = from > 0 && s.now >= from;
  if (s.capturing) return g?.state === 'STARTING' && !liveStart && !lead ? 'wait' : 'alive';
  if (!g) {
    if (!s.where) return 'hold';
    if (!s.where.idle || s.where.kind === 'other') return 'busy';
    return s.where.kind === 'hub' ? 'hub' : 'final';
  }
  switch (g.state) {
    case 'INIT':
      return 'hold';
    case 'STARTING':
      return (liveStart && g.alive && !g.timeout) || lead ? 'alive' : 'wait';
    case 'ACTIVE':
      return g.alive ? 'alive' : 'wait';
    case 'SCOREBOARD':
      return g.isFinal ? 'final' : 'wait';
    case 'SEAT_SELECT':
    case 'SPAWNING':
    case 'SWITCH_SIDES':
      return 'wait';
    default:
      return END_PHASES.has(g.state) ? 'final' : 'hold';
  }
}

/**
 * @param {LaneKind} kind
 * @param {LaneInput} lane
 * @returns {LaneMode}
 */
export function laneMode(kind, lane) {
  const r = lane.relay;
  const base = r.lanes[kind];
  const c = lane.newer ? { ...base, ...base.newer } : base;
  if (
    (kind === 'alive' || kind === 'busy') &&
    ((!lane.confirmed && lane.mbps <= r.uplinkMbps) || lane.mbps * c.burstMs * 125 < r.msgMin)
  )
    return {
      kind,
      share: 0,
      kbps: r.thinKbps,
      targetMs: 0,
      burstMs: 0,
      probe: false,
      confirmed: lane.confirmed,
      msgBytes: r.msgMin,
    };
  return {
    kind,
    share: c.share ?? 0,
    kbps: c.kbps ?? 0,
    targetMs: c.targetMs ?? 0,
    burstMs: c.burstMs ?? 0,
    probe: c.probe ?? false,
    confirmed: lane.confirmed,
    msgBytes: c.msgBytes ?? 0,
  };
}

/**
 * @param {PlanInput} s
 * @param {Plan} p
 * @returns {{ upload: UploadKind, fitBy: number }}
 */
function fallback(s, p) {
  if (p.upload === 'free') return { upload: 'free', fitBy: Number.POSITIVE_INFINITY };
  if (p.upload === 'off') return { upload: 'off', fitBy: 0 };
  const g = s.game;
  if (
    p.capture ||
    !g ||
    g.frozen ||
    !g.endsAt ||
    !FIT_STATES.has(g.state) ||
    (g.state === 'STARTING' && !g.timeout)
  )
    return { upload: 'hold', fitBy: 0 };
  return { upload: 'free', fitBy: g.endsAt };
}

/**
 * @param {PlanInput} s
 * @param {GamePhase} g
 * @returns {EncodeWindow}
 */
function settledFast(s, g) {
  const until = g.endsAt - s.windows.tailMs;
  if (!g.endsAt || s.now >= until || !s.settled || s.tier !== 'standard' || s.fightHold)
    return PACED;
  return { kind: 'unpaced', until };
}

/**
 * @param {PlanInput} s
 * @param {Plan} p
 * @returns {EncodeWindow}
 */
function encodeWindow(s, p) {
  if (!s.tier || !s.deadline) return OFF;
  if (s.fightHold && s.capturing) return OFF;
  const g = s.game;
  const drain = p.drain === 'off' ? OFF : { kind: p.drain, until: p.until };
  if (!g) return drain;
  if (g.frozen) return OFF;
  switch (g.state) {
    case 'INIT':
    case 'SEAT_SELECT':
      return OFF;
    case 'STARTING':
      return g.timeout ? drain : PACED;
    case 'SCOREBOARD':
    case 'SWITCH_SIDES':
      return s.capturing ? PACED : settledFast(s, g);
    default:
      return END_PHASES.has(g.state) && !s.capturing ? settledFast(s, g) : PACED;
  }
}

/**
 * @param {PlanInput} s
 * @returns {Plan}
 */
export function plan(s) {
  const p = built(s);
  const e = s.encode && { encode: encodeWindow(s, p) };
  if (!s.lane) return e ? { ...p, ...e } : p;
  const from = fightFrom(s, s.game);
  return {
    ...p,
    ...fallback(s, p),
    lane: laneMode(laneKind(s), s.lane),
    ...(s.now < from && { at: p.at ? Math.min(p.at, from) : from }),
    ...e,
  };
}
