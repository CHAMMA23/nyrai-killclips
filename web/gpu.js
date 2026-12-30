import * as S from './shaders.js';

export const META = S.META;
export const SKIP = -1;
export const EMITS = 3;
export const ATTRS = {
  alpha: false,
  antialias: false,
  depth: false,
  stencil: false,
  preserveDrawingBuffer: false,
};

const IDLE = -2;
const PBOS = 8;
const SNAP_EVERY = 60;
const TRIALS = 3;
const SELF_TEST_FRAMES = 90;
const GEO_PROGRAMS = ['i420', 'cas', 'compare'];
const UNIT = {
  u_src: 0,
  u_ycc: 1,
  u_ref: 2,
  u_a: 2,
  u_dup: 3,
  u_code: 4,
  u_prev: 5,
  u_cur: 6,
  u_red: 7,
  u_raw: 10,
  u_mid: 14,
  u_b: 15,
};
const UNIFORMS = [
  'u_size',
  'u_org',
  'u_step',
  'u_s',
  'u_flip',
  'u_start',
  'u_inter',
  'u_seq',
  'u_plane',
  'u_n',
  'u_frame',
  'u_trials',
  'u_planes',
];
const ZERO4 = new Uint32Array(4);
const RESAMPLERS = ['resample2d', 'resampleH', 'resampleV'];

/**
 * @param {WebGL2RenderingContext} gl
 * @param {string} chain
 */
export function createRingGpu(gl, chain) {
  const fm = S.META.formats[chain];
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const state = {
    flip: 0,
    samp: 0,
    polls: 0,
    uniGeo: null,
    dup: true,
    dupPrime: false,
    snapEvery: SNAP_EVERY,
  };

  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, S.VS);
  gl.compileShader(vs);

  const programs = {};
  const order = [];
  const sources = {
    resample2d: S.RESAMPLE_2D,
    resampleH: S.RESAMPLE_H,
    resampleV: S.RESAMPLE_V,
    dupSample: S.DUP_SAMPLE,
    dupReduce1: S.DUP_REDUCE1,
    dupReduce2: S.DUP_REDUCE2,
    sentinel: S.SENTINEL,
    pattern: S.PATTERN,
  };
  for (const k of GEO_PROGRAMS) sources[`${fm.geo}.${k}`] = S.GEO[fm.geo][k];
  for (const n of ['decode', 'packY', 'packC']) sources[`${chain}.${n}`] = S.FORMAT[chain][n];

  const link = (name) => {
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, sources[name]);
    gl.compileShader(fs);
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    programs[name] = { name, p, fs, loc: {} };
    order.push(name);
  };

  const failure = (pr) =>
    new Error(
      `${pr.name}: ${gl.getShaderInfoLog(pr.fs) || ''} ${gl.getShaderInfoLog(vs) || ''} ${gl.getProgramInfoLog(pr.p) || ''}`,
    );
  const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

  const t0 = performance.now();
  const ready = (async () => {
    if (parallel) {
      const pending = Object.keys(sources);
      for (const name of pending) link(name);
      while (pending.length > 0) {
        await new Promise((resolve) => setTimeout(resolve, 8));
        if (gl.isContextLost()) throw new Error('context lost');
        for (let i = pending.length - 1; i >= 0; i--)
          if (gl.getProgramParameter(programs[pending[i]].p, parallel.COMPLETION_STATUS_KHR))
            pending.splice(i, 1);
      }
      for (const name of order)
        if (!gl.getProgramParameter(programs[name].p, gl.LINK_STATUS))
          throw failure(programs[name]);
    } else {
      for (const name in sources) {
        link(name);
        if (!gl.getProgramParameter(programs[name].p, gl.LINK_STATUS))
          throw failure(programs[name]);
        await nextTask();
      }
    }
    for (const name of order) setupProgram(programs[name]);
    bindChainPrograms();
    setSource(1920, 1080, 16 / 9);
    const out = { compileMs: Math.round(performance.now() - t0) };
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, drain.fbRef[0]);
    const rf = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT);
    const rt = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    if (rf !== gl.RG_INTEGER || rt !== gl.UNSIGNED_INT)
      throw new Error(
        `RG32UI read format 0x${rf.toString(16)} type 0x${rt.toString(16)}, the references need RG_INTEGER / UNSIGNED_INT`,
      );
    await fenced(() => {});
    const one = new Uint8Array(4);
    for (const b of pbos) {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, one);
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    return out;
  })();

  function setupProgram(pr) {
    gl.useProgram(pr.p);
    for (const name in UNIT) {
      const l = gl.getUniformLocation(pr.p, name);
      if (l) gl.uniform1i(l, UNIT[name]);
    }
    for (const name of UNIFORMS) pr.loc[name] = gl.getUniformLocation(pr.p, name);
    if (pr.loc.u_trials) gl.uniform1i(pr.loc.u_trials, TRIALS);
    if (pr.loc.u_planes) gl.uniform1i(pr.loc.u_planes, 2);
  }

  const texture = (w, h, format, filter) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter || gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter || gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };

  const framebuffer = (t) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE)
      throw new Error(`framebuffer incomplete 0x${status.toString(16)}`);
    return f;
  };

  const words = (u8) => new Uint32Array(u8.buffer, u8.byteOffset, u8.length >> 2);

  const pbos = [];
  const pbo = (bytes) => {
    const b = gl.createBuffer();
    pbos.push(b);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_READ);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    return b;
  };

  const gm = S.META.geo[fm.geo];
  const midW = Math.max(1280, gm.w);
  const texYcc = texture(midW, Math.max(720, gm.h), gl.RGB10_A2);
  const fbYcc = framebuffer(texYcc);
  const texSamp = [texture(160, 90, gl.RGBA8), texture(160, 90, gl.RGBA8)];
  const fbSamp = [framebuffer(texSamp[0]), framebuffer(texSamp[1])];
  const texRed = texture(20, 12, gl.R8UI);
  const fbRed = framebuffer(texRed);
  const texDup = texture(1, 1, gl.R8UI);
  const fbDup = framebuffer(texDup);
  const samplePbo = pbo(160 * 90 * 4);
  let texMid = null;
  let fbMid = null;
  let midHeight = 0;

  const raw = texture(gm.pw >> 1, gm.ph, gl.RG32UI);
  const geo = {
    name: fm.geo,
    m: gm,
    raw,
    fbRaw: framebuffer(raw),
    i420: null,
    cas: null,
    compare: null,
    view: { sep: false, org: [0, 0], step: [1, 1], s: [1, 1] },
  };
  const view = { size: [1920, 1080], content: 16 / 9 };
  const dupView = { sep: false, org: [0, 0], step: [1, 1], s: [1, 1] };

  const code = texture(gm.tw, fm.rows, gl.RGBA32UI);
  const ch = {
    f: chain,
    g: geo,
    rows: fm.rows,
    words32: fm.slotBytes / 4,
    flagWord: fm.flagWord,
    code,
    fbCode: framebuffer(code),
    ref: [texture(gm.pw >> 1, gm.ph, gl.RG32UI), texture(gm.pw >> 1, gm.ph, gl.RG32UI)],
    fbRef: null,
    cur: 0,
    pbo: [],
    fence: new Array(PBOS).fill(null),
    seen: new Int32Array(PBOS).fill(-1),
    seq: new Int32Array(PBOS),
    head: 0,
    tail: 0,
    inflight: 0,
    snapPbo: pbo(gm.i420Bytes),
    snapFence: null,
    snapFrame: -1,
    frame: 0,
    got: 0,
    start: true,
    inter: true,
    active: false,
    decode: null,
    packY: null,
    packC: null,
  };
  ch.fbRef = [framebuffer(ch.ref[0]), framebuffer(ch.ref[1])];
  for (let i = 0; i < PBOS; i++) ch.pbo.push(pbo(fm.slotBytes));

  function bindChainPrograms() {
    ch.decode = programs[`${chain}.decode`];
    ch.packY = programs[`${chain}.packY`];
    ch.packC = programs[`${chain}.packC`];
    geo.i420 = programs[`${geo.name}.i420`];
    geo.cas = programs[`${geo.name}.cas`];
    geo.compare = programs[`${geo.name}.compare`];
  }

  const ref = [texture(gm.pw >> 1, gm.ph, gl.RG32UI), texture(gm.pw >> 1, gm.ph, gl.RG32UI)];
  const drain = {
    f: null,
    g: null,
    decode: null,
    rows: 0,
    cur: 0,
    code: texture(gm.tw, fm.rows, gl.RGBA32UI),
    ref,
    fbRef: [framebuffer(ref[0]), framebuffer(ref[1])],
    snap: texture(gm.pw >> 1, gm.ph, gl.RG32UI),
    out: texture(gm.pw, gm.ph, gl.RGBA8),
    fbOut: null,
    cmp: texture(gm.tiles[0], gm.tiles[1], gl.RGBA8),
    fbCmp: null,
    cmpPbo: pbo(gm.tiles[0] * gm.tiles[1] * 4),
    cmpFence: null,
    cmpBytes: new Uint8Array(gm.tiles[0] * gm.tiles[1] * 4),
    cmpLen: 0,
    emitPbo: [],
    emitFence: new Array(EMITS).fill(null),
    emitHead: 0,
    emitTail: 0,
  };
  drain.fbOut = framebuffer(drain.out);
  drain.fbCmp = framebuffer(drain.cmp);
  for (let i = 0; i < EMITS; i++) drain.emitPbo.push(pbo(gm.i420Bytes));

  let texPat = null;
  let fbPat = null;
  let patW = 0;
  let patH = 0;

  const bindTex = (unit, t) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
  };

  const draw = (pr, fb, x, y, w, h) => {
    gl.useProgram(pr.p);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb);
    gl.viewport(x, y, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  function fit(v, w, h) {
    const cw = Math.min(1, 16 / 9 / view.content) * view.size[0];
    const chh = Math.min(1, view.content / (16 / 9)) * view.size[1];
    v.org[0] = (view.size[0] - cw) / 2;
    v.org[1] = (view.size[1] - chh) / 2;
    v.step[0] = cw / w;
    v.step[1] = chh / h;
    v.sep = Math.max(v.step[0], v.step[1]) > 2;
    const cap = v.sep ? 3 : 2;
    v.s[0] = Math.min(cap, Math.max(1, v.step[0]));
    v.s[1] = Math.min(cap, Math.max(1, v.step[1]));
  }

  function setSource(w, h, aspect) {
    view.size[0] = w;
    view.size[1] = h;
    view.content = aspect || w / h;
    fit(dupView, 1280, 720);
    fit(geo.view, gm.w, gm.h);
    if (geo.view.sep && midHeight !== h) {
      if (texMid) {
        gl.deleteFramebuffer(fbMid);
        gl.deleteTexture(texMid);
      }
      texMid = texture(midW, h, gl.RGB10_A2, gl.LINEAR);
      fbMid = framebuffer(texMid);
      midHeight = h;
    }
    for (const name of RESAMPLERS.concat('dupSample')) {
      const pr = programs[name];
      gl.useProgram(pr.p);
      gl.uniform2f(pr.loc.u_size, name === 'resampleV' ? midW : w, h);
      if (pr.loc.u_flip) gl.uniform1f(pr.loc.u_flip, state.flip);
    }
    const pr = programs.dupSample;
    gl.useProgram(pr.p);
    gl.uniform2f(pr.loc.u_org, dupView.org[0], dupView.org[1]);
    gl.uniform2f(pr.loc.u_step, dupView.step[0], dupView.step[1]);
    state.uniGeo = null;
  }

  function setGeoUniforms(g) {
    for (const name of RESAMPLERS) {
      const pr = programs[name];
      gl.useProgram(pr.p);
      gl.uniform2f(pr.loc.u_org, g.view.org[0], g.view.org[1]);
      gl.uniform2f(pr.loc.u_step, g.view.step[0], g.view.step[1]);
      gl.uniform2f(pr.loc.u_s, g.view.s[0], g.view.s[1]);
    }
    state.uniGeo = g;
  }

  function setFlip(flip) {
    state.flip = flip;
    for (const name of ['resample2d', 'resampleH', 'dupSample', 'dupReduce2', 'sentinel']) {
      const pr = programs[name];
      gl.useProgram(pr.p);
      gl.uniform1f(pr.loc.u_flip, flip);
    }
  }

  function passA(src) {
    if (state.uniGeo !== geo) setGeoUniforms(geo);
    bindTex(UNIT.u_src, src);
    if (geo.view.sep) {
      draw(programs.resampleH, fbMid, 0, 0, gm.w, view.size[1]);
      bindTex(UNIT.u_mid, texMid);
      draw(programs.resampleV, fbYcc, 0, 0, gm.w, gm.h);
    } else {
      draw(programs.resample2d, fbYcc, 0, 0, gm.w, gm.h);
    }
    bindTex(UNIT.u_ycc, texYcc);
    draw(geo.i420, geo.fbRaw, 0, 0, gm.pw >> 1, gm.ph);
  }

  function passA2() {
    const cur = state.samp;
    draw(programs.dupSample, fbSamp[cur], 0, 0, 160, 90);
    if (state.dupPrime) {
      state.dupPrime = false;
      state.samp = cur ^ 1;
      draw(programs.sentinel, fbDup, 0, 0, 1, 1);
      return;
    }
    bindTex(UNIT.u_cur, texSamp[cur]);
    bindTex(UNIT.u_prev, texSamp[cur ^ 1]);
    draw(programs.dupReduce1, fbRed, 0, 0, 20, 12);
    bindTex(UNIT.u_red, texRed);
    draw(programs.dupReduce2, fbDup, 0, 0, 1, 1);
    state.samp = cur ^ 1;
  }

  function passPack(chroma) {
    bindTex(UNIT.u_raw, geo.raw);
    bindTex(UNIT.u_ref, ch.ref[ch.cur]);
    bindTex(UNIT.u_dup, texDup);
    const pr = chroma ? ch.packC : ch.packY;
    gl.useProgram(pr.p);
    gl.uniform1i(pr.loc.u_start, ch.start ? 1 : 0);
    gl.uniform1i(pr.loc.u_inter, ch.inter ? 1 : 0);
    gl.uniform1ui(pr.loc.u_seq, ch.frame >>> 0);
    gl.uniform1i(pr.loc.u_plane, 0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, ch.fbCode);
    gl.viewport(0, chroma ? gm.lumaRows : 0, gm.tw, chroma ? gm.chromaRows : gm.lumaRows);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function decodeInto(pr, g, codeTex, refIn, fbOut) {
    bindTex(UNIT.u_code, codeTex);
    bindTex(UNIT.u_ref, refIn);
    draw(pr, fbOut, 0, 0, g.m.pw >> 1, g.m.ph);
  }

  function snapshotRead() {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ch.fbRef[ch.cur]);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, ch.snapPbo);
    gl.readPixels(0, 0, gm.pw >> 1, gm.ph, gl.RG_INTEGER, gl.UNSIGNED_INT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    ch.snapFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    ch.snapFrame = ch.frame - 1;
  }

  function captureTick(src, flip, snap) {
    state.polls++;
    if (!ch.active) return IDLE;
    const due = snap || ch.frame % state.snapEvery === state.snapEvery - 1;
    if (ch.fence[ch.head] !== null || (due && ch.snapFence !== null)) return SKIP;
    if (src !== null && flip !== state.flip) setFlip(flip);
    if (src !== null) {
      passA(src);
      if (state.dup) passA2();
      else draw(programs.sentinel, fbDup, 0, 0, 1, 1);
    }
    passPack(false);
    passPack(true);
    decodeInto(ch.decode, geo, ch.code, ch.ref[ch.cur], ch.fbRef[ch.cur ^ 1]);
    ch.cur ^= 1;
    const k = ch.head;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ch.fbCode);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, ch.pbo[k]);
    gl.readPixels(0, 0, gm.tw, ch.rows, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    ch.fence[k] = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    ch.seq[k] = ch.frame;
    ch.head = (k + 1) & (PBOS - 1);
    ch.inflight++;
    ch.frame++;
    ch.start = false;
    if (snap || ch.frame % state.snapEvery === 0) snapshotRead();
    gl.flush();
    return k;
  }

  function collect(into) {
    if (ch.inflight === 0) return 0;
    const k = ch.tail;
    if (ch.seen[k] < 0) {
      if (gl.clientWaitSync(ch.fence[k], 0, 0) === gl.TIMEOUT_EXPIRED) return 0;
      ch.seen[k] = state.polls;
    }
    if (ch.active && ch.seen[k] === state.polls) {
      seeAhead();
      return 0;
    }
    gl.deleteSync(ch.fence[k]);
    ch.fence[k] = null;
    ch.seen[k] = -1;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, ch.pbo[k]);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, into, 0, ch.words32);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    ch.tail = (k + 1) & (PBOS - 1);
    ch.inflight--;
    ch.got = ch.seq[k];
    const fl = into[ch.flagWord];
    return 1 | ((fl & 1) << 1) | ((fl & 2) << 1);
  }

  function seeAhead() {
    for (let i = 1; i < ch.inflight; i++) {
      const k = (ch.tail + i) & (PBOS - 1);
      if (ch.seen[k] >= 0) continue;
      if (gl.clientWaitSync(ch.fence[k], 0, 0) === gl.TIMEOUT_EXPIRED) return;
      ch.seen[k] = state.polls;
    }
  }

  function collectSnapshot(into) {
    if (ch.snapFence === null || gl.clientWaitSync(ch.snapFence, 0, 0) === gl.TIMEOUT_EXPIRED)
      return -1;
    gl.deleteSync(ch.snapFence);
    ch.snapFence = null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, ch.snapPbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, into, 0, gm.i420Bytes);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    return ch.snapFrame;
  }

  function startChain() {
    ch.active = true;
    ch.start = true;
    ch.frame = 0;
  }

  function endChain() {
    state.polls++;
    if (ch.snapFence !== null) return false;
    if (ch.frame > 0 && ch.frame % state.snapEvery !== 0) {
      snapshotRead();
      gl.flush();
    }
    ch.active = false;
    return true;
  }

  function drainBegin(f, snapshot) {
    const m = S.META.formats[f];
    drain.f = f;
    drain.g = geo;
    drain.decode = programs[`${f}.decode`];
    drain.rows = m.rows;
    drain.cur = 0;
    if (snapshot) {
      gl.bindTexture(gl.TEXTURE_2D, drain.ref[0]);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        drain.g.m.pw >> 1,
        drain.g.m.ph,
        gl.RG_INTEGER,
        gl.UNSIGNED_INT,
        words(snapshot),
      );
    }
  }

  function drainDecode(slot) {
    gl.bindTexture(gl.TEXTURE_2D, drain.code);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      drain.g.m.tw,
      drain.rows,
      gl.RGBA_INTEGER,
      gl.UNSIGNED_INT,
      slot,
    );
    decodeInto(drain.decode, drain.g, drain.code, drain.ref[drain.cur], drain.fbRef[drain.cur ^ 1]);
    drain.cur ^= 1;
  }

  function drainVerify(snapshot) {
    if (drain.cmpFence !== null) return false;
    const m = drain.g.m;
    gl.bindTexture(gl.TEXTURE_2D, drain.snap);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      m.pw >> 1,
      m.ph,
      gl.RG_INTEGER,
      gl.UNSIGNED_INT,
      words(snapshot),
    );
    bindTex(UNIT.u_a, drain.ref[drain.cur]);
    bindTex(UNIT.u_b, drain.snap);
    draw(drain.g.compare, drain.fbCmp, 0, 0, m.tiles[0], m.tiles[1]);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, drain.fbCmp);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, drain.cmpPbo);
    gl.readPixels(0, 0, m.tiles[0], m.tiles[1], gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    drain.cmpLen = m.tiles[0] * m.tiles[1] * 4;
    drain.cmpFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return true;
  }

  function drainVerifyResult() {
    if (drain.cmpFence === null || gl.clientWaitSync(drain.cmpFence, 0, 0) === gl.TIMEOUT_EXPIRED)
      return -1;
    gl.deleteSync(drain.cmpFence);
    drain.cmpFence = null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, drain.cmpPbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, drain.cmpBytes, 0, drain.cmpLen);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    let tiles = 0;
    for (let i = 0; i < drain.cmpLen; i += 4) if (drain.cmpBytes[i] !== 0) tiles++;
    return tiles;
  }

  function drainEmit(sharpen) {
    const k = drain.emitHead;
    if (drain.emitFence[k] !== null) return -1;
    const m = drain.g.m;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, drain.emitPbo[k]);
    if (sharpen > 0) {
      bindTex(UNIT.u_ref, drain.ref[drain.cur]);
      gl.useProgram(drain.g.cas.p);
      gl.uniform1f(drain.g.cas.loc.u_n, sharpen);
      draw(drain.g.cas, drain.fbOut, 0, 0, m.pw, m.ph);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, drain.fbOut);
      gl.readPixels(0, 0, m.pw, m.ph, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    } else {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, drain.fbRef[drain.cur]);
      gl.readPixels(0, 0, m.pw >> 1, m.ph, gl.RG_INTEGER, gl.UNSIGNED_INT, 0);
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    drain.emitFence[k] = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    drain.emitHead = (k + 1) % EMITS;
    gl.flush();
    return k;
  }

  function drainCollect(into) {
    const k = drain.emitTail;
    const f = drain.emitFence[k];
    if (f === null || gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) return 0;
    gl.deleteSync(f);
    drain.emitFence[k] = null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, drain.emitPbo[k]);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, into, 0, drain.g.m.i420Bytes);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    drain.emitTail = (k + 1) % EMITS;
    return 1;
  }

  function dropPattern() {
    gl.deleteFramebuffer(fbPat);
    gl.deleteTexture(texPat);
    texPat = null;
    fbPat = null;
    patW = 0;
    patH = 0;
  }

  function dropDrain() {
    for (const t of [drain.code, ...drain.ref, drain.snap, drain.out, drain.cmp])
      gl.deleteTexture(t);
    for (const f of [...drain.fbRef, drain.fbOut, drain.fbCmp]) gl.deleteFramebuffer(f);
    for (const b of [drain.cmpPbo, ...drain.emitPbo]) gl.deleteBuffer(b);
  }

  function renderPattern(n, w, h) {
    if (patW !== w || patH !== h) {
      if (texPat) dropPattern();
      texPat = texture(w, h, gl.RGBA8, gl.LINEAR);
      fbPat = framebuffer(texPat);
      patW = w;
      patH = h;
    }
    const pr = programs.pattern;
    gl.useProgram(pr.p);
    gl.uniform2f(pr.loc.u_size, w, h);
    gl.uniform1f(pr.loc.u_frame, n);
    draw(pr, fbPat, 0, 0, w, h);
    return texPat;
  }

  const fenced = async (fn) => {
    const t = performance.now();
    fn();
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    while (gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED)
      await new Promise((resolve) => setTimeout(resolve, 1));
    gl.deleteSync(f);
    return Math.round((performance.now() - t) * 10) / 10;
  };

  async function pixelTest(src, flip) {
    if (flip !== state.flip) setFlip(flip);
    bindTex(UNIT.u_src, src);
    draw(programs.dupSample, fbSamp[state.samp], 0, 0, 160, 90);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbSamp[state.samp]);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, samplePbo);
    gl.readPixels(0, 0, 160, 90, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    await fenced(() => {});
    const out = new Uint8Array(160 * 90 * 4);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, samplePbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    return out;
  }

  async function firstDraws() {
    const out = {};
    out.pattern4k = await fenced(() => renderPattern(0, 3840, 2160));
    setSource(3840, 2160, 16 / 9);
    out[`resampleHV.${geo.name}`] = await fenced(() => passA(texPat));
    out.pattern = await fenced(() => renderPattern(0, 1920, 1080));
    setSource(1920, 1080, 16 / 9);
    out[`resample.${geo.name}`] = await fenced(() => passA(texPat));
    out.dup = await fenced(() => passA2());
    out.sentinel = await fenced(() => draw(programs.sentinel, fbDup, 0, 0, 1, 1));
    for (const st of [true, false]) {
      ch.start = st;
      out[`${chain}.fused.${st ? 'intra' : 'p'}`] = await fenced(() => {
        passPack(false);
        passPack(true);
      });
    }
    out[`${chain}.decode`] = await fenced(() =>
      decodeInto(ch.decode, geo, ch.code, ch.ref[0], ch.fbRef[1]),
    );
    ch.start = true;
    out[`${geo.name}.cas`] = await fenced(() => {
      bindTex(UNIT.u_ref, drain.ref[0]);
      gl.useProgram(geo.cas.p);
      gl.uniform1f(geo.cas.loc.u_n, 0.25);
      draw(geo.cas, drain.fbOut, 0, 0, gm.pw, gm.ph);
    });
    out[`${geo.name}.compare`] = await fenced(() => {
      bindTex(UNIT.u_a, drain.ref[0]);
      bindTex(UNIT.u_b, drain.snap);
      draw(geo.compare, drain.fbCmp, 0, 0, gm.tiles[0], gm.tiles[1]);
    });
    return out;
  }

  async function selfTest() {
    const slots = Array.from({ length: SELF_TEST_FRAMES }, () => new Uint32Array(ch.words32));
    const flags = new Int32Array(SELF_TEST_FRAMES);
    const snaps = new Map();
    const snapBuf = new Uint8Array(gm.i420Bytes);
    setSource(1920, 1080, 16 / 9);
    startChain();
    let got = 0;
    const pump = () => {
      while (ch.inflight > 0) {
        const f = ch.seq[ch.tail];
        const r = collect(slots[f]);
        if (r === 0) break;
        flags[f] = r;
        got++;
      }
      const s = collectSnapshot(snapBuf);
      if (s >= 0) snaps.set(s, snapBuf.slice());
    };
    for (let i = 0; i < SELF_TEST_FRAMES;) {
      const src = renderPattern(i === 70 ? 69 : i, 1920, 1080);
      if (captureTick(src, 0, false) !== SKIP) i++;
      await nextTask();
      pump();
    }
    while (!endChain()) {
      await nextTask();
      pump();
    }
    while (got < SELF_TEST_FRAMES || ch.snapFence !== null) {
      await nextTask();
      pump();
    }
    const first = state.snapEvery - 1;
    const last = SELF_TEST_FRAMES - 1;
    drainBegin(chain, snaps.get(first));
    for (let i = first + 1; i <= last; i++) {
      if (flags[i] & 2 && i !== last) continue;
      drainDecode(slots[i]);
    }
    drainVerify(snaps.get(last));
    let tiles = -1;
    while (tiles < 0) {
      await nextTask();
      tiles = drainVerifyResult();
    }
    return tiles;
  }

  return {
    ready,
    chain: ch,
    setSource,
    setInter(on) {
      ch.inter = on;
    },
    setDupCheck(on) {
      if (on === state.dup) return;
      state.dup = on;
      state.dupPrime = on;
      if (on) return;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbDup);
      gl.clearBufferuiv(gl.COLOR, 0, ZERO4);
    },
    setSnapEvery(n) {
      state.snapEvery = n;
    },
    startChain,
    endChain,
    captureTick,
    collect,
    collectSnapshot,
    drainBegin,
    drainDecode,
    drainVerify,
    drainVerifyResult,
    drainEmit,
    drainCollect,
    pixelTest,
    firstDraws,
    selfTest,
    renderPattern,
    dropPattern,
    dropDrain,
  };
}
