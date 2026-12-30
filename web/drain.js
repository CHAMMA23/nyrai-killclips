import { EMITS } from './gpu.js';
import './webm-muxer.js';

/**
 * @typedef {{ now: () => number, read: (file: string, at: number, len: number) => Promise<{ buf: ArrayBuffer, ms: number, error: string | null }>, putClip: (file: string, buf: ArrayBuffer, rec: object) => Promise<{ ms: number, error: string | null }>, end: (kill: object, state: string, why: string | null) => void, done: (span: object) => void, busy: () => boolean, mismatch: () => void }} DrainHooks
 */

const COLOR = {
  primaries: 'bt709',
  transfer: 'bt709',
  matrix: 'bt709',
  fullRange: false,
};
const VERIFY_STEP = 12;
const PUMP_WORK = 8;
const QUEUE = 4;
const PACED_MS = 16;
const VBR_FALLBACK = 8000000;

/**
 * @param {number[]} values
 * @returns {number | null}
 */
const median = (values) => {
  if (!values.length) return null;
  const s = Float64Array.from(values).sort();
  return s[Math.floor((s.length - 1) / 2)];
};

/**
 * @param {{ userAgent?: string, userAgentData?: { brands?: { brand: string, version: string }[] } }} nav
 * @returns {number}
 */
export function chromeMajor(nav) {
  const hint = nav.userAgentData?.brands?.find((b) => b.brand === 'Chromium');
  return (
    Number.parseInt(hint?.version, 10) ||
    Number.parseInt(/Chrome\/(\d+)\./.exec(nav.userAgent)?.[1], 10) ||
    0
  );
}

/**
 * @param {object[]} spans
 * @returns {{ bytes: number, clips: number, oldest: number | null }}
 */
export function pendingOf(spans) {
  let bytes = 0;
  let clips = 0;
  let oldest = null;
  for (const sp of spans) {
    let any = false;
    for (const k of sp.kills) {
      if (k.state !== 'pending') continue;
      any = true;
      clips++;
      if (oldest === null || k.shot < oldest) oldest = k.shot;
    }
    if (any) bytes += sp.bytes;
  }
  return { bytes, clips, oldest };
}

/**
 * @param {MessagePort} port
 * @returns {(t: string, msg: object, transfer?: Transferable[]) => Promise<any>}
 */
export function ioClient(port) {
  const waits = new Map();
  let seq = 0;
  port.onmessage = (e) => {
    const resolve = waits.get(e.data.id);
    waits.delete(e.data.id);
    resolve?.(e.data.out);
  };
  return (t, msg, transfer) =>
    new Promise((resolve) => {
      const id = ++seq;
      waits.set(id, resolve);
      port.postMessage({ ...msg, t, id }, transfer ?? []);
    });
}

export class Drain {
  /**
   * @param {object} gpu
   * @param {object} meta
   * @param {object} cfg
   * @param {DrainHooks} hooks
   * @param {number} chrome
   * @param {number} [pacedMs]
   * @param {boolean} [follow]
   */
  constructor(gpu, meta, cfg, hooks, chrome, pacedMs = PACED_MS, follow = false) {
    this.gpu = gpu;
    this.meta = meta;
    this.cfg = cfg;
    this.hooks = hooks;
    this.chrome = chrome;
    this.pacedMs = pacedMs;
    this.follow = follow;
    this.backlog = [];
    this.top = 0;
    this.job = null;
    this.enc = null;
    this.kind = 'off';
    this.until = 0;
    this.label = '';
    this.timer = 0;
    this.tokens = 0;
    this.lastFeed = 0;
    this.lastPump = 0;
    this.verify = null;
    this.dec = { job: null, seg: -1, idx: -1 };
    this.emitQ = [];
    this.bufs = new Map();
    this.dead = false;
    this.win = { frames: 0, liveMs: 0, held: false };
    this.ab = { fed: 0, workMs: 0 };
    this.stats = this.freshStats();
    this.configs = null;
    this.fallback = null;
    this.probe();
  }

  async probe() {
    const configs = {};
    let fallback = false;
    for (const [name, t] of Object.entries(this.cfg.tiers)) {
      const c = {
        codec: this.cfg.encoder.codec,
        width: t.encodeWidth,
        height: this.meta.geo[this.meta.formats[t.chain].geo].h,
        bitrate: t.newer && this.chrome >= t.newer.chrome ? t.newer.bitrate : t.bitrate,
        bitrateMode: t.bitrateMode,
        framerate: t.hz,
        latencyMode: 'quality',
        hardwareAcceleration: 'prefer-software',
      };
      if (
        c.bitrateMode === 'constant' &&
        !(await VideoEncoder.isConfigSupported(c).then(
          (r) => r.supported,
          () => false,
        ))
      ) {
        c.bitrate = VBR_FALLBACK;
        c.bitrateMode = 'variable';
        fallback = true;
      }
      configs[name] = c;
    }
    this.configs = configs;
    this.fallback = fallback;
    this.schedule();
  }

  freshStats() {
    return { frames: {}, fps: [], fightFps: [] };
  }

  takeStats() {
    this.closeWindow();
    const s = this.stats;
    this.stats = this.freshStats();
    return {
      drainFrames: s.frames,
      drainFpsP50: median(s.fps),
      drainFpsFight: median(s.fightFps),
      cbrFallback: this.fallback,
      stdMbps: this.configs ? this.configs.standard.bitrate / 1e6 : null,
    };
  }

  /**
   * @returns {{ fed: number, workMs: number }}
   */
  takeAb() {
    const out = this.ab;
    this.ab = { fed: 0, workMs: 0 };
    this.win.held = true;
    return out;
  }

  /**
   * @param {object} span
   */
  add(span) {
    const first = (sp) =>
      Math.min(...sp.kills.filter((k) => k.state === 'pending').map((k) => k.shot));
    const at = first(span);
    let i = this.backlog.length;
    while (i > 0 && first(this.backlog[i - 1]) > at) i--;
    this.backlog.splice(i, 0, span);
    this.top = Math.max(this.top, span.g);
    this.schedule();
  }

  /**
   * @returns {object | undefined}
   */
  nextSpan() {
    if (this.backlog[0]?.encErrors) return this.backlog.shift();
    const i = this.backlog.findIndex((sp) => sp.g === this.top);
    return this.backlog.splice(Math.max(0, i), 1)[0];
  }

  spans() {
    return this.job ? [this.job.span, ...this.backlog] : this.backlog;
  }

  /**
   * @param {string} file
   * @returns {object | undefined}
   */
  held(file) {
    return this.spans().find((sp) => sp.file === file);
  }

  /**
   * @param {object} span
   */
  open(span) {
    const sp = this.held(span.file);
    if (!sp) {
      this.add(span);
      return;
    }
    for (const k of span.kills) {
      const mine = sp.kills.find((x) => x.g === k.g && x.s === k.s);
      if (!mine) sp.kills.push(k);
      else if (mine.state === 'pending') {
        mine.start = k.start;
        mine.end = k.end;
      }
    }
    sp.segs.push(...span.segs.slice(sp.segs.length));
    const job = this.job;
    if (job?.span === sp) {
      const joins = sp.kills
        .filter(
          (k) =>
            k.state === 'pending' &&
            k.exp > this.hooks.now() &&
            !job.kills.some((x) => x.kill === k),
        )
        .map((kill) => ({ kill, a: -1, b: -1, fixed: false, cut: false }));
      const cur = job.started ? job.cur : 0;
      job.kills.push(...joins);
      this.extend(job);
      const late = joins.filter((x) => x.a >= 0 && x.a < cur && job.kills.includes(x));
      const own = job.kills.filter((x) => x.kill.state === 'pending' && !late.includes(x));
      const start = Math.min(...own.map((x) => x.kill.start));
      const end = Math.max(...own.map((x) => x.kill.end));
      const shared = (x) => Math.min(end, x.kill.end) - Math.max(start, x.kill.start);
      if (late.length && job.fr[cur - 1].ts - job.base < Math.max(...late.map(shared)))
        this.abort(job);
      else for (const x of late) job.kills.splice(job.kills.indexOf(x), 1);
    }
    this.schedule();
  }

  /**
   * @param {string} file
   * @param {object} rec
   */
  grow(file, rec) {
    const sp = this.held(file);
    if (!sp) return;
    sp.segs.push(rec);
    if (this.job?.span === sp) this.extend(this.job);
    this.schedule();
  }

  /**
   * @param {string} file
   * @param {object[]} segs
   */
  seal(file, segs) {
    const sp = this.held(file);
    if (!sp) {
      this.hooks.done({ file });
      return;
    }
    sp.segs.push(...segs);
    sp.open = false;
    if (this.job?.span === sp) this.extend(this.job);
    this.prune();
    this.schedule();
  }

  /**
   * @param {number} g
   * @param {number} s
   * @param {string} state
   * @param {string | null} why
   */
  lose(g, s, state, why) {
    for (const sp of this.spans().slice())
      for (const k of sp.kills)
        if (k.g === g && k.s === s && k.state === 'pending') this.hooks.end(k, state, why);
    this.prune();
  }

  /**
   * @returns {{ bytes: number, clips: number, oldest: number | null }}
   */
  pending() {
    return pendingOf(this.spans());
  }

  /**
   * @param {"off" | "paced" | "unpaced"} kind
   * @param {number} until
   * @param {string} label
   */
  window(kind, until, label) {
    this.closeWindow();
    this.kind = kind;
    this.until = until;
    this.label = label;
    this.tokens = 0;
    this.lastFeed = 0;
    this.schedule();
  }

  closeWindow() {
    if (this.win.liveMs >= 1000) {
      const fps = Math.round(this.win.frames / (this.win.liveMs / 1000));
      this.stats.fps.push(fps);
      if (this.label === 'fight' && !this.win.held) this.stats.fightFps.push(fps);
    }
    this.win = { frames: 0, liveMs: 0, held: false };
  }

  /**
   * @param {number} g
   * @param {number[]} seqs
   */
  void(g, seqs) {
    for (const sp of this.spans().slice()) {
      for (const k of sp.kills)
        if (k.g === g && k.state === 'pending' && seqs.includes(k.s))
          this.hooks.end(k, 'void', null);
    }
    this.prune();
  }

  prune() {
    if (this.job && !this.job.kills.some((x) => x.cut || x.kill.state === 'pending'))
      this.abort(this.job);
    for (const sp of this.backlog.slice()) {
      if (sp.kills.some((k) => k.state === 'pending')) continue;
      this.backlog.splice(this.backlog.indexOf(sp), 1);
      this.hooks.done(sp);
    }
  }

  stop() {
    this.dead = true;
    clearTimeout(this.timer);
    if (this.job) this.job.aborted = true;
    if (this.enc && this.enc.enc.state !== 'closed') this.enc.enc.close();
    this.enc = null;
  }

  schedule() {
    if (!this.timer && !this.dead) this.timer = setTimeout(() => this.pump(), 0);
  }

  live() {
    return (
      (this.kind === 'paced' || this.kind === 'unpaced') &&
      this.hooks.now() < this.until &&
      !this.hooks.busy()
    );
  }

  /**
   * @param {object} span
   * @returns {object | null}
   */
  makeJob(span) {
    const now = this.hooks.now();
    for (const k of span.kills)
      if (k.state === 'pending' && k.exp <= now) this.hooks.end(k, 'drop', null);
    const pending = span.kills.filter((k) => k.state === 'pending');
    if (!pending.length) return null;
    const f = this.meta.formats[span.fmt];
    const g = this.meta.geo[f.geo];
    const tier = this.cfg.tiers[pending[0].tier];
    const job = {
      span,
      kills: pending.map((kill) => ({
        kill,
        a: -1,
        b: -1,
        fixed: false,
        cut: false,
      })),
      fr: [],
      segStart: [],
      segEnd: [],
      dur: [],
      nominal: 1000 / tier.hz,
      last: -1,
      tier: pending[0].tier,
      fresh: !!tier.newer && this.chrome < tier.newer.chrome && span.segs.every((seg) => seg.fps),
      hz: tier.hz,
      width: tier.encodeWidth,
      height: g.h,
      codedWidth: g.w,
      geo: f.geo,
      fmt: span.fmt,
      started: false,
      cur: 0,
      encEnd: Number.POSITIVE_INFINITY,
      segLast: -1,
      segBufs: new Map(),
      reading: new Set(),
      verified: new Set(),
      queue: [],
      inEmit: 0,
      chunks: [],
      writes: [],
      base: 0,
      clock0: 0,
      lastKeyTs: Number.NEGATIVE_INFINITY,
      state: 'run',
      aborted: false,
      waitRead: false,
    };
    this.extend(job);
    return job.kills.length ? job : null;
  }

  /**
   * @param {object} job
   */
  extend(job) {
    const span = job.span;
    const f = this.meta.formats[span.fmt];
    const g = this.meta.geo[f.geo];
    const from = job.fr.length;
    for (let k = job.segStart.length; k < span.segs.length; k++) {
      const seg = span.segs[k];
      job.segStart.push(job.fr.length);
      const base = seg.snapAt[0] >= 0 ? seg.snapAt[0] + g.i420Bytes : seg.at;
      let ts = seg.ts0;
      let n = seg.f0;
      let gap = 0;
      for (let i = 0; i < seg.n; i++) {
        if (job.fresh && seg.gaps[gap] === i) {
          n += seg.gaps[gap + 1];
          gap += 2;
        }
        job.fr.push({
          seg: k,
          at: base + i * f.slotBytes,
          ts,
          n,
          flags: seg.flags[i],
        });
        job.dur.push(job.nominal);
        ts += seg.dur[i] / 1000;
        n++;
      }
      job.segEnd.push(job.fr.length);
    }
    const fr = job.fr;
    const joined = (k) => k > 0 && span.segs[k].snapAt[0] === span.segs[k - 1].snapAt[1];
    for (let i = from; i < fr.length; i++) {
      if (fr[i].flags & 2) continue;
      const prev = job.last;
      if (prev >= 0 && (fr[i].seg === fr[prev].seg || joined(fr[i].seg)))
        job.dur[prev] = job.fresh
          ? ((fr[i].n - fr[prev].n) * 1000) / span.segs[fr[prev].seg].fps
          : fr[i].ts - fr[prev].ts;
      job.last = i;
    }
    this.place(job);
  }

  /**
   * @param {object} job
   */
  place(job) {
    const fr = job.fr;
    const open = !!job.span.open;
    for (const x of job.kills.slice()) {
      if (x.kill.state !== 'pending') continue;
      let a = -1;
      let b = -1;
      let past = false;
      let still = false;
      for (let i = 0; i < fr.length; i++) {
        if (fr[i].flags & 2) {
          if (fr[i].ts >= x.kill.start && fr[i].ts <= x.kill.end) still = true;
          continue;
        }
        if (a < 0 && fr[i].ts >= x.kill.start) a = i;
        if (fr[i].ts <= x.kill.end) b = i;
        else past = true;
      }
      x.a = a;
      x.b = b;
      x.fixed = past || !open;
      if (x.fixed && (a < 0 || b < a)) {
        job.kills.splice(job.kills.indexOf(x), 1);
        this.hooks.end(x.kill, 'lost', still ? 'still' : 'spill');
      }
    }
    const pending = job.kills.filter((x) => x.kill.state === 'pending');
    if (!job.started) {
      const starts = pending.filter((x) => x.a >= 0).map((x) => x.a);
      if (starts.length) {
        const encStart = Math.min(...starts);
        job.base = fr[encStart].ts;
        job.cur = job.segStart[fr[encStart].seg];
        job.started = true;
      }
    }
    if (open) {
      job.segLast = job.segStart.length - 1;
    } else if (pending.length) {
      job.encEnd = Math.max(...pending.map((x) => x.b));
      job.segLast = fr[job.encEnd].seg;
    }
  }

  /**
   * @param {object} job
   * @param {number} i
   * @returns {boolean}
   */
  need(job, i) {
    for (const x of job.kills)
      if (x.kill.state === 'pending' && x.a >= 0 && i >= x.a && (!x.fixed || i <= x.b)) return true;
    return false;
  }

  /**
   * @param {object} job
   * @param {number} k
   * @returns {boolean}
   */
  needSeg(job, k) {
    const lo = job.segStart[k];
    const hi = job.segEnd[k] - 1;
    for (const x of job.kills)
      if (x.kill.state === 'pending' && x.a >= 0 && x.a <= hi && (!x.fixed || x.b >= lo))
        return true;
    return false;
  }

  /**
   * @param {object} job
   * @param {number} i
   * @returns {number}
   */
  stamp(job, i) {
    return job.clock0 + Math.round((job.fr[i].ts - job.base) * 1000);
  }

  nextJob() {
    while (!this.job) {
      const span = this.nextSpan();
      if (!span) return;
      const job = this.makeJob(span);
      if (!job) {
        this.hooks.done(span);
        continue;
      }
      const e = this.encoder(job);
      job.clock0 = e.clock;
      e.job = job;
      this.job = job;
      this.prefetch(job);
    }
  }

  /**
   * @param {object} job
   * @returns {object}
   */
  encoder(job) {
    if (!job.fresh && this.enc && this.enc.key === job.tier && this.enc.enc.state === 'configured')
      return this.enc;
    if (this.enc && this.enc.enc.state !== 'closed') this.enc.enc.close();
    const e = {
      key: job.tier,
      fed: 0,
      out: 0,
      error: null,
      clock: 0,
      job: null,
      flushing: false,
      enc: null,
    };
    e.enc = new VideoEncoder({
      output: (chunk) => this.onChunk(e, chunk),
      error: (err) => {
        e.error = String(err?.message ?? err);
        this.schedule();
      },
    });
    e.enc.configure(this.configs[job.tier]);
    this.enc = e;
    return e;
  }

  /**
   * @param {object} e
   * @param {EncodedVideoChunk} chunk
   */
  onChunk(e, chunk) {
    e.out++;
    const job = e.job;
    if (job && !job.aborted) {
      const data = new ArrayBuffer(chunk.byteLength);
      chunk.copyTo(data);
      job.chunks.push({ t: chunk.timestamp, key: chunk.type === 'key', data });
    }
    this.schedule();
  }

  /**
   * @param {object} job
   */
  prefetch(job) {
    let asked = 0;
    for (
      let k =
        this.follow && job.cur >= job.fr.length
          ? job.segStart.length
          : job.fr[Math.min(job.cur, job.fr.length - 1)].seg;
      k <= job.segLast && asked < 2;
      k++
    ) {
      if (!this.needSeg(job, k)) continue;
      asked++;
      this.read(job, k);
    }
  }

  /**
   * @param {object} job
   * @param {number} k
   */
  read(job, k) {
    if (job.segBufs.has(k) || job.reading.has(k) || job.aborted) return;
    job.reading.add(k);
    const seg = job.span.segs[k];
    const start = seg.at;
    const len = seg.snapAt[1] + this.meta.geo[job.geo].i420Bytes - start;
    this.hooks.read(job.span.file, start, len).then((out) => {
      job.reading.delete(k);
      job.waitRead = false;
      if (job.aborted) return;
      if (out.error) {
        this.fail(job, 'evicted');
        return;
      }
      const snap = this.meta.geo[job.geo].i420Bytes;
      const slot = this.meta.formats[job.fmt].slotBytes;
      const base = seg.snapAt[0] >= 0 ? seg.snapAt[0] + snap : seg.at;
      const frames = [];
      for (let i = 0; i < seg.n; i++)
        frames.push(new Uint32Array(out.buf, base + i * slot - start, slot >> 2));
      const open = seg.snapAt[0] >= 0 ? new Uint8Array(out.buf, seg.snapAt[0] - start, snap) : null;
      job.segBufs.set(k, {
        open,
        close: new Uint8Array(out.buf, seg.snapAt[1] - start, snap),
        frames,
      });
      this.schedule();
    });
  }

  /**
   * @param {object} job
   * @param {string} why
   */
  fail(job, why) {
    for (const x of job.kills)
      if (x.kill.state === 'pending' && !x.cut) this.hooks.end(x.kill, 'lost', why);
    this.abort(job);
  }

  /**
   * @param {object} job
   */
  abort(job) {
    if (job.aborted) return;
    job.aborted = true;
    for (const q of job.queue) this.give(job.geo, q.buf);
    job.queue.length = 0;
    if (this.dec.job === job) this.dec.job = null;
    if (this.enc?.job === job) {
      if (this.enc.enc.state !== 'closed') this.enc.enc.close();
      this.enc = null;
    }
    if (this.job === job) this.job = null;
    if (job.writes.length) Promise.all(job.writes).then(() => this.release(job.span));
    else this.release(job.span);
    this.schedule();
  }

  /**
   * @param {object} span
   */
  release(span) {
    if (span.kills.some((k) => k.state === 'pending')) this.add(span);
    else this.hooks.done(span);
  }

  /**
   * @param {object} job
   * @param {number} k
   */
  mismatch(job, k) {
    this.hooks.mismatch();
    const lo = job.segStart[k];
    const hi = job.segEnd[k] - 1;
    for (const x of job.kills)
      if (x.kill.state === 'pending' && !x.cut && x.a >= 0 && x.a <= hi && (!x.fixed || x.b >= lo))
        this.hooks.end(x.kill, 'lost', 'mismatch');
    if (!job.kills.some((x) => x.cut || x.kill.state === 'pending')) this.abort(job);
  }

  /**
   * @param {string} geo
   * @returns {Uint8Array}
   */
  take(geo) {
    const list = this.bufs.get(geo);
    return list?.length ? list.pop() : new Uint8Array(this.meta.geo[geo].i420Bytes);
  }

  /**
   * @param {string} geo
   * @param {Uint8Array} buf
   */
  give(geo, buf) {
    const list = this.bufs.get(geo);
    if (list) list.push(buf);
    else this.bufs.set(geo, [buf]);
  }

  collectEmits() {
    while (this.emitQ.length) {
      const head = this.emitQ[0];
      const buf = this.take(head.job.geo);
      if (!this.gpu.drainCollect(buf)) {
        this.give(head.job.geo, buf);
        return;
      }
      this.emitQ.shift();
      head.job.inEmit--;
      if (head.job.aborted) this.give(head.job.geo, buf);
      else head.job.queue.push({ buf, i: head.i });
    }
  }

  pollVerify() {
    const v = this.verify;
    if (!v?.issued) return true;
    const tiles = this.gpu.drainVerifyResult();
    if (tiles < 0) return false;
    this.verify = null;
    this.dec.job = null;
    if (v.job.aborted) return true;
    if (tiles > 0) this.mismatch(v.job, v.k);
    else v.job.verified.add(v.k);
    return true;
  }

  decodeStep() {
    const gpu = this.gpu;
    let work = 0;
    while (work < PUMP_WORK) {
      const v = this.verify;
      if (v) {
        if (v.job.aborted && !v.issued) {
          this.verify = null;
          continue;
        }
        if (!v.issued) {
          const sb = v.job.segBufs.get(v.k);
          const stop = Math.min(v.end, v.i + VERIFY_STEP);
          for (; v.i < stop; v.i++) gpu.drainDecode(sb.frames[v.i - v.first]);
          work += VERIFY_STEP;
          if (v.i < v.end) continue;
          gpu.drainVerify(sb.close);
          v.issued = true;
        }
        if (!this.pollVerify()) return;
        continue;
      }
      const job = this.job;
      if (!job || !job.started || job.state !== 'run' || job.aborted || job.waitRead) return;
      if (job.queue.length + job.inEmit >= QUEUE) return;
      if (job.cur > job.encEnd) {
        job.state = 'flush';
        return;
      }
      if (job.cur >= job.fr.length) return;
      const k = job.fr[job.cur].seg;
      if (!this.needSeg(job, k)) {
        job.segBufs.delete(k);
        job.cur = job.segEnd[k];
        this.dec.job = null;
        this.prefetch(job);
        continue;
      }
      const sb = job.segBufs.get(k);
      if (!sb) {
        job.waitRead = true;
        this.read(job, k);
        return;
      }
      const first = job.segStart[k];
      if (!job.verified.has(k)) {
        gpu.drainBegin(job.fmt, sb.open);
        this.verify = {
          job,
          k,
          first,
          i: first,
          end: job.segEnd[k],
          issued: false,
        };
        this.dec.job = null;
        continue;
      }
      if (this.emitQ.length >= EMITS) return;
      if (!(this.dec.job === job && this.dec.seg === k && this.dec.idx === job.cur - 1)) {
        gpu.drainBegin(job.fmt, sb.open);
        for (let i = first; i < job.cur; i++) gpu.drainDecode(sb.frames[i - first]);
        work += job.cur - first;
        this.dec.job = job;
        this.dec.seg = k;
      }
      const i = job.cur;
      gpu.drainDecode(sb.frames[i - first]);
      this.dec.idx = i;
      job.cur++;
      work++;
      if (this.need(job, i) && !(job.fr[i].flags & 2)) {
        gpu.drainEmit(this.cfg.encoder.sharpen);
        this.emitQ.push({ job, i });
        job.inEmit++;
      }
      if (job.cur >= job.segEnd[k]) {
        job.segBufs.delete(k);
        this.prefetch(job);
      }
    }
  }

  /**
   * @param {boolean} live
   */
  feed(live) {
    const job = this.job;
    const e = this.enc;
    const t = performance.now();
    if (this.kind === 'paced' && job) {
      this.tokens = Math.min(3, this.tokens + ((t - (this.lastFeed || t)) * job.hz) / 1000);
      this.lastFeed = t;
    }
    if (!live || !job || !e || job.aborted) return;
    if (e.error) {
      this.encoderFailed(job);
      return;
    }
    while (
      job.queue.length &&
      e.fed - e.out < this.cfg.encoder.inFlight &&
      (this.kind !== 'paced' || this.tokens >= 1) &&
      this.hooks.now() < this.until
    ) {
      const q = job.queue[0];
      if (job.span.open && q.i >= job.last) break;
      job.queue.shift();
      if (!this.need(job, q.i)) {
        this.give(job.geo, q.buf);
        continue;
      }
      const f = job.fr[q.i];
      const keyFrame =
        job.kills.some((x) => x.a === q.i) || f.ts - job.lastKeyTs >= this.cfg.encoder.keyframeMs;
      const frame = new VideoFrame(q.buf, {
        format: 'I420',
        codedWidth: job.codedWidth,
        codedHeight: job.height,
        visibleRect: { x: 0, y: 0, width: job.width, height: job.height },
        timestamp: this.stamp(job, q.i),
        duration: Math.round(job.dur[q.i] * 1000),
        colorSpace: COLOR,
      });
      e.enc.encode(frame, { keyFrame });
      frame.close();
      this.give(job.geo, q.buf);
      if (keyFrame) job.lastKeyTs = f.ts;
      e.fed++;
      this.win.frames++;
      this.ab.fed++;
      this.stats.frames[this.label] = (this.stats.frames[this.label] ?? 0) + 1;
      if (this.kind === 'paced') this.tokens -= 1;
    }
  }

  /**
   * @param {object} job
   */
  encoderFailed(job) {
    const e = this.enc;
    if (e && e.enc.state !== 'closed') e.enc.close();
    this.enc = null;
    job.span.encErrors = (job.span.encErrors ?? 0) + 1;
    if (job.span.encErrors >= 2) {
      this.fail(job, 'encoder');
      return;
    }
    job.aborted = true;
    for (const q of job.queue) this.give(job.geo, q.buf);
    if (this.dec.job === job) this.dec.job = null;
    this.job = null;
    const back = () => {
      this.backlog.unshift(job.span);
      this.schedule();
    };
    if (job.writes.length) Promise.all(job.writes).then(back);
    else back();
  }

  finish() {
    const job = this.job;
    const e = this.enc;
    if (!job || !e || job.state !== 'flush' || job.queue.length || job.inEmit || e.flushing) return;
    e.flushing = true;
    e.enc.flush().then(
      () => {
        e.flushing = false;
        if (job.aborted) return;
        e.clock = this.stamp(job, job.encEnd) + 1000000;
        e.job = null;
        if (job.fresh) {
          e.enc.close();
          this.enc = null;
        }
        if (this.job === job) this.job = null;
        this.finishJob(job).finally(() => this.schedule());
      },
      () => {
        e.flushing = false;
        if (!job.aborted) this.encoderFailed(job);
      },
    );
  }

  /**
   * @param {object} job
   */
  async finishJob(job) {
    for (const x of job.kills)
      if (!x.cut && x.kill.state === 'pending') job.writes.push(this.clip(job, x));
    job.chunks.length = 0;
    await Promise.all(job.writes);
    this.release(job.span);
    if (!this.job && !this.backlog.length && this.enc && !this.enc.flushing) {
      this.enc.enc.close();
      this.enc = null;
    }
  }

  /**
   * @param {object} job
   * @param {{ kill: object, a: number, b: number }} x
   * @returns {Promise<void> | undefined}
   */
  clip(job, { kill, a, b }) {
    const t0 = this.stamp(job, a);
    const t1 = this.stamp(job, b);
    const slice = job.chunks.filter((c) => c.t >= t0 && c.t <= t1);
    if (!slice.length || !slice[0].key) {
      this.hooks.end(kill, 'lost', 'encoder');
      return;
    }
    const webm = self.KcWebm.mux({
      frames: slice.map((c) => ({
        ts: c.t / 1000,
        key: c.key,
        data: c.data,
      })),
      width: job.width,
      height: job.height,
      durationMs: job.fr[b].ts - job.fr[a].ts + job.dur[b],
    });
    const bytes = webm.buffer.byteLength;
    if (bytes > this.cfg.maxClipBytes) {
      this.hooks.end(kill, 'lost', 'tooBig');
      return;
    }
    const file = `c-${kill.g}-${kill.s}.webm`;
    const off = Math.max(0, Math.round(kill.shot - job.fr[a].ts));
    return this.hooks
      .putClip(file, webm.buffer, {
        k: 'clip',
        g: kill.g,
        s: kill.s,
        file,
        bytes,
        off,
        exp: kill.exp,
        sh: kill.sh,
      })
      .then((out) => this.hooks.end(kill, out.error ? 'lost' : 'clip', out.error ? 'io' : null));
  }

  /**
   * @param {object} job
   */
  reap(job) {
    const out = job.chunks.at(-1)?.t;
    for (const x of job.kills)
      if (!x.cut && x.kill.state === 'pending' && out >= this.stamp(job, x.b)) {
        x.cut = true;
        job.writes.push(this.clip(job, x));
      }
  }

  /**
   * @param {object} job
   * @returns {boolean}
   */
  starved(job) {
    return (
      !!job.span.open &&
      (!job.started || job.cur >= job.fr.length) &&
      !(job.queue.length && job.queue[0].i < job.last)
    );
  }

  pump() {
    this.timer = 0;
    if (this.dead || !this.configs) return;
    const t = performance.now();
    const live = this.live();
    if (live && this.lastPump) {
      this.win.liveMs += t - this.lastPump;
      this.ab.workMs += t - this.lastPump;
    }
    this.collectEmits();
    if (live) {
      this.nextJob();
      this.decodeStep();
      this.collectEmits();
    } else {
      this.pollVerify();
    }
    this.feed(live);
    const job = this.job;
    if (this.follow && live && job && !job.span.open && !job.aborted) this.reap(job);
    this.finish();
    const e = this.enc;
    const pending =
      this.emitQ.length > 0 || !!this.verify?.issued || (!!e && (e.fed > e.out || e.flushing));
    const work = this.job ? !this.starved(this.job) : this.backlog.length > 0;
    this.lastPump = live && work ? t : 0;
    if (live && work)
      this.timer = setTimeout(() => this.pump(), this.kind === 'paced' ? this.pacedMs : 0);
    else if (pending) this.timer = setTimeout(() => this.pump(), 4);
  }
}
