import { chromeMajor, Drain, ioClient, pendingOf } from './drain.js';
import { ATTRS, createRingGpu, META, SKIP } from './gpu.js';
import { layout, Ring } from './ring.js';
import { isLive, lingerUntil } from './sched.js';
import { startSession } from './tier.js';

const MiB = 1 << 20;
const TOUCH_BYTES = 64 * MiB;
const TOUCH_GAP_MS = 250;
const PAGE_BYTES = 4096;
const CHECK_FILE = 'check.bin';
const CHECK_WRITES = 32;
const CHECK_MEDIAN_MS = 50;
const CHECK_RATE = 32 * MiB;
const DRY_BATCH = 120;
const DRY_BATCHES = 5;
const DRY_BURST = 8;
const DRY_QUERY_WAIT_MS = 500;
const PIXEL_TRIES = 20;
const PIXEL_GAP_MS = 50;
const BEAT_STALE_MS = 50;
const SPILL_MS = 16;
const GBSD_LATE_MS = 1;
const FENCE_BINS = 16;
const WATCH_SECONDS = 10;
const CHROME = chromeMajor(navigator);

const now = () => performance.now();
const epoch = () => performance.timeOrigin + performance.now();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const errText = (e) => String(e?.message ?? e);
const emit = (ev, data) => self.postMessage({ ev, ...data });

/**
 * @param {number | null} v
 * @param {number} d
 * @returns {number | null}
 */
const round = (v, d) =>
  v === null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d;

class Hist {
  /**
   * @param {number} step
   * @param {number} bins
   * @param {boolean} [int]
   */
  constructor(step, bins, int) {
    this.step = step;
    this.int = !!int;
    this.bins = new Uint32Array(bins);
    this.n = 0;
    this.max = 0;
  }

  /**
   * @param {number} v
   */
  add(v) {
    this.bins[Math.min(this.bins.length - 1, Math.max(0, Math.floor(v / this.step)))]++;
    this.n++;
    if (v > this.max) this.max = v;
  }

  /**
   * @param {number} p
   * @returns {number | null}
   */
  q(p) {
    if (!this.n) return null;
    const want = Math.ceil(p * this.n);
    let c = 0;
    for (let i = 0; i < this.bins.length; i++) {
      c += this.bins[i];
      if (c >= want) return Math.min(this.max, this.int ? i * this.step : (i + 1) * this.step);
    }
    return this.max;
  }
}

const freshMatch = () => ({
  attempts: 0,
  skipped: 0,
  captured: 0,
  dups: 0,
  dupOff: 0,
  liveMs: 0,
  gbsd: new Hist(0.005, 4000),
  gbsdLate: 0,
  tick: new Hist(0.01, 5000),
  fence: new Hist(1, 64, true),
  watchdog: 0,
  bindFails: 0,
  lost: {},
});

let cfg = null;
let ioCall = null;
let M = freshMatch();
const S = {
  tier: null,
  L: null,
  info: null,
  rec: null,
  screen: null,
  aspect: 0,
  canvas: null,
  gl: null,
  gpu: null,
  preparing: false,
  gpuDone: false,
  late: false,
  wake: null,
  heldMs: 0,
  step: null,
  ctxLost: false,
  dryTimer: false,
  struck: false,
  trips: 0,
  bind: null,
  binding: null,
  gameTex: null,
  flip: 0,
  opfs: null,
  diskFull: false,
  memory: false,
  pool: null,
  batches: [],
  ring: null,
  drain: null,
  resume: null,
  dels: new Map(),
  closes: new Set(),
};
const G = {
  gameId: null,
  recording: false,
  state: '',
  alive: false,
  frozen: false,
  timeout: false,
  round: 0,
  watchdogRound: -1,
};
const C = {
  live: false,
  chain: false,
  ending: false,
  closed: false,
  timer: 0,
  ticking: false,
  next: 0,
  interval: 1000 / 60,
  beatAt: 0,
  beats: false,
  tickNo: 0,
  gameFps: 0,
  dupOn: true,
  liveSince: 0,
  leftAt: 0,
  issueTs: new Float64Array(1024),
  issueTick: new Int32Array(1024),
  spillTokens: 0,
  spillAt: 0,
  spillTimer: 0,
  backlogSig: '',
};
const WD = {
  at: 0,
  cur: 0,
  filled: 0,
  bad: 0,
  attempts: new Uint32Array(WATCH_SECONDS),
  skips: new Uint32Array(WATCH_SECONDS),
  fence: new Uint32Array(WATCH_SECONDS * FENCE_BINS),
  sum: new Uint32Array(FENCE_BINS),
};
const W = { kind: 'off', until: 0, label: '' };
const E = { port: null, spans: new Map(), open: new Map(), lost: false };
const setup = {
  queue: null,
  running: false,
  done: false,
  ms: 0,
  poolMs: 0,
  touchMaxMs: 0,
  checkP50: null,
  checkMax: null,
  checkMs: [],
  checkBuf: null,
};
const lostQueue = new Map();
let matchWake = null;

function wakeMatch() {
  matchWake?.();
  matchWake = null;
}

const yielder = new MessageChannel();
const yieldWaits = [];
yielder.port1.onmessage = () => yieldWaits.shift()?.();
const yieldTask = () =>
  new Promise((resolve) => {
    yieldWaits.push(resolve);
    yielder.port2.postMessage(0);
  });

function newContext() {
  S.canvas = new OffscreenCanvas(1, 1);
  S.gl = S.canvas.getContext('webgl2', ATTRS);
  if (!S.gl) return false;
  S.canvas.addEventListener('webglcontextlost', onContextLost);
  return true;
}

function dropContext() {
  if (S.gl && !S.gl.isContextLost()) S.gl.getExtension('WEBGL_lose_context')?.loseContext();
  S.gl = null;
  S.gpu = null;
}

function gpuString() {
  const dbg = S.gl.getExtension('WEBGL_debug_renderer_info');
  return String(S.gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : S.gl.RENDERER));
}

async function hold() {
  if (!S.late) return;
  const t = now();
  await new Promise((resolve) => {
    S.wake = resolve;
  });
  S.heldMs += now() - t;
}

function resume() {
  S.late = false;
  S.wake?.();
  S.wake = null;
}

/**
 * @param {string} chain
 * @param {object} out
 * @returns {Promise<string | null>}
 */
async function compile(chain, out) {
  out.compiles++;
  S.step = 'compile';
  S.gpu = createRingGpu(S.gl, chain);
  const ready = await S.gpu.ready;
  await hold();
  out.compileMs = (out.compileMs ?? 0) + ready.compileMs;
  S.step = 'draws';
  const first = await S.gpu.firstDraws();
  await hold();
  out.firstDrawMaxMs = round(Math.max(out.firstDrawMaxMs ?? 0, ...Object.values(first)), 1);
  S.step = 'selftest';
  const tiles = await S.gpu.selfTest();
  await hold();
  return tiles === 0 ? null : 'selftest';
}

/**
 * @typedef {{ gpu: any, gl: WebGL2RenderingContext, ch: any, slot: Uint32Array, snap: Uint8Array, w: number, h: number }} Dry
 */

/**
 * @param {Dry} d
 */
function drySettle(d) {
  while (d.gpu.collect(d.slot)) {}
  d.gpu.collectSnapshot(d.snap);
}

/**
 * @param {Dry} d
 * @returns {Promise<boolean>}
 */
async function dryClose(d) {
  while (!d.gpu.endChain()) {
    await yieldTask();
    if (S.late) return false;
    drySettle(d);
  }
  while (d.ch.inflight > 0 || d.ch.snapFence !== null) {
    await yieldTask();
    if (S.late) return false;
    drySettle(d);
  }
  return true;
}

/**
 * @param {Dry} d
 * @param {any} ext
 * @returns {Promise<{ dryMs: number } | null>}
 */
async function dryTimed(d, ext) {
  const { gpu, gl } = d;
  const queries = Array.from({ length: DRY_BATCH }, () => gl.createQuery());
  const available = (q) => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE);
  let best = Number.POSITIVE_INFINITY;
  let prev = Number.POSITIVE_INFINITY;
  let n = 0;
  for (let b = 0; b < DRY_BATCHES; b++) {
    gl.getParameter(ext.GPU_DISJOINT_EXT);
    gpu.startChain();
    let tex = gpu.renderPattern(n, d.w, d.h);
    for (let issued = 0; issued < DRY_BATCH;) {
      drySettle(d);
      if (d.ch.inflight === d.ch.fence.length) {
        gpu.captureTick(tex, 0, false);
        await yieldTask();
        if (S.late) return null;
        continue;
      }
      gl.beginQuery(ext.TIME_ELAPSED_EXT, queries[issued]);
      const k = gpu.captureTick(tex, 0, false);
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      gl.flush();
      if (k === SKIP) {
        await yieldTask();
        if (S.late) return null;
        continue;
      }
      issued++;
      n++;
      if (issued < DRY_BATCH) tex = gpu.renderPattern(n, d.w, d.h);
    }
    if (!(await dryClose(d))) return null;
    const waitUntil = now() + DRY_QUERY_WAIT_MS;
    while (!queries.every(available)) {
      await yieldTask();
      if (S.late) return null;
      if (now() > waitUntil) {
        for (const q of queries) gl.deleteQuery(q);
        return null;
      }
    }
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) continue;
    let ns = 0;
    for (const q of queries) ns += gl.getQueryParameter(q, gl.QUERY_RESULT);
    const ms = ns / 1e6 / DRY_BATCH;
    best = Math.min(best, Math.max(prev, ms));
    prev = ms;
  }
  for (const q of queries) gl.deleteQuery(q);
  if (!Number.isFinite(best)) return null;
  return { dryMs: round(best, 3) };
}

/**
 * @param {Dry} d
 * @param {number} n
 * @returns {Promise<number | null>}
 */
async function dryPatterns(d, n) {
  const { gpu, gl } = d;
  const t0 = now();
  for (let i = 0; i < DRY_BURST; i++) gpu.renderPattern(n + i, d.w, d.h);
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
    await yieldTask();
    if (S.late) return null;
  }
  gl.deleteSync(fence);
  return (now() - t0) / DRY_BURST;
}

/**
 * @param {Dry} d
 * @returns {Promise<number | null>}
 */
async function dryBursts(d) {
  const { gpu, gl, ch } = d;
  let best = Number.POSITIVE_INFINITY;
  let prev = Number.POSITIVE_INFINITY;
  let n = 0;
  for (let b = 0; b < DRY_BATCHES; b++) {
    let ms = 0;
    let count = 0;
    while (count < DRY_BATCH) {
      const pattern = await dryPatterns(d, n);
      if (pattern === null) return null;
      gpu.startChain();
      const t0 = now();
      let last = SKIP;
      let drawn = 0;
      for (let i = 0; i < DRY_BURST; i++) {
        drawn++;
        const k = gpu.captureTick(gpu.renderPattern(n, d.w, d.h), 0, false);
        if (k === SKIP) break;
        last = k;
        n++;
        count++;
      }
      while (gl.clientWaitSync(ch.fence[last], 0, 0) === gl.TIMEOUT_EXPIRED) {
        await yieldTask();
        if (S.late) return null;
      }
      ms += now() - t0 - pattern * drawn;
      if (!(await dryClose(d))) return null;
    }
    const per = Math.max(0, ms) / count;
    best = Math.min(best, Math.max(prev, per));
    prev = per;
  }
  return round(best, 3);
}

/**
 * @returns {Promise<{ dryMs: number } | null>}
 */
async function dryRun() {
  const gpu = S.gpu;
  const ch = gpu.chain;
  const f = META.formats[ch.f];
  /** @type {Dry} */
  const d = {
    gpu,
    gl: S.gl,
    ch,
    slot: new Uint32Array(f.slotBytes >> 2),
    snap: new Uint8Array(META.geo[f.geo].i420Bytes),
    w: S.screen.w,
    h: S.screen.h,
  };
  gpu.setSource(d.w, d.h, S.aspect);
  const ext = d.gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const timed = ext ? await dryTimed(d, ext) : null;
  S.dryTimer = timed !== null;
  if (timed !== null || S.late) return timed;
  const dryMs = await dryBursts(d);
  return dryMs === null ? null : { dryMs };
}

/**
 * @param {object} out
 * @returns {Promise<string | null>}
 */
async function prepareGpu(out) {
  await hold();
  if (!newContext()) return 'nowebgl2';
  out.gpu = gpuString();
  const s = startSession(
    S.rec,
    cfg.tierRules,
    {
      threads: out.threads,
      chrome: CHROME,
      gpu: out.gpu,
      screen: S.screen,
      deviceMemory: navigator.deviceMemory,
      width: cfg.tiers.standard.encodeWidth,
    },
    Math.round(epoch() / 1000),
  );
  S.rec = s.rec;
  Object.assign(out, {
    rung: s.rung,
    probe: s.probe,
    tierWhy: s.why,
    gpuKey: s.gpuKey,
  });
  const t = cfg.tiers[s.tier];
  out.chain = t.chain;
  const why = await compile(t.chain, out);
  if (why) return why;
  S.step = 'dry';
  let dry = await dryRun();
  while (!dry) {
    await hold();
    dry = await dryRun();
  }
  Object.assign(out, dry);
  S.gpu.dropPattern();
  S.gpu.setSnapEvery(t.hz);
  S.tier = s.tier;
  S.L = layout(cfg, s.tier, META);
  S.gpuDone = true;
  return null;
}

async function prepare(m) {
  cfg = m.cfg;
  S.screen = m.screen;
  S.aspect = m.aspect;
  S.rec = m.tierState ? JSON.parse(m.tierState) : null;
  S.late = m.late;
  const out = {
    tier: null,
    why: null,
    rung: null,
    probe: false,
    tierWhy: null,
    chrome: CHROME,
    threads: navigator.hardwareConcurrency || 1,
    deviceMemory: navigator.deviceMemory ?? null,
    gpu: null,
    gpuKey: null,
    screen: [m.screen.w, m.screen.h],
    chain: null,
    compiles: 0,
    compileMs: null,
    firstDrawMaxMs: null,
    dryMs: null,
    lateStep: null,
    prepMs: null,
  };
  S.info = out;
  S.preparing = true;
  const t0 = now();
  try {
    out.why = await prepareGpu(out);
  } catch (e) {
    emit('error', { where: 'prepare', message: errText(e) });
    out.why = 'compile';
  }
  S.preparing = false;
  out.prepMs = Math.round(now() - t0 - S.heldMs);
  if (out.why) {
    dropContext();
    S.tier = null;
  } else {
    out.tier = S.tier;
  }
  return { ...out, tierState: S.rec };
}

function deadline() {
  if (S.gpuDone || !S.preparing) return;
  S.late = true;
  S.info.lateStep = S.step;
}

/**
 * @param {Uint8Array} px
 * @returns {boolean}
 */
const isPlaceholder = (px) => {
  for (let i = 0; i < px.length; i += 4)
    if (px[i + 3] !== 0 && !(px[i] === 0 && px[i + 1] === 0 && px[i + 2] === 255)) return false;
  return true;
};

async function bind() {
  const gl = S.gl;
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([0, 0, 255, 255]),
  );
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  const cfx = typeof gl.CFX_BIND_GAME_VIEW === 'number';
  if (cfx) {
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CFX_BIND_GAME_VIEW);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  } else {
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  S.flip = cfx ? 0 : 1;
  let ok = false;
  for (let i = 0; i < PIXEL_TRIES && !ok; i++) {
    if (i > 0) await sleep(PIXEL_GAP_MS);
    ok = !isPlaceholder(await S.gpu.pixelTest(tex, S.flip));
  }
  if (ok) {
    gl.deleteTexture(S.gameTex);
    S.gameTex = tex;
  } else {
    gl.deleteTexture(tex);
    M.bindFails++;
  }
  S.bind = { ok, cfx };
  S.binding = null;
}

/**
 * @param {ArrayBuffer} buf
 * @param {number} off
 * @param {number} len
 */
function touch(buf, off, len) {
  const t = now();
  const u8 = new Uint8Array(buf, off, len);
  for (let i = 0; i < len; i += PAGE_BYTES) u8[i] = 1;
  const ms = now() - t;
  setup.poolMs += ms;
  setup.touchMaxMs = Math.max(setup.touchMaxMs, ms);
}

/**
 * @param {"watchdog" | "memory"} why
 */
function strike(why) {
  if (S.struck) return;
  S.struck = true;
  emit('strike', { why });
}

/**
 * @param {number} bytes
 * @returns {ArrayBuffer | null}
 */
function alloc(bytes) {
  try {
    return new ArrayBuffer(bytes);
  } catch (e) {
    if (!(e instanceof RangeError)) throw e;
    return null;
  }
}

function noMemory() {
  S.memory = true;
  S.pool = null;
  S.batches = [];
  setup.queue.length = 0;
  strike('memory');
}

function poolSteps() {
  const L = S.L;
  const pause = () => sleep(TOUCH_GAP_MS);
  const steps = [
    () => {
      const t = now();
      S.pool = alloc(L.bytes);
      setup.poolMs += now() - t;
      if (!S.pool) noMemory();
    },
  ];
  for (let off = 0; off < L.bytes; off += TOUCH_BYTES) {
    if (off > 0) steps.push(pause);
    steps.push(() => touch(S.pool, off, Math.min(TOUCH_BYTES, L.bytes - off)));
  }
  const per = Math.max(1, Math.floor(TOUCH_BYTES / L.batchBytes));
  for (let i = 0; i < L.batches; i += per) {
    steps.push(pause, () => {
      const t = now();
      const group = [];
      for (let k = i; k < Math.min(L.batches, i + per); k++) group.push(alloc(L.batchBytes));
      setup.poolMs += now() - t;
      if (group.includes(null)) {
        noMemory();
        return;
      }
      for (const buf of group) {
        touch(buf, 0, L.batchBytes);
        S.batches.push(buf);
      }
    });
  }
  return steps;
}

function checkSteps() {
  const steps = [];
  for (let i = 0; i < CHECK_WRITES; i++) {
    steps.push(async () => {
      const out = await ioCall(
        'write',
        { file: CHECK_FILE, buf: setup.checkBuf, at: i * MiB, len: MiB },
        [setup.checkBuf],
      );
      setup.checkBuf = out.buf;
      setup.checkMs.push(out.error ? Number.POSITIVE_INFINITY : out.ms);
    });
  }
  steps.push(async () => {
    await ioCall('del', { file: CHECK_FILE });
    await ioCall('pace', { rate: spillRate() });
    const s = Float64Array.from(setup.checkMs).sort();
    setup.checkP50 = s[s.length >> 1];
    setup.checkMax = s[s.length - 1];
    setup.checkBuf = null;
    S.opfs = setup.checkMax < Number.POSITIVE_INFINITY && setup.checkP50 <= CHECK_MEDIAN_MS;
    if (!S.opfs) setup.queue.length = 0;
  });
  return steps;
}

const spillRate = () => S.L.rate * cfg.spillPace;

async function openStep() {
  const r = await ioCall('open', {
    cfg,
    now: epoch(),
    rate: Math.max(spillRate(), CHECK_RATE),
  });
  if (!r.ok) {
    emit('error', { where: 'open', message: r.why });
    S.opfs = false;
    setup.queue.length = 0;
    return;
  }
  S.resume = r;
  setup.checkBuf = new ArrayBuffer(MiB);
  const recs = [];
  for (const k of r.expired.kills) recs.push({ k: 'drop', g: k.gameId, s: k.seq });
  for (const p of r.lostPins) recs.push({ k: 'lost', g: p.gameId, s: p.seq, why: p.why });
  const follow = [
    async () => {
      if (recs.length) await ioCall('journal', { recs });
      for (const p of r.lostPins) lost(p.gameId, p.seq, p.why);
    },
    ...r.expired.files.map((file) => () => ioCall('del', { file })),
    ...checkSteps(),
    ...poolSteps(),
  ];
  setup.queue.unshift(...follow);
}

const setupAllowed = () => W.kind !== 'off' && !C.chain && !S.ctxLost;

async function runSetup() {
  if (setup.running || setup.done || !S.gpuDone) return;
  setup.running = true;
  setup.queue ??= [openStep];
  while (setup.queue.length && setupAllowed()) {
    const step = setup.queue.shift();
    const t = now();
    await step();
    setup.ms += now() - t;
  }
  setup.running = false;
  if (!setup.queue.length) finishSetup();
}

function finishSetup() {
  setup.done = true;
  if (S.opfs && S.pool) {
    S.ring = new Ring(S.L, S.pool, S.batches, {
      now: epoch,
      save: (file, buf, at, len) =>
        ioCall('write', { file, buf, at, len }, [buf]).then((out) => {
          if (out.error) S.diskFull = true;
          return out;
        }),
      journal: (recs) => ioCall('journal', { recs }),
      end: ringEnd,
      sealed: (sp) => {
        const shown = E.open.delete(sp.file);
        if (sp.kills.some((k) => k.state === 'pending')) {
          S.closes.add(sp.file);
          if (shown) {
            E.spans.set(sp.file, sp);
            E.port.postMessage({
              t: 'seal',
              file: sp.file,
              segs: sp.segs.slice(sp.shown),
            });
          } else if (E.port) toEncoder([sp]);
          else S.drain.add(sp);
        } else {
          spanDone(sp);
        }
        reportBacklog();
      },
      diskBytes: () => drainPending().bytes + doneBytes(),
      spanBase: Date.now(),
      ...(E.port && { written: showSeg, trimmed: (sp) => reshow(sp.file) }),
    });
  }
  if (S.resume) {
    if (!E.port)
      S.drain = new Drain(
        S.gpu,
        META,
        cfg,
        {
          now: epoch,
          read: (file, at, len) => ioCall('read', { file, at, len }),
          putClip: (file, buf, rec) => ioCall('putClip', { file, buf, rec }, [buf]),
          end: endKill,
          done: spanDone,
          busy: () => C.chain,
          mismatch: () => S.gpu.setInter(false),
        },
        CHROME,
      );
    const fmt = S.gpu.chain.f;
    const handed = [];
    for (const sp of S.resume.spans) {
      if (sp.fmt === fmt && sp.kills.every((k) => cfg.tiers[k.tier].chain === fmt)) {
        if (S.drain) S.drain.add(sp);
        else handed.push(sp);
        continue;
      }
      for (const k of sp.kills) endKill(k, 'lost', 'format');
      spanDone(sp);
    }
    if (handed.length) toEncoder(handed);
    S.resume = null;
  }
  applyWindow();
  reportBacklog();
  wakeMatch();
}

/**
 * @param {object[]} spans
 */
function toEncoder(spans) {
  for (const sp of spans) E.spans.set(sp.file, sp);
  E.port.postMessage({ t: 'spans', spans });
}

/**
 * @param {object} sp
 * @returns {object}
 */
const shownOf = (sp) => ({
  file: sp.file,
  g: sp.g,
  fmt: sp.fmt,
  bytes: sp.bytes,
  open: true,
  segs: sp.segs.slice(0, sp.shown),
  kills: sp.kills,
});

/**
 * @param {object} sp
 * @param {object} rec
 */
function showSeg(sp, rec) {
  sp.shown = sp.segs.indexOf(rec) + 1;
  if (E.open.has(sp.file)) {
    E.port.postMessage({ t: 'seg', file: sp.file, rec });
    return;
  }
  if (!sp.kills.some((k) => k.state === 'pending')) return;
  E.open.set(sp.file, sp);
  E.port.postMessage({ t: 'open', span: shownOf(sp) });
  reportBacklog();
}

/**
 * @param {string} file
 */
function reshow(file) {
  const sp = E.open.get(file);
  if (sp) E.port.postMessage({ t: 'open', span: shownOf(sp) });
}

/**
 * @returns {{ bytes: number, clips: number, oldest: number | null }}
 */
const drainPending = () => (S.drain ? S.drain.pending() : pendingOf(E.spans.values()));

/**
 * @returns {number}
 */
function doneBytes() {
  let bytes = 0;
  if (E.port) for (const b of S.dels.values()) bytes += b;
  return bytes;
}

const fromEncoder = {
  end(m) {
    for (const spans of [E.spans, E.open])
      for (const sp of spans.values())
        for (const k of sp.kills) if (k.g === m.g && k.s === m.s) endKill(k, m.state, m.why);
  },
  done(m) {
    const sp = E.spans.get(m.file);
    if (!sp) return;
    E.spans.delete(m.file);
    spanDone(sp);
  },
  mismatch() {
    S.gpu.setInter(false);
  },
  lost() {
    E.lost = true;
    reportBacklog();
  },
};

function applyWindow() {
  const kind = W.kind === 'paced' || W.kind === 'unpaced' ? W.kind : 'off';
  S.drain?.window(kind, W.until, W.label);
  flushDeletes();
}

function flushDeletes() {
  if (C.chain || (W.kind === 'off' && !E.port)) return;
  for (const file of S.closes) if (!S.dels.has(file)) ioCall('close', { file });
  for (const file of S.dels.keys()) ioCall('del', { file });
  if (S.dels.size) S.diskFull = false;
  S.closes.clear();
  S.dels.clear();
}

/**
 * @param {object} sp
 */
function spanDone(sp) {
  if (!sp.kills.some((k) => k.state === 'pending')) {
    S.dels.set(sp.file, sp.bytes);
    flushDeletes();
  }
  reportBacklog();
}

/**
 * @param {number} gameId
 * @param {number} seq
 * @param {string} why
 */
function lost(gameId, seq, why) {
  M.lost[why] = (M.lost[why] ?? 0) + 1;
  const seqs = lostQueue.get(gameId);
  if (seqs) {
    seqs.push(seq);
    return;
  }
  lostQueue.set(gameId, [seq]);
  if (lostQueue.size === 1) {
    queueMicrotask(() => {
      for (const [g, list] of lostQueue) emit('lost', { gameId: g, seqs: list });
      lostQueue.clear();
    });
  }
}

/**
 * @param {object} k
 * @param {string} state
 * @param {string | null} why
 */
function endKill(k, state, why) {
  if (k.state !== 'pending') return;
  k.state = state;
  k.why = why;
  if (state !== 'clip')
    ioCall('journal', {
      recs: [state === 'lost' ? { k: state, g: k.g, s: k.s, why } : { k: state, g: k.g, s: k.s }],
    });
  if (state === 'lost') lost(k.g, k.s, why);
  reportBacklog();
}

/**
 * @param {object} k
 * @param {string} state
 * @param {string | null} why
 */
function ringEnd(k, state, why) {
  endKill(k, state, why);
  if (E.open.has(k.file)) E.port.postMessage({ t: 'end', g: k.g, s: k.s, state, why });
}

function backlog() {
  const d = drainPending();
  let held = 0;
  let clips = d.clips;
  let pins = 0;
  let oldest = d.oldest;
  if (S.ring) {
    held = S.ring.heldBytes(epoch());
    for (const sp of S.ring.spans) {
      const shown = E.open.has(sp.file);
      for (const k of sp.kills) {
        if (k.state !== 'pending') continue;
        if (shown) clips++;
        else pins++;
        if (oldest === null || k.shot < oldest) oldest = k.shot;
      }
    }
  }
  return {
    bytes: d.bytes + doneBytes() + held,
    clips,
    pins,
    oldest,
    setupDone: setup.done,
  };
}

function reportBacklog() {
  const b = backlog();
  const clips = S.ctxLost || E.lost ? 0 : b.clips;
  const setupDone = S.ctxLost || b.setupDone;
  const sig = `${clips}|${setupDone}`;
  if (sig === C.backlogSig) return;
  C.backlogSig = sig;
  emit('backlog', { clips, setupDone });
}

/**
 * @param {boolean} on
 */
function beats(on) {
  if (C.beats === on) return;
  C.beats = on;
  emit('beats', { on });
  if (!on) E.port?.postMessage({ t: 'watch', skip: 0, p95: 0 });
}

function updateLive() {
  const ok = !S.ctxLost && G.watchdogRound !== G.round;
  const want = ok && isLive(G);
  if (want !== C.live) {
    C.live = want;
    C.leftAt = want ? 0 : epoch();
    if (want && !C.chain) begin();
  }
  if (want || !C.chain || C.ending) return;
  if (ok && epoch() < lingerUntil(G, C.leftAt, S.ring.postRollEnd(), cfg.lingerMs)) return;
  M.liveMs += now() - C.liveSince;
  C.ending = true;
  C.closed = false;
  if (!C.timer && !C.ticking) C.timer = setTimeout(tick, 0);
}

function dupCheck() {
  C.dupOn = C.gameFps < 2 * S.L.hz;
  S.gpu.setDupCheck(C.dupOn);
}

function begin() {
  S.ring.startChain();
  S.gpu.startChain();
  dupCheck();
  C.chain = true;
  C.ending = false;
  C.closed = false;
  C.liveSince = now();
  C.next = now();
  C.spillAt = C.spillAt || now();
  clearTimeout(C.spillTimer);
  C.spillTimer = 0;
  S.drain?.window('off', 0, W.label);
  beats(true);
  if (!C.ticking) C.timer = setTimeout(tick, 0);
}

function closing() {
  const ch = S.gpu.chain;
  if (!C.closed) {
    if (!S.gpu.endChain()) return;
    C.closed = true;
    S.ring.endChain(ch.frame - 1);
  }
  if (ch.inflight > 0 || ch.snapFence !== null) return;
  C.ending = false;
  C.chain = false;
  if (C.live) {
    begin();
    return;
  }
  beats(false);
  applyWindow();
}

function collect() {
  const gpu = S.gpu;
  const ch = gpu.chain;
  const R = S.ring;
  for (;;) {
    const next = ch.inflight > 0 ? ch.seq[ch.tail] : ch.frame;
    if (ch.snapFence !== null && ch.snapFrame < next) {
      const pos = R.snapSlot();
      const s = gpu.collectSnapshot(R.su8[pos]);
      if (s < 0) return;
      R.commitSnap(pos, s, C.issueTs[s & 1023]);
      continue;
    }
    if (ch.inflight === 0) return;
    const pos = R.frameSlot();
    const t = now();
    const res = gpu.collect(R.u32[pos]);
    if (res === 0) return;
    const ms = now() - t;
    M.gbsd.add(ms);
    if (ms > GBSD_LATE_MS) M.gbsdLate++;
    const n = ch.got;
    const fence = Math.max(0, C.tickNo - C.issueTick[n & 1023] - 1);
    M.fence.add(fence);
    WD.fence[WD.cur * FENCE_BINS + Math.min(FENCE_BINS - 1, fence)]++;
    if (res & 2) {
      M.dups++;
      if (C.gameFps > 0 && C.gameFps <= 65 && S.L.hz === 60) C.next += C.interval / 4;
    } else {
      M.captured++;
    }
    R.commitFrame(pos, n, C.issueTs[n & 1023], res);
  }
}

function resetWatchdog() {
  WD.at = 0;
  WD.cur = 0;
  WD.filled = 0;
  WD.bad = 0;
  WD.attempts.fill(0);
  WD.skips.fill(0);
  WD.fence.fill(0);
}

/**
 * @param {number} t
 */
function watchdog(t) {
  if (!WD.at) WD.at = t;
  if (t - WD.at < 1000) return;
  WD.at = t;
  WD.filled++;
  let attempts = 0;
  let skips = 0;
  WD.sum.fill(0);
  for (let i = 0; i < WATCH_SECONDS; i++) {
    attempts += WD.attempts[i];
    skips += WD.skips[i];
    for (let b = 0; b < FENCE_BINS; b++) WD.sum[b] += WD.fence[i * FENCE_BINS + b];
  }
  let n = 0;
  for (let b = 0; b < FENCE_BINS; b++) n += WD.sum[b];
  let p95 = 0;
  for (let b = 0, c = 0; b < FENCE_BINS; b++) {
    c += WD.sum[b];
    if (c >= Math.ceil(0.95 * n)) {
      p95 = b;
      break;
    }
  }
  E.port?.postMessage({
    t: 'watch',
    skip: attempts ? ((skips / attempts) * Math.min(WD.filled, WATCH_SECONDS)) / WATCH_SECONDS : 0,
    p95,
  });
  WD.cur = (WD.cur + 1) % WATCH_SECONDS;
  WD.attempts[WD.cur] = 0;
  WD.skips[WD.cur] = 0;
  WD.fence.fill(0, WD.cur * FENCE_BINS, (WD.cur + 1) * FENCE_BINS);
  if (WD.filled < WATCH_SECONDS || !attempts) return;
  if (skips / attempts <= cfg.watchdog.skipMax && p95 <= cfg.watchdog.fenceP95Ticks) {
    WD.bad = 0;
    return;
  }
  if (++WD.bad <= WATCH_SECONDS + 2) return;
  M.watchdog++;
  G.watchdogRound = G.round;
  if (++S.trips >= 2) strike('watchdog');
  updateLive();
}

/**
 * @param {number} stamp
 * @param {number} t0
 */
function issue(stamp, t0) {
  const ch = S.gpu.chain;
  const res = S.gpu.captureTick(S.gameTex, S.flip, false);
  M.attempts++;
  if (!C.dupOn) M.dupOff++;
  WD.attempts[WD.cur]++;
  if (res === SKIP) {
    M.skipped++;
    WD.skips[WD.cur]++;
  } else {
    const n = ch.frame - 1;
    C.issueTs[n & 1023] = stamp;
    C.issueTick[n & 1023] = C.tickNo;
  }
  watchdog(t0);
}

function spillStep() {
  if (!S.ring) return;
  const t = now();
  C.spillTokens = Math.min(
    C.spillTokens + ((t - C.spillAt) / 1000) * S.L.hz * cfg.spillPace,
    cfg.spillPace + 5,
  );
  C.spillAt = t;
  C.spillTokens = S.ring.spill(C.spillTokens);
}

function ensureSpill() {
  if (C.chain || C.spillTimer || S.ctxLost || !S.ring?.spans.length) return;
  C.spillTimer = setTimeout(() => {
    C.spillTimer = 0;
    spillStep();
    ensureSpill();
  }, SPILL_MS);
}

function scheduleTick() {
  const hz = S.L.hz;
  C.interval = 1000 / Math.min(hz, C.gameFps > 0 ? C.gameFps : hz);
  C.next += C.interval;
  const t = now();
  if (t - C.next > C.interval) C.next = t;
  const late = t - C.beatAt < BEAT_STALE_MS ? BEAT_STALE_MS : 0;
  C.timer = setTimeout(tick, Math.max(0, C.next - t) + late);
}

function tick() {
  clearTimeout(C.timer);
  C.timer = 0;
  if (S.ctxLost || !C.chain) return;
  C.ticking = true;
  const t0 = now();
  const stamp = epoch();
  collect();
  spillStep();
  if (!C.live && !C.ending) updateLive();
  if (C.ending) closing();
  else issue(stamp, t0);
  C.tickNo++;
  M.tick.add(now() - t0);
  C.ticking = false;
  if (C.chain) scheduleTick();
  else ensureSpill();
}

function onBeat() {
  const t = now();
  C.beatAt = t;
  if (!C.chain || C.ticking || t < C.next - C.interval / 2) return;
  tick();
}

/**
 * @param {Event} event
 */
function onContextLost(event) {
  if (!S.gpuDone || S.ctxLost || event.target !== S.canvas) return;
  S.ctxLost = true;
  clearTimeout(C.timer);
  C.timer = 0;
  C.live = false;
  C.chain = false;
  C.ending = false;
  beats(false);
  S.ring?.abandon('ctxLost');
  S.drain?.stop();
  reportBacklog();
  wakeMatch();
}

function matchBlock() {
  if (S.ctxLost) return 'ctxLost';
  if (!S.gpuDone) return 'setup';
  if (S.opfs === false || S.diskFull) return 'opfs';
  if (S.memory) return 'memory';
  if (!setup.done || !S.ring) return 'setup';
  if (backlog().bytes >= cfg.backlogCapBytes) return 'backlog';
  return null;
}

async function match(m) {
  wakeMatch();
  Object.assign(G, {
    gameId: m.gameId,
    recording: false,
    state: 'INIT',
    alive: false,
    frozen: false,
    timeout: false,
    round: 0,
    watchdogRound: -1,
  });
  resetWatchdog();
  while (S.gpuDone && !S.ctxLost && !setup.done && G.gameId === m.gameId)
    await new Promise((resolve) => {
      matchWake = resolve;
    });
  if (G.gameId !== m.gameId) return { ok: false, why: 'setup' };
  const why = matchBlock();
  if (why) return { ok: false, why };
  S.gpu.setSource(m.screen.w, m.screen.h, m.aspect);
  if (!S.bind?.ok || !S.bind.cfx) S.binding ??= bind();
  await S.binding;
  if (!S.bind.ok && G.gameId === m.gameId) {
    if (!isLive({ ...G, recording: true }))
      await new Promise((resolve) => {
        matchWake = resolve;
      });
    if (G.gameId !== m.gameId) return { ok: false, why: 'bind' };
    S.binding ??= bind();
    await S.binding;
  }
  if (!S.bind.ok) return { ok: false, why: 'bind' };
  if (G.gameId !== m.gameId) return { ok: false, why: null };
  G.recording = true;
  updateLive();
  return { ok: true, why: null };
}

function phase(m) {
  if (m.gameId !== G.gameId) return;
  if (m.round !== G.round) resetWatchdog();
  Object.assign(G, {
    state: m.state,
    alive: m.alive,
    frozen: m.frozen,
    timeout: m.timeout,
    round: m.round,
  });
  if (matchWake && isLive({ ...G, recording: true })) wakeMatch();
  updateLive();
}

function pin(m) {
  const k = {
    g: m.gameId,
    s: m.seq,
    shot: m.shotAt,
    start: 0,
    end: 0,
    round: m.round,
    exp: m.expiresAt,
    tier: S.tier,
    sh: m.shadow ? 1 : 0,
    state: 'pending',
    why: null,
  };
  let why = null;
  if (S.ctxLost) why = 'ctxLost';
  else if (!S.ring) why = 'notRecording';
  else if (G.gameId === k.g && G.watchdogRound === k.round) why = 'watchdog';
  else if (S.diskFull) why = 'quota';
  else why = S.ring.pin(k);
  if (why) {
    k.state = 'lost';
    lost(k.g, k.s, why);
    return;
  }
  reshow(k.file);
  reportBacklog();
  ensureSpill();
}

function healthPart() {
  const rs = S.ring?.takeStats();
  const ds = S.drain?.takeStats();
  const b = backlog();
  const live = M.liveMs / 1000;
  const writes = rs ? Float64Array.from(rs.writeMs).sort() : new Float64Array(0);
  const out = {
    bind: S.bind ? (S.bind.cfx ? 'cfx' : 'legacy') : null,
    bindFails: M.bindFails,
    dryTimer: S.dryTimer,
    setupMs: round(setup.ms, 0),
    poolMs: round(setup.poolMs, 0),
    touchMaxMs: round(setup.touchMaxMs, 1),
    opfsCheckP50Ms: round(setup.checkP50, 2),
    opfsCheckMaxMs: round(setup.checkMax, 2),
    captured: M.captured,
    skipPct: M.attempts ? round((M.skipped / M.attempts) * 100, 3) : 0,
    dupsPerS: live > 0 ? round(M.dups / live, 2) : 0,
    dupOffS: round(M.dupOff / S.L.hz, 0),
    fenceP95: M.fence.q(0.95),
    gbsdP95: round(M.gbsd.q(0.95), 3),
    gbsdLate: M.gbsdLate,
    tickP95: round(M.tick.q(0.95), 3),
    watchdog: M.watchdog,
    ctxLost: S.ctxLost,
    spillMB: rs ? round(rs.spillBytes / MiB, 1) : 0,
    writeP99Ms: writes.length ? round(writes[Math.ceil(0.99 * writes.length) - 1], 2) : null,
    writeMaxMs: writes.length ? round(writes[writes.length - 1], 2) : null,
    lagMaxS: rs ? round(rs.gapMaxMs / 1000, 2) : 0,
    trims: rs?.trims ?? 0,
    spans: rs?.spans ?? 0,
    lost: M.lost,
    backlogMB: round(b.bytes / MiB, 1),
    backlogClips: b.clips + b.pins,
    oldestAgeS: b.oldest === null ? null : round((epoch() - b.oldest) / 1000, 0),
    drainFrames: ds?.drainFrames ?? {},
    drainFpsP50: ds?.drainFpsP50 ?? null,
    cbrFallback: ds?.cbrFallback ?? null,
    stdMbps: ds?.stdMbps ?? null,
  };
  M = freshMatch();
  return out;
}

function matchEnded(m) {
  if (m.gameId !== G.gameId) return { health: null };
  G.recording = false;
  updateLive();
  G.gameId = null;
  wakeMatch();
  return { health: healthPart() };
}

function onWindow(m) {
  W.kind = m.kind;
  W.until = m.until;
  W.label = m.label ?? '';
  if (!setup.done) {
    runSetup();
    return;
  }
  if (!C.chain) applyWindow();
}

const handlers = {
  init(m) {
    ioCall = ioClient(m.port);
  },
  encoder(m) {
    E.port = m.port;
    E.port.onmessage = (e) => fromEncoder[e.data.t](e.data);
    S.gpu.dropDrain();
  },
  prepare,
  deadline,
  resume,
  match,
  phase,
  pin,
  matchEnded,
  window: onWindow,
  fps(m) {
    C.gameFps = m.v;
    if (C.chain) dupCheck();
  },
  void(m) {
    S.ring?.void(m.gameId, m.seqs);
    S.drain?.void(m.gameId, m.seqs);
    E.port?.postMessage({ t: 'void', gameId: m.gameId, seqs: m.seqs });
  },
};

self.onmessage = async (event) => {
  const m = event.data;
  if (m.t === 'beat') {
    onBeat();
    return;
  }
  const out = await handlers[m.t](m);
  if (m.id !== undefined) self.postMessage({ id: m.id, out });
};
