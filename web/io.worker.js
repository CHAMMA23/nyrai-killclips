import { Lane } from './lane.js';
import { JOURNAL, replay } from './ring.js';
import './webm-muxer.js';

const MAX_HUDS = 256;
const MAX_HUD_BYTES = 4 << 20;

const enc = new TextEncoder();
const dec = new TextDecoder();
const bucket = { rate: 0, cap: 1 << 22, tokens: 0, at: 0 };
const files = new Map();
const live = new Map();
const huds = new Map();

let root = null;
let journal = null;
let tail = Promise.resolve();
let put = null;
let lane = null;
let hudBytes = 0;
let maxClipBytes = 0;

const now = () => performance.now();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const errText = (e) => `${e?.name ?? 'Error'}: ${e?.message ?? e}`;
const notFound = (e) => {
  if (e?.name !== 'NotFoundError') throw e;
};

/**
 * @param {FileSystemSyncAccessHandle} h
 * @param {Uint8Array} u8
 * @param {number} at
 * @returns {Promise<{ n: number, ms: number }>}
 */
async function paced(h, u8, at) {
  for (;;) {
    const t = now();
    bucket.tokens = Math.min(bucket.cap, bucket.tokens + ((t - bucket.at) * bucket.rate) / 1000);
    bucket.at = t;
    if (bucket.tokens >= u8.length) break;
    await sleep(Math.ceil(((u8.length - bucket.tokens) * 1000) / bucket.rate));
  }
  bucket.tokens -= u8.length;
  const t = now();
  const n = h.write(u8, { at });
  return { n, ms: now() - t };
}

/**
 * @param {FileSystemSyncAccessHandle} h
 * @param {Uint8Array} u8
 * @param {number} at
 * @returns {Promise<number>}
 */
async function pacedAll(h, u8, at) {
  let ms = 0;
  for (let o = 0; o < u8.length; o += bucket.cap) {
    const piece = u8.subarray(o, Math.min(u8.length, o + bucket.cap));
    const r = await paced(h, piece, at + o);
    if (r.n !== piece.length) throw new Error(`short write ${r.n} of ${piece.length}`);
    ms = Math.max(ms, r.ms);
  }
  return ms;
}

/**
 * @param {string} name
 * @param {boolean} create
 */
async function fileOf(name, create) {
  let f = files.get(name);
  if (f) return f;
  const h = await (await root.getFileHandle(name, { create })).createSyncAccessHandle();
  f = { h, size: await h.getSize() };
  files.set(name, f);
  return f;
}

/**
 * @param {string} name
 */
async function closeFile(name) {
  const f = files.get(name);
  if (!f) return;
  files.delete(name);
  await f.h.close();
}

/**
 * @param {string} name
 */
async function remove(name) {
  await closeFile(name);
  await root.removeEntry(name).catch(notFound);
}

/**
 * @param {string} key
 */
function release(key) {
  const b = huds.get(key);
  if (b === undefined) return;
  huds.delete(key);
  hudBytes -= b.length;
}

/**
 * @param {string} key
 * @param {string} b
 */
function hold(key, b) {
  release(key);
  huds.set(key, b);
  hudBytes += b.length;
  for (const [k, v] of huds) {
    if (huds.size <= MAX_HUDS && hudBytes <= MAX_HUD_BYTES) break;
    huds.delete(k);
    hudBytes -= v.length;
  }
}

/**
 * @param {object[]} recs
 */
function track(recs) {
  for (const r of recs) {
    const key = `${r.g}:${r.s}`;
    if (r.k === 'pin') live.set(key, 'pending');
    else if (r.k === 'clip') {
      live.set(key, 'clip');
      release(key);
    } else if (r.k === 'up' || r.k === 'lost' || r.k === 'void' || r.k === 'drop') {
      live.delete(key);
      release(key);
    }
  }
}

/**
 * @param {Uint8Array} u8
 * @param {string} b
 * @param {number} off
 * @returns {Uint8Array | null}
 */
function tagClip(u8, b, off) {
  try {
    const binary = Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
    return new Uint8Array(
      self.KcWebm.mux({
        ...self.KcWebm.demux(u8),
        tags: [
          { name: 'NYRAI_HUD', binary },
          { name: 'NYRAI_KILL_MS', string: String(off) },
        ],
      }).buffer,
    );
  } catch (e) {
    self.postMessage({ ev: 'error', where: 'tag', message: errText(e) });
    return null;
  }
}

/**
 * @param {object[]} recs
 * @returns {Promise<number>}
 */
async function append(recs) {
  const bytes = enc.encode(recs.map((r) => `${JSON.stringify(r)}\n`).join(''));
  await pacedAll(journal.h, bytes, journal.size);
  journal.size += bytes.length;
  track(recs);
  if (!live.size && journal.size > 0) {
    await journal.h.truncate(0);
    journal.size = 0;
  }
  return journal.size;
}

/**
 * @param {object} rec
 */
function clipReady(rec) {
  self.postMessage({
    ev: 'clipReady',
    gameId: rec.g,
    seq: rec.s,
    file: rec.file,
    bytes: rec.bytes,
    offsetMs: rec.off,
    expiresAt: rec.exp,
    shadow: rec.sh === 1,
    hud: rec.hud === 1,
  });
}

/**
 * @param {{ cfg: object, now: number, rate: number }} m
 */
async function open(m) {
  bucket.rate = m.rate;
  bucket.cap = m.cfg.spillBatchBytes;
  bucket.tokens = 0;
  bucket.at = now();
  maxClipBytes = m.cfg.maxClipBytes;
  try {
    root = await navigator.storage.getDirectory();
    const h = await (await root.getFileHandle(JOURNAL, { create: true })).createSyncAccessHandle();
    journal = { h, size: await h.getSize() };
    const buf = new Uint8Array(journal.size);
    h.read(buf, { at: 0 });
    const end = buf.lastIndexOf(10) + 1;
    if (end < journal.size) {
      await h.truncate(end);
      journal.size = end;
    }
    const recs = [];
    for (const line of dec.decode(buf.subarray(0, end)).split('\n')) {
      if (!line) continue;
      try {
        recs.push(JSON.parse(line));
      } catch (e) {
        if (!(e instanceof SyntaxError)) throw e;
      }
    }
    const list = new Map();
    for await (const [name, handle] of root.entries()) {
      if (handle.kind === 'file' && name !== JOURNAL) list.set(name, (await handle.getFile()).size);
    }
    const r = replay(recs, list, m.now);
    for (const [key, state] of r.live) live.set(key, state);
    for (const rec of recs) {
      const key = `${rec.g}:${rec.s}`;
      if (rec.k === 'hud' && live.get(key) === 'pending') hold(key, rec.b);
    }
    queueMicrotask(() => {
      for (const c of r.clips) clipReady(c);
    });
    return {
      ok: true,
      spans: r.spans,
      lostPins: r.lostPins.map((p) => ({ gameId: p.g, seq: p.s, why: p.why })),
      expired: {
        kills: r.expired.map((p) => ({ gameId: p.g, seq: p.s })),
        files: r.remove,
      },
    };
  } catch (e) {
    journal = null;
    return { ok: false, why: errText(e) };
  }
}

const ops = {
  open,
  pace(m) {
    bucket.rate = m.rate;
    return {};
  },
  async write(m) {
    const u8 = new Uint8Array(m.buf, 0, m.len);
    try {
      const f = await fileOf(m.file, true);
      const r = await paced(f.h, u8, m.at);
      f.size = Math.max(f.size, m.at + m.len);
      return {
        buf: m.buf,
        ms: r.ms,
        error: r.n === m.len ? null : `short write ${r.n} of ${m.len}`,
      };
    } catch (e) {
      return { buf: m.buf, ms: 0, error: errText(e) };
    }
  },
  async close(m) {
    await closeFile(m.file);
    return {};
  },
  async journal(m) {
    return { bytes: await append(m.recs) };
  },
  async read(m) {
    const buf = new ArrayBuffer(m.len);
    const t = now();
    try {
      const f = await fileOf(m.file, false);
      const n = f.h.read(new Uint8Array(buf), { at: m.at });
      return {
        buf,
        ms: now() - t,
        error: n === m.len ? null : `short read ${n} of ${m.len}`,
      };
    } catch (e) {
      return { buf, ms: now() - t, error: errText(e) };
    }
  },
  async hud(m) {
    const key = `${m.g}:${m.s}`;
    if (live.get(key) !== 'pending') return {};
    await append([{ k: 'hud', g: m.g, s: m.s, b: m.b }]);
    hold(key, m.b);
    return {};
  },
  async putClip(m) {
    let u8 = new Uint8Array(m.buf);
    const b = huds.get(`${m.rec.g}:${m.rec.s}`);
    const tagged = b === undefined ? null : tagClip(u8, b, m.rec.off);
    if (tagged && tagged.length <= maxClipBytes) {
      u8 = tagged;
      m.rec.bytes = u8.length;
      m.rec.hud = 1;
    }
    try {
      const f = await fileOf(m.file, true);
      if (f.size) await f.h.truncate(0);
      const ms = await pacedAll(f.h, u8, 0);
      f.size = u8.length;
      await append([m.rec]);
      queueMicrotask(() => clipReady(m.rec));
      return { ms, error: null };
    } catch (e) {
      return { ms: 0, error: errText(e) };
    }
  },
  async del(m) {
    await remove(m.file);
    return {};
  },
  async done(m) {
    await remove(`c-${m.gameId}-${m.seq}.webm`);
    await append([{ k: 'up', g: m.gameId, s: m.seq }]);
    return {};
  },
  async drop(m) {
    await remove(`c-${m.gameId}-${m.seq}.webm`);
    await append([{ k: 'drop', g: m.gameId, s: m.seq }]);
    return {};
  },
};

/**
 * @param {() => Promise<any>} fn
 * @returns {Promise<any>}
 */
function queued(fn) {
  const p = tail.then(fn);
  tail = p.catch(() => {});
  return p;
}

/**
 * @param {string} file
 * @returns {Promise<ArrayBuffer>}
 */
const whole = (file) =>
  queued(async () => {
    const f = await fileOf(file, false);
    const buf = new ArrayBuffer(f.size);
    f.h.read(new Uint8Array(buf), { at: 0 });
    return buf;
  });

/**
 * @param {{ file: string, url: string, headers: Record<string, string>, timeoutMs: number }} m
 */
async function upload(m) {
  const ctl = new AbortController();
  put = ctl;
  let body;
  try {
    body = await whole(m.file);
  } catch (e) {
    if (put === ctl) put = null;
    return { ok: false, status: 0, ms: 0, bytes: 0, error: errText(e) };
  }
  if (ctl.signal.aborted) {
    if (put === ctl) put = null;
    return { ok: false, status: 0, ms: 0, bytes: body.byteLength };
  }
  const timer = setTimeout(() => ctl.abort(), m.timeoutMs);
  const t = now();
  try {
    const res = await fetch(m.url, {
      method: 'PUT',
      body,
      headers: m.headers,
      signal: ctl.signal,
    });
    return {
      ok: res.ok,
      status: res.status,
      ms: now() - t,
      bytes: body.byteLength,
    };
  } catch (e) {
    if (e.name !== 'AbortError' && !(e instanceof TypeError)) throw e;
    return { ok: false, status: 0, ms: now() - t, bytes: body.byteLength };
  } finally {
    clearTimeout(timer);
    if (put === ctl) put = null;
  }
}

/**
 * @param {{ gameId: number, seq: number, file: string, key: string, token: string }} m
 * @returns {Promise<{ ok: boolean, e?: string, down?: boolean, error?: string }>}
 */
async function laneSend(m) {
  let buf;
  try {
    buf = await whole(m.file);
  } catch (e) {
    return { ok: false, error: errText(e) };
  }
  return lane.send({
    g: m.gameId,
    s: m.seq,
    key: m.key,
    token: m.token,
    buf: new Uint8Array(buf),
  });
}

/**
 * @param {object} msg
 * @param {(data: object, transfer: Transferable[]) => void} reply
 */
function run(msg, reply) {
  queued(async () => {
    let out;
    try {
      out = await ops[msg.t](msg);
    } catch (e) {
      out = { error: errText(e) };
    }
    if (msg.id !== undefined) reply({ id: msg.id, out }, out?.buf ? [out.buf] : []);
  });
}

self.onmessage = (event) => {
  const m = event.data;
  if (m.t === 'init') {
    const port = m.port;
    port.onmessage = (e) => run(e.data, (data, transfer) => port.postMessage(data, transfer));
  } else if (m.t === 'upload') {
    upload(m).then((out) => self.postMessage({ id: m.id, out }));
  } else if (m.t === 'abort') {
    put?.abort();
  } else if (m.t === 'lane') {
    lane = new Lane(m.cfg, {
      now,
      open: (url) => new WebSocket(url),
      later: (fn, ms) => setTimeout(fn, ms),
      emit: (d) => self.postMessage(d),
    });
  } else if (m.t === 'laneMode') {
    lane.setMode(m);
  } else if (m.t === 'laneSend') {
    laneSend(m).then((out) => self.postMessage({ id: m.id, out }));
  } else {
    run(m, (data, transfer) => self.postMessage(data, transfer));
  }
};
