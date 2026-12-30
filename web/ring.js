/**
 * @typedef {{ k: "seg", g: number, file: string, fmt: string, at: number, n: number, f0: number, fps: number, ts0: number, ts1: number, dur: number[], gaps: number[], flags: number[], snapAt: number[], last: number }} SegRecord
 * @typedef {{ g: number, s: number, shot: number, start: number, end: number, round: number, exp: number, tier: string, sh: number, file?: string, state: string, why?: string | null }} Kill
 * @typedef {{ id: number, file: string, g: number, fmt: string, cid: number, entryKey: number, entryTs: number, endTs: number, endKey: number | null, chainEnded: boolean, kills: Kill[], fk: number, ks: number, lastKey: number, at: number, batch: { buf: ArrayBuffer, u8: Uint8Array, len: number, at: number, rec?: SegRecord } | null, seg: object | null, segs: SegRecord[], final: boolean, sealed: boolean, ioError: string | null, bad: number[][], pendingWrites: number, bytes: number, shown?: number }} Span
 * @typedef {{ fmt: string, hz: number, slot: number, snap: number, cap: number, scap: number, bytes: number, batches: number, batchBytes: number, rate: number, preMs: number, postMs: number, pinAgeMaxMs: number, capBytes: number }} Layout
 * @typedef {{ now: () => number, save: (file: string, buf: ArrayBuffer, at: number, len: number) => Promise<{ buf: ArrayBuffer, ms: number, error: string | null }>, journal: (recs: object[]) => void, end: (kill: Kill, state: string, why: string | null) => void, sealed: (span: Span) => void, diskBytes: () => number, spanBase: number, written?: (span: Span, rec: SegRecord) => void, trimmed?: (span: Span) => void }} RingHooks
 */

export const JOURNAL = 'journal.jsonl';
const SHOT_SLACK_MS = 500;
const MIN_PRE_MS = 4000;

const frameKey = (n) => 2 * n;
const snapKey = (n) => 2 * n + 1;

/**
 * @param {object} cfg
 * @param {string} tier
 * @param {object} meta
 * @returns {Layout}
 */
export function layout(cfg, tier, meta) {
  const t = cfg.tiers[tier];
  const f = meta.formats[t.chain];
  const g = meta.geo[f.geo];
  const seconds = t.ringMs / 1000;
  const cap = Math.ceil(seconds * t.hz);
  const scap = Math.ceil(seconds) + 4;
  return {
    fmt: t.chain,
    hz: t.hz,
    slot: f.slotBytes,
    snap: g.i420Bytes,
    cap,
    scap,
    bytes: cap * f.slotBytes + scap * g.i420Bytes,
    batches: t.spillBatches,
    batchBytes: cfg.spillBatchBytes,
    rate: f.slotBytes * t.hz + g.i420Bytes,
    preMs: cfg.preMs,
    postMs: cfg.postMs,
    pinAgeMaxMs: cfg.pinAgeMaxMs,
    capBytes: cfg.backlogCapBytes,
  };
}

/**
 * @param {SegRecord[]} segs
 * @param {{ shot: number, end: number }} k
 * @returns {boolean}
 */
export function covers(segs, k) {
  if (!segs.length || segs[0].ts0 > k.shot) return false;
  const last = segs[segs.length - 1];
  return last.ts1 >= k.end || (last.last === 1 && last.ts1 >= k.shot - SHOT_SLACK_MS);
}

/**
 * @param {object[]} recs
 * @param {Map<string, number>} files
 * @param {number} now
 * @returns {{ spans: { file: string, g: number, fmt: string, segs: SegRecord[], kills: Kill[], bytes: number }[], clips: object[], lostPins: { g: number, s: number, why: string }[], expired: { g: number, s: number }[], remove: string[], live: Map<string, string> }}
 */
export function replay(recs, files, now) {
  const kills = new Map();
  const segs = new Map();
  for (const r of recs) {
    if (r.k === 'pin') {
      kills.set(`${r.g}:${r.s}`, { pin: r, state: 'pending', clip: null });
    } else if (r.k === 'seg') {
      const list = segs.get(r.file);
      if (list) list.push(r);
      else segs.set(r.file, [r]);
    } else if (r.k === 'clip') {
      const e = kills.get(`${r.g}:${r.s}`);
      if (e && e.state === 'pending') {
        e.state = 'clip';
        e.clip = r;
      }
    } else if (r.k === 'up' || r.k === 'lost' || r.k === 'void' || r.k === 'drop') {
      const e = kills.get(`${r.g}:${r.s}`);
      if (e) e.state = r.k;
    }
  }

  const out = {
    spans: [],
    clips: [],
    lostPins: [],
    expired: [],
    remove: [],
    live: new Map(),
  };
  const spans = new Map();
  const keep = new Set();
  for (const [key, e] of kills) {
    const p = e.pin;
    if (e.state !== 'pending' && e.state !== 'clip') continue;
    if (p.exp <= now) {
      out.expired.push({ g: p.g, s: p.s });
      continue;
    }
    if (e.state === 'clip') {
      if (!files.has(e.clip.file)) {
        out.lostPins.push({ g: p.g, s: p.s, why: 'evicted' });
        continue;
      }
      out.clips.push(e.clip);
      out.live.set(key, 'clip');
      keep.add(e.clip.file);
      continue;
    }
    const list = segs.get(p.file) ?? [];
    if (!files.has(p.file) || !covers(list, p)) {
      out.lostPins.push({ g: p.g, s: p.s, why: 'crash' });
      continue;
    }
    let sp = spans.get(p.file);
    if (!sp) {
      sp = {
        file: p.file,
        g: p.g,
        fmt: list[0].fmt,
        segs: list,
        kills: [],
        bytes: files.get(p.file) ?? 0,
      };
      spans.set(p.file, sp);
    }
    sp.kills.push({
      g: p.g,
      s: p.s,
      shot: p.shot,
      start: p.start,
      end: p.end,
      round: p.round,
      exp: p.exp,
      tier: p.tier,
      sh: p.sh,
      file: p.file,
      state: 'pending',
      why: null,
    });
    out.live.set(key, 'pending');
    keep.add(p.file);
  }
  out.spans = [...spans.values()];
  for (const name of files.keys()) if (!keep.has(name)) out.remove.push(name);
  return out;
}

export class Ring {
  /**
   * @param {Layout} L
   * @param {ArrayBuffer} buffer
   * @param {ArrayBuffer[]} batches
   * @param {RingHooks} hooks
   */
  constructor(L, buffer, batches, hooks) {
    this.L = L;
    this.hooks = hooks;
    this.follow = !!hooks.written;
    this.cap = L.cap;
    this.scap = L.scap;
    this.u8 = [];
    this.u32 = [];
    for (let i = 0; i < L.cap; i++) {
      this.u8.push(new Uint8Array(buffer, i * L.slot, L.slot));
      this.u32.push(new Uint32Array(buffer, i * L.slot, L.slot >> 2));
    }
    this.su8 = [];
    for (let i = 0; i < L.scap; i++)
      this.su8.push(new Uint8Array(buffer, L.cap * L.slot + i * L.snap, L.snap));
    this.cid = new Int32Array(L.cap).fill(-1);
    this.frame = new Int32Array(L.cap);
    this.ts = new Float64Array(L.cap);
    this.flags = new Uint8Array(L.cap);
    this.held = new Uint8Array(L.cap);
    this.scid = new Int32Array(L.scap).fill(-1);
    this.sframe = new Int32Array(L.scap);
    this.sts = new Float64Array(L.scap);
    this.sheld = new Uint8Array(L.scap);
    this.slast = new Uint8Array(L.scap);
    this.count = 0;
    this.scount = 0;
    this.chainId = 0;
    this.chainFrames = 0;
    this.active = false;
    this.closingFrame = -1;
    this.lastSnap = -1;
    this.lastSnapCid = -1;
    /** @type {{ cid: number, start: number, end: number }[]} */
    this.chains = [];
    /** @type {Span | null} */
    this.open = null;
    /** @type {Span[]} */
    this.spans = [];
    this.free = batches.slice();
    this.spanSeq = hooks.spanBase;
    this.stats = this.freshStats();
  }

  freshStats() {
    return {
      trims: 0,
      gapMaxMs: 0,
      spillBytes: 0,
      writeMs: [],
      spans: 0,
    };
  }

  takeStats() {
    const s = this.stats;
    this.stats = this.freshStats();
    return s;
  }

  startChain() {
    this.chainId++;
    this.chainFrames = 0;
    this.active = true;
    this.closingFrame = -1;
    this.chains.push({ cid: this.chainId, start: this.hooks.now(), end: 0 });
    if (this.chains.length > 8) this.chains.shift();
  }

  /**
   * @param {number} lastFrame
   */
  endChain(lastFrame) {
    this.active = false;
    this.chains[this.chains.length - 1].end = this.hooks.now();
    if (lastFrame < 0) {
      for (const sp of this.spans) if (sp.cid === this.chainId) sp.chainEnded = true;
      if (this.open?.cid === this.chainId) this.open = null;
      return;
    }
    this.closingFrame = lastFrame;
    if (this.lastSnap === lastFrame && this.lastSnapCid === this.chainId) this.closeChainSpans();
  }

  /**
   * @returns {number}
   */
  postRollEnd() {
    let end = 0;
    for (const sp of this.spans) {
      if (sp.cid !== this.chainId) continue;
      for (const k of sp.kills) if (k.state === 'pending' && k.end > end) end = k.end;
    }
    return end;
  }

  closeChainSpans() {
    const key = snapKey(this.closingFrame);
    const p = (this.scount - 1) % this.scap;
    if (this.scount > 0 && this.scid[p] === this.chainId && this.sframe[p] === this.closingFrame)
      this.slast[p] = 1;
    for (const sp of this.spans) {
      if (sp.cid !== this.chainId || sp.chainEnded) continue;
      sp.chainEnded = true;
      if (sp.endKey === null || sp.endKey > key) sp.endKey = key;
    }
    this.closingFrame = -1;
    if (this.open?.cid === this.chainId) this.open = null;
  }

  /**
   * @param {number} key
   * @returns {boolean}
   */
  heldBy(key) {
    const sp = this.open;
    return (
      !!sp &&
      sp.cid === this.chainId &&
      key >= sp.entryKey &&
      (sp.endKey === null || key <= sp.endKey)
    );
  }

  /**
   * @returns {number}
   */
  frameSlot() {
    const pos = this.count % this.cap;
    if (this.held[pos]) this.rescue(false, pos);
    return pos;
  }

  /**
   * @param {number} pos
   * @param {number} n
   * @param {number} ts
   * @param {number} flags
   * @returns {boolean}
   */
  commitFrame(pos, n, ts, flags) {
    if (flags & 2 && !(flags & 4) && (n + 1) % this.L.hz !== 0) {
      this.cid[pos] = -1;
      return false;
    }
    this.cid[pos] = this.chainId;
    this.frame[pos] = n;
    this.ts[pos] = ts;
    this.flags[pos] = flags;
    this.held[pos] = this.heldBy(frameKey(n)) ? 1 : 0;
    this.count++;
    this.chainFrames++;
    return true;
  }

  /**
   * @returns {number}
   */
  snapSlot() {
    const pos = this.scount % this.scap;
    if (this.sheld[pos]) this.rescue(true, pos);
    return pos;
  }

  /**
   * @param {number} pos
   * @param {number} s
   * @param {number} ts
   */
  commitSnap(pos, s, ts) {
    if (s === this.lastSnap && this.lastSnapCid === this.chainId) {
      this.scid[pos] = -1;
      if (this.closingFrame === s) this.closeChainSpans();
      return;
    }
    this.scid[pos] = this.chainId;
    this.sframe[pos] = s;
    this.sts[pos] = ts;
    this.slast[pos] = 0;
    this.sheld[pos] = this.heldBy(snapKey(s)) ? 1 : 0;
    this.scount++;
    this.lastSnap = s;
    this.lastSnapCid = this.chainId;
    const sp = this.open;
    if (sp && sp.cid === this.chainId && sp.endKey === null && ts >= sp.endTs)
      sp.endKey = snapKey(s);
    if (this.closingFrame === s) this.closeChainSpans();
  }

  /**
   * @param {number} shot
   * @returns {number}
   */
  chainAt(shot) {
    if (this.count >= this.cap && this.ts[this.count % this.cap] > shot) return -1;
    for (let i = this.chains.length - 1; i >= 0; i--) {
      const c = this.chains[i];
      if (c.start > shot) continue;
      const collecting = c.cid === this.chainId && (this.active || this.closingFrame >= 0);
      if (!collecting && c.end < shot - SHOT_SLACK_MS) return -1;
      return c.cid;
    }
    return -1;
  }

  /**
   * @param {number} cid
   * @param {number} start
   * @returns {{ key: number, ts: number } | null}
   */
  findEntry(cid, start) {
    let best = -1;
    let oldest = -1;
    for (let k = this.scount - 1; k >= Math.max(0, this.scount - this.scap); k--) {
      const p = k % this.scap;
      if (this.scid[p] !== cid) continue;
      oldest = k;
      if (this.sts[p] < start) {
        best = k;
        break;
      }
    }
    if (best >= 0) {
      const p = best % this.scap;
      return { key: snapKey(this.sframe[p]), ts: this.sts[p] };
    }
    for (let k = Math.max(0, this.count - this.cap); k < this.count; k++) {
      const p = k % this.cap;
      if (this.cid[p] === cid && this.frame[p] === 0) return { key: 0, ts: this.ts[p] };
    }
    if (oldest >= 0) {
      const p = oldest % this.scap;
      return { key: snapKey(this.sframe[p]), ts: this.sts[p] };
    }
    if (this.active && cid === this.chainId && this.chainFrames === 0)
      return { key: 0, ts: this.hooks.now() };
    return null;
  }

  /**
   * @param {number} cid
   * @param {number} endTs
   * @returns {number | null}
   */
  findEnd(cid, endTs) {
    let last = null;
    for (let k = Math.max(0, this.scount - this.scap); k < this.scount; k++) {
      const p = k % this.scap;
      if (this.scid[p] !== cid) continue;
      if (this.sts[p] >= endTs) return snapKey(this.sframe[p]);
      last = snapKey(this.sframe[p]);
    }
    const collecting = cid === this.chainId && (this.active || this.closingFrame >= 0);
    return collecting ? null : last;
  }

  /**
   * @param {number} cid
   * @param {number} key
   * @returns {{ fk: number, ks: number }}
   */
  firstSeq(cid, key) {
    let fk = this.count;
    for (let k = Math.max(0, this.count - this.cap); k < this.count; k++) {
      const p = k % this.cap;
      if (this.cid[p] === cid && frameKey(this.frame[p]) >= key) {
        fk = k;
        break;
      }
    }
    let ks = this.scount;
    for (let k = Math.max(0, this.scount - this.scap); k < this.scount; k++) {
      const p = k % this.scap;
      if (this.scid[p] === cid && snapKey(this.sframe[p]) >= key) {
        ks = k;
        break;
      }
    }
    return { fk, ks };
  }

  /**
   * @param {Span} sp
   */
  holdRange(sp) {
    const inside = (key) => key >= sp.entryKey && (sp.endKey === null || key <= sp.endKey);
    for (let k = Math.max(sp.fk, this.count - this.cap); k < this.count; k++) {
      const p = k % this.cap;
      if (this.cid[p] === sp.cid && inside(frameKey(this.frame[p]))) this.held[p] = 1;
    }
    for (let k = Math.max(sp.ks, this.scount - this.scap); k < this.scount; k++) {
      const p = k % this.scap;
      if (this.scid[p] === sp.cid && inside(snapKey(this.sframe[p]))) this.sheld[p] = 1;
    }
  }

  /**
   * @param {Span} sp
   */
  release(sp) {
    const others = this.spans.filter((x) => x.cid === sp.cid);
    const kept = (key) =>
      others.some((x) => key >= x.entryKey && (x.endKey === null || key <= x.endKey));
    for (let k = Math.max(sp.fk, this.count - this.cap); k < this.count; k++) {
      const p = k % this.cap;
      if (this.cid[p] === sp.cid && !kept(frameKey(this.frame[p]))) this.held[p] = 0;
    }
    for (let k = Math.max(sp.ks, this.scount - this.scap); k < this.scount; k++) {
      const p = k % this.scap;
      if (this.scid[p] === sp.cid && !kept(snapKey(this.sframe[p]))) this.sheld[p] = 0;
    }
  }

  /**
   * @param {Kill} k
   * @returns {string | null}
   */
  pin(k) {
    k.start = k.shot - this.L.preMs;
    k.end = k.shot + this.L.postMs;
    if (this.backlogBytes() >= this.L.capBytes) return 'backlog';
    const cid = this.chainAt(k.shot);
    if (cid < 0) return 'notRecording';
    let sp = null;
    for (let i = this.spans.length - 1; i >= 0 && !sp; i--)
      if (this.spans[i].cid === cid && !this.spans[i].final) sp = this.spans[i];
    if (sp) {
      if (k.start < sp.entryTs) {
        const entry = sp.lastKey < 0 ? this.findEntry(cid, k.start) : null;
        if (entry && entry.ts < sp.entryTs) {
          const seq = this.firstSeq(cid, entry.key);
          sp.entryKey = entry.key;
          sp.entryTs = entry.ts;
          sp.fk = seq.fk;
          sp.ks = seq.ks;
        }
      }
      if (k.end > sp.endTs) {
        sp.endTs = k.end;
        sp.endKey = this.findEnd(cid, k.end);
      }
      this.holdRange(sp);
    } else {
      const entry = this.findEntry(cid, k.start);
      if (!entry) return 'notRecording';
      sp = this.newSpan(cid, entry, k);
    }
    sp.kills.push(k);
    k.file = sp.file;
    k.state = 'pending';
    this.hooks.journal([
      {
        k: 'pin',
        g: k.g,
        s: k.s,
        shot: k.shot,
        start: k.start,
        end: k.end,
        round: k.round,
        exp: k.exp,
        tier: k.tier,
        sh: k.sh,
        file: sp.file,
      },
    ]);
    return null;
  }

  /**
   * @param {number} cid
   * @param {{ key: number, ts: number }} entry
   * @param {Kill} k
   * @returns {Span}
   */
  newSpan(cid, entry, k) {
    const id = ++this.spanSeq;
    const seq = this.firstSeq(cid, entry.key);
    const collecting = cid === this.chainId && (this.active || this.closingFrame >= 0);
    /** @type {Span} */
    const sp = {
      id,
      file: `s-${k.g}-${id}.bin`,
      g: k.g,
      fmt: this.L.fmt,
      cid,
      entryKey: entry.key,
      entryTs: entry.ts,
      endTs: k.end,
      endKey: null,
      chainEnded: !collecting,
      kills: [],
      fk: seq.fk,
      ks: seq.ks,
      lastKey: -1,
      at: 0,
      batch: null,
      seg: null,
      segs: [],
      final: false,
      sealed: false,
      ioError: null,
      bad: [],
      pendingWrites: 0,
      bytes: 0,
    };
    sp.endKey = this.findEnd(cid, k.end);
    this.spans.push(sp);
    this.stats.spans++;
    if (collecting) this.open = sp;
    this.holdRange(sp);
    return sp;
  }

  /**
   * @param {Span} sp
   * @returns {{ snap: boolean, pos: number, key: number } | null}
   */
  nextRecord(sp) {
    let fkey = Number.POSITIVE_INFINITY;
    while (sp.fk < this.count) {
      if (sp.fk < this.count - this.cap) {
        sp.fk++;
        continue;
      }
      const p = sp.fk % this.cap;
      if (this.cid[p] !== sp.cid || frameKey(this.frame[p]) < sp.entryKey) {
        sp.fk++;
        continue;
      }
      fkey = frameKey(this.frame[p]);
      break;
    }
    let skey = Number.POSITIVE_INFINITY;
    while (sp.ks < this.scount) {
      if (sp.ks < this.scount - this.scap) {
        sp.ks++;
        continue;
      }
      const p = sp.ks % this.scap;
      if (this.scid[p] !== sp.cid || snapKey(this.sframe[p]) < sp.entryKey) {
        sp.ks++;
        continue;
      }
      skey = snapKey(this.sframe[p]);
      break;
    }
    const key = Math.min(fkey, skey);
    if (key === Number.POSITIVE_INFINITY || (sp.endKey !== null && key > sp.endKey)) return null;
    if (key === skey) return { snap: true, pos: sp.ks % this.scap, key };
    return { snap: false, pos: sp.fk % this.cap, key };
  }

  /**
   * @param {Span} sp
   * @param {{ snap: boolean, pos: number, key: number }} rec
   * @returns {boolean}
   */
  copyRecord(sp, rec) {
    const L = this.L;
    const bytes = rec.snap ? L.snap : L.slot;
    if (sp.batch && sp.batch.len + bytes > L.batchBytes) this.postBatch(sp);
    if (!sp.batch) {
      const buf = this.free.pop();
      if (!buf) return false;
      sp.batch = { buf, u8: new Uint8Array(buf), len: 0, at: sp.at };
    }
    const at = sp.at;
    sp.batch.u8.set(rec.snap ? this.su8[rec.pos] : this.u8[rec.pos], sp.batch.len);
    sp.batch.len += bytes;
    sp.at += bytes;
    sp.bytes += bytes;
    this.stats.spillBytes += bytes;
    sp.lastKey = rec.key;
    if (rec.snap) {
      this.sheld[rec.pos] = 0;
      sp.ks++;
      if (sp.seg?.ts.length) this.closeSeg(sp, at, this.sts[rec.pos], this.slast[rec.pos]);
      sp.seg = { at, open: at, f0: -1, drop: 0, gaps: [], ts: [], flags: [] };
    } else {
      this.held[rec.pos] = 0;
      sp.fk++;
      if (!sp.seg) sp.seg = { at, open: -1, f0: -1, drop: 0, gaps: [], ts: [], flags: [] };
      const seg = sp.seg;
      const d = this.frame[rec.pos] - seg.f0 - seg.ts.length - seg.drop;
      if (d !== 0) {
        if (seg.f0 < 0) {
          seg.f0 = this.frame[rec.pos];
        } else {
          seg.gaps.push(seg.ts.length, d);
          seg.drop += d;
        }
      }
      seg.ts.push(this.ts[rec.pos]);
      seg.flags.push(this.flags[rec.pos]);
    }
    return true;
  }

  /**
   * @param {Span} sp
   * @param {number} closeAt
   * @param {number} closeTs
   * @param {number} last
   */
  closeSeg(sp, closeAt, closeTs, last) {
    const seg = sp.seg;
    const n = seg.ts.length;
    const dur = new Array(n);
    for (let i = 0; i < n - 1; i++) dur[i] = Math.round((seg.ts[i + 1] - seg.ts[i]) * 1000);
    dur[n - 1] = Math.round(1e6 / this.L.hz);
    const read = Math.round(((n - 1 + seg.drop) * 1000) / (seg.ts[n - 1] - seg.ts[0])) || this.L.hz;
    const fps = this.follow ? Math.min(this.L.hz, read) : read;
    /** @type {SegRecord} */
    const rec = {
      k: 'seg',
      g: sp.g,
      file: sp.file,
      fmt: sp.fmt,
      at: seg.at,
      n,
      f0: seg.f0,
      fps,
      ts0: Math.round(seg.ts[0] * 1000) / 1000,
      ts1: Math.round(closeTs * 1000) / 1000,
      dur,
      gaps: seg.gaps,
      flags: seg.flags,
      snapAt: [seg.open, closeAt],
      last,
    };
    sp.segs.push(rec);
    if (this.follow) sp.batch.rec = rec;
    this.postBatch(sp);
    this.hooks.journal([rec]);
  }

  /**
   * @param {Span} sp
   */
  postBatch(sp) {
    const bt = sp.batch;
    sp.batch = null;
    sp.pendingWrites++;
    this.hooks.save(sp.file, bt.buf, bt.at, bt.len).then((out) => {
      this.free.push(out.buf);
      sp.pendingWrites--;
      if (this.stats.writeMs.length < 8192) this.stats.writeMs.push(out.ms);
      if (out.error) {
        if (this.follow) sp.bad.push([bt.at, bt.at + bt.len]);
        sp.ioError = out.error;
      }
      if (bt.rec && !sp.ioError) this.hooks.written(sp, bt.rec);
      if (sp.final && sp.pendingWrites === 0) this.seal(sp);
    });
  }

  /**
   * @param {number} budget
   * @returns {number}
   */
  spill(budget) {
    const now = this.hooks.now();
    for (let i = 0; i < this.spans.length; i++) {
      const sp = this.spans[i];
      for (;;) {
        const rec = this.nextRecord(sp);
        if (!rec) break;
        const cost = rec.snap ? this.L.snap / this.L.slot : 1;
        if (budget < cost) return budget;
        if (!this.copyRecord(sp, rec)) return budget;
        budget -= cost;
      }
      if (this.complete(sp, now)) {
        this.finalize(sp);
        i--;
      }
    }
    return budget;
  }

  /**
   * @param {Span} sp
   * @param {number} now
   * @returns {boolean}
   */
  complete(sp, now) {
    if (!sp.kills.some((k) => k.state === 'pending')) return true;
    if (!sp.chainEnded && now < sp.endTs + this.L.pinAgeMaxMs) return false;
    if (sp.endKey !== null && sp.lastKey >= sp.endKey) return true;
    return sp.chainEnded && this.nextRecord(sp) === null;
  }

  /**
   * @param {Span} sp
   */
  finalize(sp) {
    sp.final = true;
    const i = this.spans.indexOf(sp);
    if (i >= 0) this.spans.splice(i, 1);
    if (this.open === sp) this.open = null;
    this.release(sp);
    if (sp.batch) this.postBatch(sp);
    if (sp.pendingWrites === 0) this.seal(sp);
  }

  /**
   * @param {Span} sp
   * @param {Kill} k
   * @returns {boolean}
   */
  spoilt(sp, k) {
    return sp.segs.some(
      (seg) =>
        seg.ts1 >= k.start &&
        seg.ts0 <= k.end &&
        sp.bad.some(([a, b]) => a < seg.snapAt[1] + this.L.snap && b > seg.at),
    );
  }

  /**
   * @param {Span} sp
   */
  seal(sp) {
    if (sp.sealed) return;
    sp.sealed = true;
    for (const k of sp.kills) {
      if (k.state !== 'pending') continue;
      if (sp.ioError && (!this.follow || this.spoilt(sp, k)))
        this.hooks.end(k, 'lost', /Quota/.test(sp.ioError) ? 'quota' : 'io');
      else if (!covers(sp.segs, k)) this.hooks.end(k, 'lost', 'spill');
    }
    this.hooks.sealed(sp);
  }

  /**
   * @param {boolean} snap
   * @param {number} pos
   */
  rescue(snap, pos) {
    const held = () => (snap ? this.sheld[pos] : this.held[pos]) === 1;
    const c = snap ? this.scid[pos] : this.cid[pos];
    const key = snap ? snapKey(this.sframe[pos]) : frameKey(this.frame[pos]);
    const sp = this.spans.find(
      (x) => x.cid === c && key >= x.entryKey && (x.endKey === null || key <= x.endKey),
    );
    while (sp && held()) {
      const rec = this.nextRecord(sp);
      if (!rec) break;
      if (!this.copyRecord(sp, rec)) this.stall(sp, rec);
    }
    if (snap) this.sheld[pos] = 0;
    else this.held[pos] = 0;
  }

  /**
   * @param {Span} sp
   * @param {{ snap: boolean, pos: number, key: number }} rec
   */
  stall(sp, rec) {
    const fromTs = rec.snap ? this.sts[rec.pos] : this.ts[rec.pos];
    let next = -1;
    for (let k = Math.max(sp.ks, this.scount - this.scap); k < this.scount; k++) {
      const p = k % this.scap;
      if (
        this.scid[p] === sp.cid &&
        snapKey(this.sframe[p]) > rec.key &&
        (sp.endKey === null || snapKey(this.sframe[p]) <= sp.endKey)
      ) {
        next = k;
        break;
      }
    }
    const closed = this.follow
      ? (sp.segs.at(-1)?.ts1 ?? Number.NEGATIVE_INFINITY)
      : Number.NEGATIVE_INFINITY;
    if (next < 0) {
      for (const k of sp.kills)
        if (k.state === 'pending' && k.end > closed) this.hooks.end(k, 'lost', 'spillStall');
      this.finalize(sp);
      return;
    }
    const p = next % this.scap;
    const key = snapKey(this.sframe[p]);
    const toTs = this.sts[p];
    while (sp.fk < this.count) {
      const q = sp.fk % this.cap;
      if (this.cid[q] === sp.cid && frameKey(this.frame[q]) > key) break;
      if (this.cid[q] === sp.cid) this.held[q] = 0;
      sp.fk++;
    }
    for (let k = sp.ks; k < next; k++)
      if (k >= this.scount - this.scap) this.sheld[k % this.scap] = 0;
    sp.ks = next;
    sp.seg = null;
    this.stats.gapMaxMs = Math.max(this.stats.gapMaxMs, toTs - fromTs);
    let trims = 0;
    for (const k of sp.kills) {
      if (k.state !== 'pending' || k.end <= closed) continue;
      if (toTs > k.shot - MIN_PRE_MS) {
        this.hooks.end(k, 'lost', 'spillStall');
      } else if (toTs > k.start) {
        k.start = toTs;
        this.stats.trims++;
        trims++;
      }
    }
    if (!sp.kills.some((k) => k.state === 'pending')) this.finalize(sp);
    else if (trims && this.follow) this.hooks.trimmed(sp);
  }

  /**
   * @param {number} g
   * @param {number[]} seqs
   */
  void(g, seqs) {
    for (const sp of this.spans.slice()) {
      let hit = false;
      for (const k of sp.kills) {
        if (k.g !== g || k.state !== 'pending' || !seqs.includes(k.s)) continue;
        this.hooks.end(k, 'void', null);
        hit = true;
      }
      if (hit && !sp.kills.some((k) => k.state === 'pending')) this.finalize(sp);
    }
  }

  /**
   * @param {string} why
   */
  abandon(why) {
    for (const sp of this.spans.slice()) {
      for (const k of sp.kills) if (k.state === 'pending') this.hooks.end(k, 'lost', why);
      this.finalize(sp);
    }
  }

  /**
   * @returns {number}
   */
  backlogBytes() {
    return this.hooks.diskBytes() + this.heldBytes(this.hooks.now());
  }

  /**
   * @param {number} now
   * @returns {number}
   */
  heldBytes(now) {
    let b = 0;
    for (const sp of this.spans) {
      b +=
        sp.bytes +
        Math.max(0, this.count - sp.fk) * this.L.slot +
        Math.max(0, this.scount - sp.ks) * this.L.snap;
      b += (Math.max(0, sp.endTs - now) / 1000) * this.L.rate;
    }
    return b;
  }
}
