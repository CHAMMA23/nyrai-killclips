import { chromeMajor, Drain, ioClient } from './drain.js';
import { ATTRS, createRingGpu, META } from './gpu.js';

const PACED_MS = 4;
const CHROME = chromeMajor(navigator);

const epoch = () => performance.timeOrigin + performance.now();
const errText = (e) => String(e?.message ?? e);
const emit = (ev, data) => self.postMessage({ ev, ...data });

let cfg = null;
let ioCall = null;
let capture = null;
const S = {
  canvas: null,
  gl: null,
  gpu: null,
  drain: null,
  ctxLost: false,
};
const P = { on: false, pauses: 0, hold: false, t: 0 };

function dropContext() {
  if (S.gl && !S.gl.isContextLost()) S.gl.getExtension('WEBGL_lose_context')?.loseContext();
  S.gl = null;
  S.gpu = null;
}

/**
 * @param {Event} event
 */
function onContextLost(event) {
  if (!S.drain || S.ctxLost || event.target !== S.canvas) return;
  S.ctxLost = true;
  S.drain.stop();
  capture?.postMessage({ t: 'lost' });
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
  capture.postMessage({ t: 'end', g: k.g, s: k.s, state, why });
}

function release() {
  P.hold = false;
  S.drain.schedule();
}

/**
 * @param {string} chain
 * @returns {Promise<string | null>}
 */
async function prepareGpu(chain) {
  S.canvas = new OffscreenCanvas(1, 1);
  S.gl = S.canvas.getContext('webgl2', ATTRS);
  if (!S.gl) return 'nowebgl2';
  S.canvas.addEventListener('webglcontextlost', onContextLost);
  S.gpu = createRingGpu(S.gl, chain);
  await S.gpu.ready;
  await S.gpu.firstDraws();
  const tiles = await S.gpu.selfTest();
  S.gpu.dropPattern();
  return tiles === 0 ? null : 'selftest';
}

/**
 * @param {{ cfg: object, chain: string }} m
 * @returns {Promise<{ ok: boolean, why: string | null }>}
 */
async function prepare(m) {
  cfg = m.cfg;
  const out = { ok: false, why: null };
  try {
    out.why = await prepareGpu(m.chain);
  } catch (e) {
    emit('error', { where: 'encodePrepare', message: errText(e) });
    out.why = 'compile';
  }
  if (out.why) {
    dropContext();
    return out;
  }
  S.drain = new Drain(
    S.gpu,
    META,
    cfg,
    {
      now: epoch,
      read: (file, at, len) => ioCall('read', { file, at, len }),
      putClip: (file, buf, rec) => ioCall('putClip', { file, buf, rec }, [buf]),
      end: endKill,
      done: (sp) => capture.postMessage({ t: 'done', file: sp.file }),
      busy: () => P.on || P.hold,
      mismatch: () => capture.postMessage({ t: 'mismatch' }),
    },
    CHROME,
    PACED_MS,
    true,
  );
  out.ok = true;
  return out;
}

const fromCapture = {
  spans(m) {
    for (const sp of m.spans) S.drain.add(sp);
  },
  open(m) {
    S.drain.open(m.span);
  },
  seg(m) {
    S.drain.grow(m.file, m.rec);
  },
  seal(m) {
    S.drain.seal(m.file, m.segs);
  },
  end(m) {
    S.drain.lose(m.g, m.s, m.state, m.why);
  },
  void(m) {
    S.drain.void(m.gameId, m.seqs);
  },
  watch(m) {
    const limit = cfg.live.pause;
    const on = m.skip > limit.skipMax || m.p95 > limit.fenceP95Ticks;
    if (on === P.on) return;
    P.on = on;
    if (on) P.pauses++;
    else S.drain.schedule();
  },
};

const handlers = {
  prepare,
  ports(m) {
    ioCall = ioClient(m.io);
    capture = m.capture;
    capture.onmessage = (e) => fromCapture[e.data.t](e.data);
    if (S.ctxLost) capture.postMessage({ t: 'lost' });
  },
  window(m) {
    release();
    S.drain.window(m.kind, m.until, m.label);
  },
  ab(m) {
    const out = S.drain.takeAb();
    P.hold = m.hold;
    clearTimeout(P.t);
    if (m.hold) P.t = setTimeout(release, 2 * cfg.tierRules.ab.blockMs);
    else release();
    return out;
  },
  stats() {
    const s = S.drain.takeStats();
    const out = {
      drainFrames: s.drainFrames,
      drainFpsP50: s.drainFpsP50,
      drainFpsFight: s.drainFpsFight,
      cbrFallback: s.cbrFallback,
      stdMbps: s.stdMbps,
      encPauses: P.pauses,
      encCtxLost: S.ctxLost,
    };
    P.pauses = 0;
    return out;
  },
};

self.onmessage = async (event) => {
  const m = event.data;
  const out = await handlers[m.t](m);
  if (m.id !== undefined) self.postMessage({ id: m.id, out });
};
