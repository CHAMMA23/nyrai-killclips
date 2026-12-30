import { keepSamples, uplinkMbps } from './lane.js';
import { END_PHASES, plan } from './sched.js';
import { onMatchEnd, onStrike, onVerdict, pairStat, sd, verdict } from './tier.js';

const RESOURCE = GetParentResourceName();
const MiB = 1 << 20;
const BACKOFF_MS = [5000, 30000, 120000];
const SIGN_REUSE_MARGIN_MS = 60000;
const UPLOAD_BASE_MS = 20000;
const UPLOAD_BYTES_PER_MS = 25;
const MAX_HUD_CHARS = 349528;
const LABELS = {
  SEAT_SELECT: 'seat',
  STARTING: 'timeout',
  SWITCH_SIDES: 'swap',
  ACTIVE: 'dead',
  SPAWNING: 'spawn',
};
const ENCODE_LABELS = {
  SPAWNING: 'spawn',
  STARTING: 'countdown',
  ACTIVE: 'dead',
};
const DROPS = ['bad', 'few', 'work', 'pin', 'warm'];

const epoch = () => performance.timeOrigin + performance.now();
const unix = () => Math.round(epoch() / 1000);

/**
 * @param {number} v
 * @param {number} d
 * @returns {number}
 */
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

/**
 * @param {Float64Array} sorted
 * @param {number} q
 * @returns {number | null}
 */
const pct = (sorted, q) =>
  sorted.length ? round(sorted[Math.ceil(q * sorted.length) - 1], 0) : null;

/**
 * @param {string} name
 * @param {object} data
 * @param {AbortSignal} [signal]
 * @returns {Promise<any>}
 */
async function lua(name, data, signal) {
  const res = await fetch(`https://${RESOURCE}/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify(data),
    signal,
  });
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const freshLaneHealth = () => ({
  bytes: 0,
  ms: 0,
  toR2: [],
  downs: 0,
  tickMs: 0,
});

const freshHealth = () => ({
  upBytes: 0,
  upCount: 0,
  upAborts: 0,
  upMs: 0,
  shadowDeleted: 0,
  settleWaits: [],
  busyPauses: 0,
  hudTagged: 0,
  hudMissing: 0,
  signRefused: 0,
  expired: 0,
});

let cfg = null;
let capture = null;
let io = null;
let seq = 0;
let beatGen = 0;
let prepareId = 0;
let H = freshHealth();
let LH = freshLaneHealth();
const waits = new Map();
const hudWant = new Set();
const P = {
  tier: null,
  deadline: false,
  preparing: false,
  held: false,
  settled: false,
  capturing: false,
  where: null,
  game: null,
  backlog: { clips: 0, setupDone: false },
  watch: { settle: false, hub: false },
  window: { kind: 'off', until: 0, label: '' },
  timer: 0,
  firstMoment: 0,
  lostPending: false,
  wanted: false,
  wantedAt: 0,
  drainOpen: false,
  plan: null,
  fightHold: false,
};
const U = {
  kind: 'off',
  queue: [],
  busy: false,
  running: null,
  timer: 0,
  top: 0,
};
const L = {
  on: false,
  mode: '',
  chrome: 0,
  samples: [],
  mbps: 0,
  confirmed: false,
  tokens: new Map(),
  shots: new Map(),
  downUntil: 0,
  fails: 0,
  acked: 0,
  atEnd: null,
};
const E = {
  want: false,
  on: false,
  why: null,
  worker: null,
  prepareId: 0,
  window: { kind: 'off', until: 0, label: '' },
};
const freshMatch = () => ({
  pairs: { n: 0, s: 0, q: 0 },
  pool: { n: 0, s: 0, q: 0 },
  d: [],
  off: 0,
  pins: 0,
  held: P.fightHold,
});
const T = {
  mode: 0,
  rec: null,
  next: null,
  saved: null,
  ses: null,
  act: null,
  strike: null,
  gen: 0,
  run: false,
  warm: false,
  blocks: new Map(),
  acc: { n: 0, s: 0, q: 0 },
  sum: {
    fps: [
      [0, 0],
      [0, 0],
    ],
    fed: [0, 0],
    w: [0, 0],
    s: [0, 0],
    e: [],
    t: [0, 0],
    drop: [0, 0, 0, 0, 0],
  },
  match: freshMatch(),
  v: null,
  vn: null,
  hold: null,
  done: false,
};

function saveTier() {
  const s = JSON.stringify(T.rec);
  if (s === T.saved) return;
  T.saved = s;
  lua('kvp', { tierState: s });
}

/**
 * @param {(rec: object, ses: { rung: string, probe: boolean }) => object} fn
 */
function act(fn) {
  const s = T.act;
  if (!s) return;
  const prev = T.next;
  T.next = fn(prev, s);
  const c = T.next.cap[s.rung];
  if (c && c !== prev.cap[s.rung]) T.act = null;
  else if (T.next.t === s.rung) T.act = { rung: s.rung, probe: false };
  if (T.mode === 2) {
    T.rec = T.next;
    saveTier();
  }
}

/**
 * @param {Worker} target
 * @param {string} t
 * @param {object} args
 * @returns {Promise<any>}
 */
function call(target, t, args) {
  return new Promise((resolve) => {
    const id = ++seq;
    waits.set(id, resolve);
    if (target === capture && t === 'prepare') prepareId = id;
    if (target === E.worker && t === 'prepare') E.prepareId = id;
    target.postMessage({ ...args, t, id });
  });
}

function onMessage(event) {
  const d = event.data;
  if (d.ev) {
    onEvent(d);
    return;
  }
  const resolve = waits.get(d.id);
  waits.delete(d.id);
  resolve?.(d.out);
}

function workers() {
  capture = new Worker('capture.worker.js', { type: 'module' });
  io = new Worker('io.worker.js', { type: 'module' });
  const channel = new MessageChannel();
  capture.postMessage({ t: 'init', port: channel.port1 }, [channel.port1]);
  io.postMessage({ t: 'init', port: channel.port2 }, [channel.port2]);
  if (L.on) io.postMessage({ t: 'lane', cfg: cfg.relay });
  capture.onmessage = onMessage;
  io.onmessage = onMessage;
  capture.onerror = (e) => {
    console.error(`killclips capture worker: ${e.message} ${e.filename}:${e.lineno}`);
    const resolve = waits.get(prepareId);
    waits.delete(prepareId);
    resolve?.({ error: e.message });
  };
  io.onerror = (e) => console.error(`killclips io worker: ${e.message} ${e.filename}:${e.lineno}`);
}

/**
 * @param {string} tier
 * @returns {Promise<string>}
 */
async function startEncoder(tier) {
  E.worker = new Worker('encode.worker.js', { type: 'module' });
  E.worker.onmessage = onMessage;
  E.worker.onerror = (e) => {
    console.error(`killclips encode worker: ${e.message} ${e.filename}:${e.lineno}`);
    const resolve = waits.get(E.prepareId);
    waits.delete(E.prepareId);
    resolve?.({ ok: false, why: 'worker' });
  };
  const timer = setTimeout(() => {
    const resolve = waits.get(E.prepareId);
    waits.delete(E.prepareId);
    resolve?.({ ok: false, why: 'timeout' });
  }, cfg.encoderPrepareMs);
  const out = await call(E.worker, 'prepare', {
    cfg,
    chain: cfg.tiers[tier].chain,
  });
  clearTimeout(timer);
  if (!out.ok) {
    E.worker.terminate();
    E.worker = null;
    return out.why;
  }
  const toIo = new MessageChannel();
  const toCapture = new MessageChannel();
  io.postMessage({ t: 'init', port: toIo.port1 }, [toIo.port1]);
  capture.postMessage({ t: 'encoder', port: toCapture.port1 }, [toCapture.port1]);
  E.worker.postMessage({ t: 'ports', io: toIo.port2, capture: toCapture.port2 }, [
    toIo.port2,
    toCapture.port2,
  ]);
  E.on = true;
  return 'on';
}

/**
 * @param {boolean} on
 */
function beats(on) {
  const gen = ++beatGen;
  if (!on) return;
  const beat = () => {
    if (gen !== beatGen) return;
    capture.postMessage({ t: 'beat' });
    requestAnimationFrame(beat);
  };
  requestAnimationFrame(beat);
}

/**
 * @param {object} d
 */
function onEvent(d) {
  if (d.ev === 'beats') {
    beats(d.on);
    P.capturing = d.on;
    update();
  } else if (d.ev === 'lost') {
    for (const s of d.seqs) unpin(`${d.gameId}:${s}`);
    P.lostPending = true;
    lua('lost', { gameId: d.gameId, seqs: d.seqs });
    update();
  } else if (d.ev === 'backlog') {
    P.backlog = { clips: d.clips, setupDone: d.setupDone };
    update();
  } else if (d.ev === 'clipReady') {
    clipReady(d);
  } else if (d.ev === 'strike') {
    T.strike = d.why;
    if (T.mode !== 2) {
      T.rec = onStrike(T.rec, T.ses, unix(), cfg.tierRules);
      saveTier();
    }
    act((r, s) => onStrike(r, s, unix(), cfg.tierRules));
  } else if (d.ev === 'lane') {
    laneEvent(d);
  } else if (d.ev === 'error') {
    console.error(`killclips ${d.where}: ${d.message}`);
  }
}

/**
 * @param {number} t
 * @returns {boolean}
 */
const gatePending = (t) => !P.firstMoment || t < P.firstMoment + cfg.firstCallJitterMs;

const hubIdle = () => !P.game && P.settled && P.where?.kind === 'hub' && P.where.idle;

function noteFirstMoment() {
  if (!P.firstMoment && P.watch.hub && P.watch.settle && hubIdle()) P.firstMoment = epoch();
}

/**
 * @returns {string}
 */
function label() {
  if (!P.deadline) return 'setup';
  const g = P.game;
  if (!g) return P.where?.kind ?? '';
  if (g.state === 'SCOREBOARD') return g.isFinal ? 'end' : 'board';
  return END_PHASES.has(g.state) ? 'end' : (LABELS[g.state] ?? '');
}

/**
 * @returns {string}
 */
function encodeLabel() {
  const g = P.game;
  if (!P.deadline || !g || (g.state === 'STARTING' && g.timeout)) return label();
  if (g.state === 'ACTIVE' && g.alive) return 'fight';
  return ENCODE_LABELS[g.state] ?? label();
}

/**
 * @param {boolean} wanted
 * @param {boolean} open
 * @param {number} t
 */
function settleStats(wanted, open, t) {
  if (wanted && !P.wanted) P.wantedAt = t;
  if (wanted && open && !P.drainOpen && P.wantedAt) {
    H.settleWaits.push(t - P.wantedAt);
    P.wantedAt = 0;
  }
  if (wanted && !open && P.drainOpen) H.busyPauses++;
  P.wanted = wanted;
  P.drainOpen = open;
}

/**
 * @param {{ drain: string, encode?: { kind: string } }} open
 * @param {{ encode: { kind: string } } | null} shut
 * @param {number} t
 * @param {boolean} drainWork
 */
function watch(open, shut, t, drainWork) {
  if (P.lostPending && !gatePending(t)) P.lostPending = false;
  const gate = !!P.tier && gatePending(t) && (U.queue.length > 0 || P.lostPending);
  const hub = P.deadline && !P.game && (drainWork || U.queue.length > 0 || gate || P.held);
  const gated = open.drain !== 'off' || (!!shut && open.encode.kind !== shut.encode.kind);
  const settle = P.deadline && ((drainWork && gated) || ((gate || P.held) && !P.game));
  if (hub === P.watch.hub && settle === P.watch.settle) return;
  if (!hub) P.where = null;
  if (!settle) P.settled = false;
  P.watch = { settle, hub };
  lua('watch', P.watch);
}

function update() {
  if (!cfg) return;
  if (P.held && hubIdle()) {
    P.held = false;
    capture.postMessage({ t: 'resume' });
  }
  const t = epoch();
  const input = {
    now: t,
    tier: P.tier,
    deadline: P.deadline,
    setupDone: P.backlog.setupDone,
    settled: P.settled,
    capturing: P.capturing,
    game: P.game,
    where: P.where,
    windows: cfg.windows,
    liveStartModes: cfg.liveStartModes,
    fightHold: P.fightHold,
    ...(L.on && {
      lane: {
        relay: cfg.relay,
        newer: L.chrome >= cfg.relay.newerChrome,
        mbps: L.mbps,
        confirmed: L.confirmed,
      },
    }),
    ...(E.on && { encode: true }),
  };
  const p = plan(input);
  const open = plan({ ...input, settled: true });
  const drainWork = !!P.tier && (!P.backlog.setupDone || P.backlog.clips > 0);
  const kind = (q) => (E.on ? q.encode.kind : q.drain);
  settleStats(drainWork && kind(open) !== 'off', kind(p) !== 'off', t);
  const name = label();
  if (p.drain !== P.window.kind || p.until !== P.window.until || name !== P.window.label) {
    if (!E.on && P.window.kind === 'off' && p.drain !== 'off' && hudWant.size) lua('hudPull', {});
    P.window = { kind: p.drain, until: p.until, label: name };
    capture.postMessage({
      t: 'window',
      kind: p.drain,
      until: p.until,
      label: name,
    });
  }
  if (E.on) pushEncode(p.encode);
  if (L.on) pushLane(p);
  uploads(p);
  watch(open, E.on ? plan({ ...input, settled: false }) : null, t, drainWork);
  clearTimeout(P.timer);
  let next = p.at || Number.POSITIVE_INFINITY;
  if (P.firstMoment && gatePending(t)) next = Math.min(next, P.firstMoment + cfg.firstCallJitterMs);
  P.timer = Number.isFinite(next) ? setTimeout(update, Math.max(0, next - t)) : 0;
  abSync();
}

function abSync() {
  const ab = cfg.tierRules.ab;
  const want =
    T.mode > 0 &&
    E.on &&
    !!P.tier &&
    !P.fightHold &&
    !T.done &&
    encodeLabel() === 'fight' &&
    E.window.kind === 'paced' &&
    P.backlog.clips > 0 &&
    T.match.pairs.n < ab.matchPairs &&
    T.acc.n < ab.maxPairs;
  if (want === T.run) return;
  T.run = want;
  T.gen++;
  if (want) {
    T.blocks = new Map();
    T.warm = true;
  }
  lua('ab', { run: want, gen: T.gen });
}

/**
 * @param {object} a
 * @param {object} b
 */
function addPair(a, b) {
  const ab = cfg.tierRules.ab;
  const pr = pairStat(a, b, T.warm, ab);
  const s = T.sum;
  T.warm = false;
  if (pr.drop) {
    s.drop[DROPS.indexOf(pr.drop)]++;
    return;
  }
  for (const x of T.v ? [T.acc, T.match.pairs] : [T.acc, T.match.pairs, T.match.pool]) {
    x.n++;
    x.s += pr.d;
    x.q += pr.d * pr.d;
  }
  for (const x of [a, b]) {
    const f = s.fps[x.on ? 0 : 1];
    f[0] += x.n;
    f[1] += x.ms;
  }
  s.s[0] += pr.s;
  s.s[1] += pr.s * pr.s;
  for (const [k, e] of pr.e.entries()) {
    if (e === null) continue;
    s.e[k] ??= [0, 0];
    s.e[k][0] += e;
    s.e[k][1]++;
  }
  if (pr.t) s.t[pr.t === 'on' ? 0 : 1]++;
  if (T.match.d.length < ab.keepD) T.match.d.push(Math.round(pr.d * 100));
  const v = T.v ? null : verdict(T.acc, ab);
  if (v) decide(v);
}

/**
 * @param {"s" | "h" | "f" | "u"} v
 */
function decide(v) {
  T.v = v;
  T.vn = T.acc.n;
  T.done = T.mode === 2 || v === 's' || v === 'h';
  act((r, s) => onVerdict(r, s, v, unix(), cfg.tierRules));
  if (v === 's' || v === 'h') {
    P.fightHold = true;
    T.hold = T.acc.n;
    T.match.held = true;
  }
  update();
}

/**
 * @param {object} h
 * @returns {boolean | null}
 */
function lateOf(h) {
  const r = cfg.tierRules.late;
  const x = T.match;
  if (T.ses.rung === 'low' || T.ses.rung === 'hold' || !x.pins || x.held || x.off >= r.maxOff)
    return null;
  return h.backlogClips > 0 && h.oldestAgeS >= r.ageS && (h.drainFpsP50 ?? 0) < r.fps;
}

function abHealth() {
  const a = T.acc;
  const s = T.sum;
  const k = (x) => Math.round(x * 1000);
  return {
    n: a.n,
    m: k(a.s / a.n),
    sd: k(sd(a.n, a.s, a.q)),
    v: T.v,
    vn: T.vn,
    fps: s.fps.map(([n, ms]) => round((n * 1000) / ms, 1)),
    fed: s.fed,
    w: Math.round(s.w[0] / s.w[1]),
    s: [k(s.s[0] / a.n), k(sd(a.n, s.s[0], s.s[1]))],
    e: s.e.map(([x, n]) => k(x / n)),
    t: s.t,
    drop: s.drop,
    off: T.match.off,
    d: T.match.d,
  };
}

/**
 * @param {{ kind: string, until: number }} w
 */
function pushEncode(w) {
  const name = encodeLabel();
  const cur = E.window;
  if (w.kind === cur.kind && w.until === cur.until && name === cur.label) return;
  if (cur.kind === 'off' && w.kind !== 'off' && hudWant.size) lua('hudPull', {});
  E.window = { kind: w.kind, until: w.until, label: name };
  E.worker.postMessage({ t: 'window', ...E.window });
}

/**
 * @param {object} d
 */
function clipReady(d) {
  hudWant.delete(`${d.gameId}:${d.seq}`);
  if (d.hud) H.hudTagged++;
  else H.hudMissing++;
  if (d.shadow) {
    H.shadowDeleted++;
    call(io, 'drop', { gameId: d.gameId, seq: d.seq });
    return;
  }
  if (U.queue.some((c) => c.gameId === d.gameId && c.seq === d.seq)) return;
  U.queue.push({
    gameId: d.gameId,
    seq: d.seq,
    file: d.file,
    bytes: d.bytes,
    offsetMs: d.offsetMs,
    expiresAt: d.expiresAt,
    tries: 0,
    retryAt: 0,
    signed: null,
    signedUntil: 0,
  });
  U.top = Math.max(U.top, d.gameId);
  const rank = (c) => (c.gameId === U.top ? 0 : 1);
  U.queue.sort((a, b) => rank(a) - rank(b) || a.expiresAt - b.expiresAt || a.seq - b.seq);
  update();
}

/**
 * @param {{ upload: string, lane?: { kind: string } }} p
 */
function uploads(p) {
  U.kind = p.upload;
  const stop = L.on
    ? p.lane.kind === 'alive' || p.lane.kind === 'busy'
    : p.upload === 'abort' || p.upload === 'off';
  if (stop && U.running && !U.running.aborting) {
    U.running.aborting = !P.game && P.where?.kind !== 'other' ? 'busy' : 'phase';
    io.postMessage({ t: 'abort' });
  }
  if (L.on) pumpLane();
  else pumpUploads();
}

/**
 * @param {object} clip
 */
function forget(clip) {
  const i = U.queue.indexOf(clip);
  if (i >= 0) U.queue.splice(i, 1);
  unpin(`${clip.gameId}:${clip.seq}`);
}

/**
 * @param {string} key
 */
function unpin(key) {
  hudWant.delete(key);
  L.tokens.delete(key);
  L.shots.delete(key);
}

/**
 * @param {object} clip
 */
function backoff(clip) {
  clip.tries++;
  clip.retryAt = epoch() + BACKOFF_MS[Math.min(clip.tries, BACKOFF_MS.length) - 1];
}

/**
 * @param {object} clip
 * @returns {Promise<object | false | null>}
 */
async function sign(clip) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), cfg.signFetchTimeoutMs);
  try {
    return await lua('sign', { gameId: clip.gameId, seq: clip.seq, bytes: clip.bytes }, ctl.signal);
  } catch (e) {
    if (e.name !== 'AbortError' && !(e instanceof TypeError) && !(e instanceof SyntaxError))
      throw e;
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {object} clip
 * @param {number} t
 * @returns {boolean}
 */
const urlOk = (clip, t) => !!clip.signed && clip.signedUntil - SIGN_REUSE_MARGIN_MS > t;

/**
 * @param {object} clip
 * @param {number} t
 * @returns {boolean}
 */
const tokenOk = (clip, t) =>
  (L.tokens.get(`${clip.gameId}:${clip.seq}`)?.until ?? 0) - SIGN_REUSE_MARGIN_MS > t;

/**
 * @param {object} clip
 * @returns {Promise<boolean>}
 */
async function resign(clip) {
  const res = await sign(clip);
  if (res === false) {
    H.signRefused++;
    lua('lost', { gameId: clip.gameId, seqs: [clip.seq] });
    forget(clip);
    await call(io, 'drop', { gameId: clip.gameId, seq: clip.seq });
    return false;
  }
  if (!res) {
    if (gatePending(epoch())) clip.retryAt = epoch() + BACKOFF_MS[0];
    else backoff(clip);
    return false;
  }
  clip.signed = res;
  clip.signedUntil = epoch() + cfg.signTtlSec * 1000;
  if (L.on && res.token)
    L.tokens.set(`${clip.gameId}:${clip.seq}`, {
      token: res.token,
      until: epoch() + res.tokenTtlSec * 1000,
    });
  return true;
}

/**
 * @param {object} clip
 */
async function uploadOne(clip) {
  if (clip.expiresAt <= epoch()) {
    H.expired++;
    forget(clip);
    await call(io, 'drop', { gameId: clip.gameId, seq: clip.seq });
    return;
  }
  if (!urlOk(clip, epoch()) && !(await resign(clip))) return;
  if (U.kind !== 'free') return;
  U.running = clip;
  const out = await call(io, 'upload', {
    file: clip.file,
    url: clip.signed.url,
    headers: {
      'content-type': clip.signed.contentType,
      'content-disposition': clip.signed.disposition,
    },
    timeoutMs: UPLOAD_BASE_MS + clip.bytes / UPLOAD_BYTES_PER_MS,
  });
  const ordered = clip.aborting;
  U.running = null;
  clip.aborting = false;
  if (!out.ok) {
    if (out.status === 0) H.upAborts++;
    if (out.status !== 0 || ordered !== 'phase') backoff(clip);
    return;
  }
  H.upBytes += out.bytes;
  H.upCount++;
  H.upMs += out.ms;
  if (L.on) {
    addSample({ k: 'lb', v: (out.bytes * 8) / out.ms / 1000 });
    landed(clip);
  }
  forget(clip);
  await lua('uploaded', {
    gameId: clip.gameId,
    seq: clip.seq,
    offsetMs: clip.offsetMs,
  });
  await call(io, 'done', { gameId: clip.gameId, seq: clip.seq });
}

async function pumpUploads() {
  if (U.busy || U.kind !== 'free') return;
  const t = epoch();
  const clip = U.queue.find((c) => c.retryAt <= t);
  if (!clip) {
    clearTimeout(U.timer);
    const due = Math.min(...U.queue.map((c) => c.retryAt));
    U.timer = Number.isFinite(due) ? setTimeout(pumpUploads, due - t) : 0;
    return;
  }
  U.busy = true;
  try {
    await uploadOne(clip);
  } finally {
    U.busy = false;
  }
  update();
  pumpUploads();
}

/**
 * @param {object} p
 */
function pushLane(p) {
  P.plan = p;
  const m = p.lane;
  const mode = `${m.kind}:${m.share}:${m.kbps}:${m.targetMs}:${m.burstMs}:${m.probe}:${m.confirmed}:${m.msgBytes}:${L.mbps}`;
  if (mode === L.mode) return;
  L.mode = mode;
  io.postMessage({ t: 'laneMode', ...m, mbps: L.mbps });
}

/**
 * @param {object} clip
 * @param {object} p
 * @param {number} t
 * @returns {boolean}
 */
const fits = (clip, p, t) =>
  t + (cfg.relay.fitScale * clip.bytes * 8) / (L.mbps * 1000) + cfg.relay.fitPadMs <= p.fitBy;

/**
 * @param {string} token
 * @param {object} clip
 * @returns {string}
 */
function relayKey(token, clip) {
  const claims = atob(token.slice(0, token.indexOf('.')).replace(/-/g, '+').replace(/_/g, '/'));
  return `kc/${claims.slice(0, claims.indexOf('|'))}/${clip.gameId}/${clip.seq}.webm`;
}

function relayDown() {
  LH.downs++;
  L.fails++;
  L.downUntil = epoch() + BACKOFF_MS[Math.min(L.fails, BACKOFF_MS.length) - 1];
}

/**
 * @param {object} clip
 * @param {boolean} viaLane
 */
async function laneOne(clip, viaLane) {
  if (!viaLane) {
    await uploadOne(clip);
    return;
  }
  if (clip.expiresAt <= epoch()) {
    H.expired++;
    forget(clip);
    await call(io, 'drop', { gameId: clip.gameId, seq: clip.seq });
    return;
  }
  if (!tokenOk(clip, epoch())) {
    await resign(clip);
    return;
  }
  const { token } = L.tokens.get(`${clip.gameId}:${clip.seq}`);
  const out = await call(io, 'laneSend', {
    gameId: clip.gameId,
    seq: clip.seq,
    file: clip.file,
    key: relayKey(token, clip),
    token,
  });
  if (out.ok) {
    clip.acking = true;
    return;
  }
  if (out.down) {
    relayDown();
    return;
  }
  if (out.e && out.e !== 'busy') L.tokens.delete(`${clip.gameId}:${clip.seq}`);
  backoff(clip);
}

async function pumpLane() {
  const p = P.plan;
  if (U.busy || !p) return;
  const t = epoch();
  const ready = (c) => c.retryAt <= t && !c.acking;
  const viaLane =
    p.lane.share > 0 &&
    L.downUntil <= t &&
    U.queue.find((c) => ready(c) && (tokenOk(c, t) || !urlOk(c, t)));
  const clip = viaLane || (p.upload === 'free' && U.queue.find((c) => ready(c) && fits(c, p, t)));
  if (!clip) {
    clearTimeout(U.timer);
    const due = Math.min(
      ...[
        L.downUntil,
        ...U.queue.map((c) => c.retryAt),
        ...U.queue.map((c) => c.signedUntil - SIGN_REUSE_MARGIN_MS),
      ].filter((x) => x > t),
    );
    U.timer = Number.isFinite(due) ? setTimeout(pumpLane, due - t) : 0;
    return;
  }
  U.busy = true;
  try {
    await laneOne(clip, clip === viaLane);
  } finally {
    U.busy = false;
  }
  update();
  pumpLane();
}

/**
 * @param {[number, number, string][]} samples
 * @param {number} nowSec
 */
function estimate(samples, nowSec) {
  L.samples = keepSamples(samples, nowSec, cfg.relay.samples);
  L.mbps = uplinkMbps(L.samples, cfg.relay.uplinkMbps);
  L.confirmed = L.samples.some((x) => x[2] === 'cap');
}

/**
 * @param {{ k: string, v: number }} sample
 */
function addSample(sample) {
  const now = Math.round(epoch() / 1000);
  estimate([...L.samples, [round(sample.v, 2), now, sample.k]], now);
  lua('kvp', { uplink: JSON.stringify(L.samples) });
}

/**
 * @param {object} d
 */
async function laneEvent(d) {
  const clip = U.queue.find((c) => c.gameId === d.gameId && c.seq === d.seq);
  if (d.k === 'lost') {
    if (clip) {
      clip.acking = false;
      backoff(clip);
    }
    update();
    return;
  }
  L.fails = 0;
  LH.bytes += d.bytes;
  LH.ms += d.ms;
  LH.tickMs = Math.max(LH.tickMs, d.tickMs);
  if (d.sample !== null) addSample(d.sample);
  if (clip) {
    landed(clip);
    forget(clip);
    await lua('uploaded', {
      gameId: clip.gameId,
      seq: clip.seq,
      offsetMs: clip.offsetMs,
    });
    await call(io, 'done', { gameId: clip.gameId, seq: clip.seq });
  }
  update();
}

/**
 * @param {object} clip
 */
function landed(clip) {
  const shot = L.shots.get(`${clip.gameId}:${clip.seq}`);
  if (shot !== undefined) LH.toR2.push(epoch() - shot);
  if (clip.gameId === P.game?.gameId) L.acked++;
}

function laneHealth() {
  const toR2 = Float64Array.from(LH.toR2).sort();
  const out = {
    laneMbps: LH.ms > 0 ? round((LH.bytes * 8) / 1e6 / (LH.ms / 1000), 1) : null,
    msToR2P50: pct(toR2, 0.5),
    msToR2P90: pct(toR2, 0.9),
    upAtEnd: L.atEnd,
    laneDowns: LH.downs,
    laneTickMs: LH.tickMs > 0 ? round(LH.tickMs, 1) : null,
  };
  LH = freshLaneHealth();
  return out;
}

function pageHealth() {
  const out = {
    upMB: round(H.upBytes / MiB, 1),
    upCount: H.upCount,
    upAborts: H.upAborts,
    upMbps: H.upMs > 0 ? round((H.upBytes * 8) / 1e6 / (H.upMs / 1000), 1) : null,
    shadowDeleted: H.shadowDeleted,
    settleWaitP50Ms: pct(Float64Array.from(H.settleWaits).sort(), 0.5),
    busyPauses: H.busyPauses,
    hudTagged: H.hudTagged,
    hudMissing: H.hudMissing,
    signRefused: H.signRefused,
    expired: H.expired,
  };
  H = freshHealth();
  return out;
}

const handlers = {
  async prepare(m) {
    cfg = m.cfg;
    L.on = m.lane === true;
    E.want = m.encode === true;
    if (L.on) estimate(m.uplink ? JSON.parse(m.uplink) : [], Math.round(epoch() / 1000));
    workers();
    P.preparing = true;
    if (m.late) {
      P.deadline = true;
      P.held = true;
      update();
    }
    const out = await call(capture, 'prepare', {
      cfg,
      screen: m.screen,
      aspect: m.aspect,
      tierState: m.tierState ?? null,
      late: m.late === true,
    });
    P.preparing = false;
    P.held = false;
    const { tier, why, tierState, ...info } = out.error ? { tier: null, why: 'worker' } : out;
    L.chrome = info.chrome ?? 0;
    T.mode = m.abMode;
    T.rec = tierState ?? null;
    T.next = T.rec;
    T.saved = m.tierState;
    T.ses = { rung: info.rung, probe: info.probe };
    T.act = T.mode > 0 ? T.ses : null;
    P.fightHold = T.mode > 0 && info.rung === 'hold';
    T.hold = P.fightHold ? 0 : null;
    if (T.rec) saveTier();
    lua('prepared', {
      tier,
      why,
      info: { ...info, nui: [window.innerWidth, window.innerHeight] },
    });
    if (E.want && tier) E.why = L.chrome < cfg.live.minChrome ? 'chrome' : await startEncoder(tier);
    P.tier = tier;
    update();
  },
  deadline() {
    P.deadline = true;
    if (P.preparing) P.held = true;
    capture?.postMessage({ t: 'deadline' });
    update();
  },
  async match(m) {
    if (m.abMode === 0 && T.mode) {
      T.mode = 0;
      T.act = null;
      P.fightHold = false;
      T.hold = null;
    }
    T.match = freshMatch();
    L.acked = 0;
    L.atEnd = null;
    if (!P.firstMoment) P.firstMoment = epoch() - cfg.firstCallJitterMs;
    P.game = {
      gameId: m.gameId,
      modeType: m.modeType,
      state: 'INIT',
      endsAt: 0,
      phaseAt: epoch(),
      recording: false,
      alive: false,
      frozen: false,
      timeout: false,
      isFinal: false,
    };
    update();
    const out = await call(capture, 'match', {
      gameId: m.gameId,
      screen: m.screen,
      aspect: m.aspect,
    });
    if (P.game?.gameId === m.gameId) P.game.recording = !!out.ok;
    lua('recording', { gameId: m.gameId, ok: !!out.ok, why: out.why ?? null });
    update();
  },
  phase(m) {
    const g = P.game;
    if (!g || g.gameId !== m.gameId) return;
    const t = epoch();
    if (m.state !== g.state) g.phaseAt = t;
    Object.assign(g, {
      state: m.state,
      endsAt: m.endsInMs > 0 ? t + m.endsInMs : 0,
      alive: m.alive,
      frozen: m.frozen,
      timeout: m.timeout,
      isFinal: m.isFinal,
    });
    if (L.on && m.state === 'SCOREBOARD' && m.isFinal && L.atEnd === null) L.atEnd = L.acked;
    capture.postMessage({
      t: 'phase',
      gameId: m.gameId,
      state: m.state,
      alive: m.alive,
      frozen: m.frozen,
      timeout: m.timeout,
      round: m.round,
    });
    update();
  },
  where(m) {
    if (!P.watch.hub) return;
    P.where = { kind: m.kind, idle: m.idle };
    noteFirstMoment();
    update();
  },
  settled(m) {
    if (!P.watch.settle) return;
    P.settled = !!m.v;
    noteFirstMoment();
    update();
  },
  fps(m) {
    capture?.postMessage({ t: 'fps', v: m.v });
  },
  pin(m) {
    if (!capture) return;
    const t = epoch();
    if (m.gameId === P.game?.gameId) T.match.pins++;
    hudWant.add(`${m.gameId}:${m.seq}`);
    if (E.on && E.window.kind !== 'off') lua('hudPull', {});
    if (L.on) L.shots.set(`${m.gameId}:${m.seq}`, t - m.ageMs);
    capture.postMessage({
      t: 'pin',
      gameId: m.gameId,
      seq: m.seq,
      shotAt: t - m.ageMs,
      round: m.round,
      expiresAt: t + m.ttlSec * 1000,
      shadow: !!m.shadow,
    });
  },
  token(m) {
    if (!L.on) return;
    L.tokens.set(`${m.gameId}:${m.seq}`, {
      token: m.token,
      until: epoch() + m.ttlSec * 1000,
    });
    update();
  },
  void(m) {
    for (const s of m.seqs) unpin(`${m.gameId}:${s}`);
    capture?.postMessage({ t: 'void', gameId: m.gameId, seqs: m.seqs });
  },
  hud(m) {
    for (const it of m.items) {
      if (!hudWant.delete(`${it.g}:${it.s}`)) continue;
      if (typeof it.b === 'string' && it.b.length <= MAX_HUD_CHARS)
        io.postMessage({ t: 'hud', g: it.g, s: it.s, b: it.b });
    }
  },
  async matchEnded(m) {
    if (P.game?.gameId !== m.gameId) return;
    if (L.on && L.atEnd === null) L.atEnd = L.acked;
    P.game = null;
    update();
    const out = await call(capture, 'matchEnded', { gameId: m.gameId });
    const enc = out.health && E.on ? await call(E.worker, 'stats', {}) : null;
    const h = { ...out.health, ...enc };
    const late = lateOf(h);
    act((r, s) =>
      onMatchEnd(
        r,
        s,
        {
          pairs: T.match.pool,
          v: T.v,
          late,
          drainFpsFight: h.drainFpsFight,
          hz: cfg.tiers[s.rung === 'hold' ? 'low' : s.rung].hz,
        },
        unix(),
        cfg.tierRules,
      ),
    );
    lua('health', {
      gameId: m.gameId,
      ...h,
      ...(E.want && { encodeWorker: E.why }),
      ...pageHealth(),
      queued: U.queue.filter((c) => c.gameId === m.gameId).length,
      ab: abHealth(),
      hold: T.hold,
      late,
      strike: T.strike,
      tierState: T.rec,
      ...(T.mode === 1 && { tierNext: T.next }),
      ...(L.on && laneHealth()),
    });
    T.strike = null;
  },
  async ab(m) {
    if (m.gen !== T.gen) return;
    const w = await call(E.worker, 'ab', { hold: m.hold });
    if (!m.b) return;
    const b = { ...m.b, work: w.workMs, fed: w.fed };
    const s = T.sum;
    s.fed[b.on ? 0 : 1] += b.fed;
    if (b.on) {
      s.w[0] += b.work;
      s.w[1]++;
    } else T.match.off++;
    const mate = T.blocks.get(b.p);
    if (!mate) {
      T.blocks.set(b.p, b);
      return;
    }
    T.blocks.delete(b.p);
    addPair(mate, b);
    abSync();
  },
};

window.addEventListener('message', (event) => {
  const m = event.data;
  if (m && typeof m.t === 'string' && Object.hasOwn(handlers, m.t)) handlers[m.t](m);
});

lua('ready', {});
