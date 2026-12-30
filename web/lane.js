/**
 * @typedef {{ kind: string, share: number, kbps: number, targetMs: number, burstMs: number, probe: "episode" | "cold" | false, confirmed: boolean, msgBytes: number, mbps: number }} LaneMode
 * @typedef {{ g: number, s: number, key: string, token: string, buf: Uint8Array }} LaneObject
 * @typedef {{ ok: boolean, e?: string, down?: boolean }} LaneSent
 * @typedef {{ now: () => number, open: (url: string) => WebSocket, later: (fn: () => void, ms: number) => number, emit: (d: object) => void }} LaneHooks
 * @typedef {{ keep: number, maxAgeSec: number, replaceBelow: number }} SampleRule
 * @typedef {[number, number, "cap" | "lb"]} UplinkSample
 * @typedef {{ k: "cap" | "lb", v: number }} ObjectSample
 */

const MBIT = 125000;

/**
 * @param {number[]} values
 * @returns {number}
 */
const upperMedian = (values) => Float64Array.from(values).sort()[values.length >> 1];

/**
 * @param {UplinkSample[]} samples
 * @param {number} nowSec
 * @param {SampleRule} rule
 * @returns {UplinkSample[]}
 */
export function keepSamples(samples, nowSec, rule) {
  let fresh = samples.filter((x, i) => i === samples.length - 1 || nowSec - x[1] <= rule.maxAgeSec);
  const x = fresh.at(-1);
  const j = fresh.findLastIndex((y, i) => i < fresh.length - 1 && y[2] === 'cap');
  if (x?.[2] === 'cap' && j >= 0) {
    const low = rule.replaceBelow * uplinkMbps(fresh.slice(0, j), 0);
    if (x[0] < low && fresh[j][0] < low) fresh = [x];
  }
  const last = fresh.findLastIndex((x) => x[2] === 'cap');
  return [
    ...fresh
      .slice(0, last + 1)
      .filter((x) => x[2] === 'cap')
      .slice(-rule.keep),
    ...fresh.slice(last + 1).slice(-rule.keep),
  ];
}

/**
 * @param {UplinkSample[]} samples
 * @param {number} fallback
 * @returns {number}
 */
export function uplinkMbps(samples, fallback) {
  const caps = samples.filter((x) => x[2] === 'cap').map((x) => x[0]);
  let u = caps.length ? upperMedian(caps) : fallback;
  const last = samples.findLastIndex((x) => x[2] === 'cap');
  for (const x of samples.slice(last + 1)) if (x[2] === 'lb') u = Math.max(u, x[0]);
  return u;
}

export class Lane {
  /**
   * @param {object} cfg
   * @param {LaneHooks} hooks
   */
  constructor(cfg, hooks) {
    this.cfg = cfg;
    this.hooks = hooks;
    this.ws = null;
    this.old = null;
    this.openedAt = 0;
    this.heard = 0;
    this.used = 0;
    this.mode = null;
    this.rate = 0;
    this.cap = 0;
    this.floor = 0;
    this.tokens = 0;
    this.tickMs = cfg.tickMs;
    this.lastAt = 0;
    this.timer = 0;
    this.cur = null;
    this.acks = new Map();
    this.echoN = 0;
    this.echoAt = new Map();
    this.echoNext = 0;
    this.rtts = [];
    this.last3 = [];
    this.dqs = [];
    this.jumpAt = 0;
    this.cutAt = 0;
    this.lowSince = -1;
    this.riseAt = 0;
    this.recoverAt = 0;
    this.total = 0;
    this.est = 0;
    this.live = 0;
    this.liveAt = Number.NEGATIVE_INFINITY;
    this.liveFrom = 0;
    this.budget = 0;
    this.msg = 0;
    this.hist = [];
    this.sats = [];
    this.satT = Number.NEGATIVE_INFINITY;
    this.satV = 0;
    this.objSat = [];
    this.objLb = [];
    this.probing = false;
    this.probeNext = 0;
    this.lastUnsat = -1;
  }

  /**
   * @param {number} est
   */
  setLive(est) {
    const m = this.mode;
    const c = this.cfg;
    this.live = est;
    this.cap = m.share * est;
    this.floor = Math.min(c.floorMbps * MBIT, this.cap);
    if (!m.share) {
      this.budget = 0;
      this.msg = m.msgBytes;
      return;
    }
    this.budget = (est * m.burstMs) / 1000;
    const b = Math.max(c.msgMin, this.budget / c.msgPerBudget);
    this.msg = Math.min(c.msgMax, 2 ** Math.floor(Math.log2(b)));
  }

  /**
   * @returns {number}
   */
  capEff() {
    if (!this.mode.share) return this.rate;
    return Math.min(this.cap, (this.budget * 1000) / this.tickMs);
  }

  /**
   * @param {LaneMode} m
   */
  setMode(m) {
    const t = this.hooks.now();
    this.mode = m;
    this.est = m.mbps * MBIT;
    this.probing = m.probe === 'episode' || (m.probe === 'cold' && !m.confirmed);
    this.setLive(
      !this.probing && this.live < this.est && t - this.satT < this.cfg.keepLiveMs
        ? this.live
        : this.est,
    );
    this.rate = m.share ? this.cap : m.kbps * 125;
    this.jumpAt = t;
    this.cutAt = t;
    this.lowSince = -1;
    this.last3 = [];
    this.dqs = [];
    this.hist = [];
    this.probeNext = t + this.cfg.probeEveryMs;
    this.lastUnsat = -1;
  }

  /**
   * @param {LaneObject} obj
   * @returns {Promise<LaneSent>}
   */
  send(obj) {
    return new Promise((resolve) => {
      this.cur = {
        ...obj,
        len: obj.buf.length,
        off: 0,
        headed: false,
        go: false,
        goAt: 0,
        resolve,
      };
      if (this.ws?.readyState === 1) this.header();
      else if (this.ws?.readyState !== 0) this.dial();
    });
  }

  dial() {
    const ws = this.hooks.open(this.cfg.url);
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      if (ws === this.ws) this.header();
    };
    ws.onmessage = (e) => {
      if (ws === this.ws) this.heard = this.hooks.now();
      this.onMessage(e.data);
    };
    ws.onclose = () => this.closed(ws);
    this.ws = ws;
    this.openedAt = this.hooks.now();
    this.used = 0;
    this.hooks.later(() => {
      if (ws === this.ws && ws.readyState === 0) this.abandon();
    }, this.cfg.stallMs);
  }

  header() {
    const cur = this.cur;
    if (!cur || cur.headed) return;
    const t = this.hooks.now();
    if (this.used + cur.len > this.cfg.socketMaxBytes || t - this.openedAt > this.cfg.socketMaxMs) {
      this.retire();
      this.dial();
      return;
    }
    cur.headed = true;
    this.used += cur.len;
    const ws = this.ws;
    ws.send(JSON.stringify({ v: 1, token: cur.token, key: cur.key, len: cur.len }));
    this.echoNext = t;
    this.heard = t;
    this.lastAt = 0;
    this.hist = [];
    this.objSat = [];
    this.objLb = [];
    this.hooks.later(() => {
      if (this.cur === cur && !cur.go && this.ws === ws) this.abandon();
    }, this.cfg.stallMs);
    if (!this.timer) this.tick();
  }

  retire() {
    const ws = this.ws;
    this.ws = null;
    this.old?.close(1000);
    if ([...this.acks.values()].some((a) => a.ws === ws)) this.old = ws;
    else ws.close(1000);
  }

  tick() {
    this.timer = 0;
    const cur = this.cur;
    const ws = this.ws;
    if (!cur?.headed || ws?.readyState !== 1) return;
    const t = this.hooks.now();
    if (t - this.heard > this.cfg.stallMs) {
      this.abandon();
      return;
    }
    const gap = this.lastAt ? t - this.lastAt : 0;
    this.lastAt = t;
    if (gap > 0) this.tickMs += 0.1 * (Math.min(gap, 2 * this.tickMs) - this.tickMs);
    if (this.mode.share) this.rate = Math.min(this.rate, this.capEff());
    let out = 0;
    if (cur.go) {
      const msg = this.msg;
      let depth = (1.5 * this.rate * this.tickMs) / 1000;
      if (this.budget) depth = Math.min(depth, this.budget);
      this.tokens = Math.min(Math.max(2 * msg, depth), this.tokens + (this.rate * gap) / 1000);
      if (ws.bufferedAmount < this.cfg.bufferedMax)
        while (cur.off < cur.len) {
          const n = Math.min(msg, cur.len - cur.off);
          if (this.tokens < n) break;
          ws.send(cur.buf.subarray(cur.off, cur.off + n));
          this.tokens -= n;
          cur.off += n;
          out += n;
        }
    }
    this.total += out;
    if (t >= this.echoNext) {
      this.echoAt.set(++this.echoN, { t, off: this.total, out });
      ws.send(JSON.stringify({ t: 'p', n: this.echoN }));
      this.echoNext = t + this.cfg.echoMs;
    }
    if (cur.go && cur.off === cur.len) {
      this.cur = null;
      const a = {
        g: cur.g,
        s: cur.s,
        len: cur.len,
        goAt: cur.goAt,
        sample: this.objectSample(),
        ws,
      };
      this.acks.set(cur.key, a);
      this.hooks.later(() => {
        if (this.acks.get(cur.key) === a) this.abandon(ws);
      }, this.cfg.stallMs);
      cur.resolve({ ok: true });
      return;
    }
    this.timer = this.hooks.later(() => this.tick(), this.cfg.tickMs);
  }

  /**
   * @param {string} data
   */
  onMessage(data) {
    const m = JSON.parse(data);
    const t = this.hooks.now();
    const cur = this.cur;
    if (m.t === 'p') this.echo(m.n, t);
    else if (m.t === 'go' && cur?.key === m.key) {
      cur.go = true;
      cur.goAt = t;
      this.tokens = 0;
    } else if (m.t === 'ok') this.acked(m.key, t);
    else if (m.e === 'put') this.lost(m.key);
    else if (m.e === 'rotate' && cur) {
      cur.headed = false;
      this.ws = null;
      this.dial();
    } else if (cur) {
      this.cur = null;
      if (m.e === 'token') this.retire();
      cur.resolve({ ok: false, e: m.e });
    }
  }

  /**
   * @param {number} n
   * @param {number} t
   */
  echo(n, t) {
    const e = this.echoAt.get(n);
    if (e === undefined) return;
    this.echoAt.delete(n);
    const c = this.cfg;
    const at = e.t;
    const rtt = t - at;
    const corr = rtt - (e.out * 1000) / Math.max(this.live, this.est);
    this.rtts.push([t, rtt]);
    while (this.rtts[0][0] < t - c.baseMs) this.rtts.shift();
    if (at < this.jumpAt) return;
    const m = this.mode;
    const base = Math.min(...this.rtts.map((r) => r[1]));
    this.dqs = [...this.dqs.slice(-2), corr - base];
    const dq = Math.min(...this.dqs);
    const cur = this.cur;
    let prev = null;
    if (!m.share || !cur?.go || at < cur.goAt) this.hist = [];
    else {
      const h = this.hist;
      h.push([at, t, e.off, dq, e.out]);
      for (let i = h.length - 2; i >= 0 && !prev; i--)
        if (at - h[i][0] >= c.satWinMs && e.off - h[i][2] >= 8 * this.msg) prev = h[i];
      while (h.length > 2 && at - h[1][0] >= c.histMs) h.shift();
    }
    if (!m.share) return;
    if (prev && t > prev[1]) this.delivered(prev, at, t, e.off, dq, e.out);
    this.last3 = [...this.last3.slice(-2), corr];
    if (at < this.cutAt || this.last3.length < 3) return;
    const d = upperMedian(this.last3) - base;
    const tg = m.targetMs;
    const ce = this.capEff();
    if (d > tg) {
      let r = this.rate * (d > 2 * tg ? c.cutHard : c.cut);
      if (t - this.satT < 1000)
        r = Math.min(r, this.satV * Math.max(0.25, Math.min(0.9, 1 - (d - tg / 2) / c.drainMs)));
      this.rate = Math.max(this.floor, r);
      this.cutAt = t;
      this.lowSince = -1;
      this.probing = false;
    } else if (d < tg / 2) {
      if (this.lowSince < 0) this.lowSince = t;
      else if (t - this.lowSince >= c.riseAfterMs) {
        const dt = this.riseAt > 0 ? Math.min(t - this.riseAt, 250) : 100;
        this.rate = Math.min(ce, this.rate + (c.riseCap * ce * dt) / 250);
        this.riseAt = t;
        if (
          !this.probing &&
          this.live < this.est &&
          this.rate >= 0.9 * ce &&
          t - Math.max(this.lowSince, this.recoverAt, this.satT) >= c.recoverAfterMs
        ) {
          this.setLive(Math.min(this.est, this.live * c.recoverStep));
          this.recoverAt = t;
        }
      }
    } else this.lowSince = -1;
  }

  /**
   * @param {[number, number, number, number, number]} prev
   * @param {number} at
   * @param {number} t
   * @param {number} off
   * @param {number} dq
   * @param {number} out
   */
  delivered(prev, at, t, off, dq, out) {
    const c = this.cfg;
    if (t - prev[1] < c.liveFloor * (at - prev[0])) return;
    const deliv = ((off - prev[2]) * 1000) / (t - prev[1]);
    const one = (this.msg * 1000) / this.live;
    const slack = (Math.abs(out - prev[4]) * 1000) / this.live;
    const grow = dq - prev[3];
    const sq = Math.max(c.satQueueMs, this.mode.targetMs / 2, 2 * one + 1);
    if (
      grow < one + 1 + slack + (c.satOffer - 1) * (at - prev[0]) &&
      !(dq >= sq && prev[3] >= sq && grow >= -one)
    ) {
      this.objLb.push(deliv);
      if (this.rate < 0.9 * this.capEff()) {
        this.lastUnsat = -1;
        return;
      }
      if (this.lastUnsat < 0) this.lastUnsat = t;
      if (this.probing && t >= this.probeNext && t - this.lastUnsat >= c.probeEveryMs) {
        this.setLive(this.live * c.probeStep);
        this.rate = this.capEff();
        this.probeNext = t + c.probeEveryMs;
        this.lastUnsat = t;
      }
      return;
    }
    if (this.mode.probe && t - prev[1] <= (at - prev[0]) / c.liveFloor) this.objSat.push(deliv);
    this.satT = t;
    this.satV = deliv;
    this.sats = [...this.sats.filter((x) => t - x[0] <= c.satKeepMs), [t, deliv]];
    let v = this.sats.length >= 3 ? upperMedian(this.sats.slice(-3).map((x) => x[1])) : deliv;
    if (t - this.liveAt > 1000) {
      this.liveAt = t;
      this.liveFrom = this.live;
    }
    if (!this.probing) v = Math.max(v, c.liveFloor * this.liveFrom);
    if (this.probing || v < 0.95 * this.live) this.setLive(v);
    this.rate = Math.min(this.rate, this.capEff(), deliv < this.rate ? 0.9 * deliv : this.rate);
    this.probing = false;
  }

  /**
   * @returns {ObjectSample | null}
   */
  objectSample() {
    const lb = Float64Array.from(this.objLb).sort();
    const lb90 = lb.length ? lb[Math.floor(0.9 * lb.length)] : 0;
    if (this.objSat.length)
      return {
        k: 'cap',
        v: (Math.max(upperMedian(this.objSat), lb90) * 8) / 1e6,
      };
    return lb.length ? { k: 'lb', v: (lb90 * 8) / 1e6 } : null;
  }

  /**
   * @param {string} key
   * @param {number} t
   */
  acked(key, t) {
    const a = this.acks.get(key);
    if (!a) return;
    this.acks.delete(key);
    this.hooks.emit({
      ev: 'lane',
      k: 'ok',
      gameId: a.g,
      seq: a.s,
      bytes: a.len,
      ms: t - a.goAt,
      sample: a.sample,
      tickMs: this.tickMs,
    });
    this.settle(a.ws);
  }

  /**
   * @param {string} key
   */
  lost(key) {
    const a = this.acks.get(key);
    if (!a) return;
    this.acks.delete(key);
    this.hooks.emit({ ev: 'lane', k: 'lost', gameId: a.g, seq: a.s });
    this.settle(a.ws);
  }

  /**
   * @param {WebSocket} ws
   */
  settle(ws) {
    if (ws !== this.old || [...this.acks.values()].some((a) => a.ws === ws)) return;
    this.old = null;
    ws.close(1000);
  }

  /**
   * @param {WebSocket} [ws]
   */
  abandon(ws = this.ws) {
    ws.close();
    this.closed(ws);
  }

  /**
   * @param {WebSocket} ws
   */
  closed(ws) {
    for (const [key, a] of this.acks) if (a.ws === ws) this.lost(key);
    if (ws === this.old) this.old = null;
    if (ws !== this.ws) return;
    this.ws = null;
    this.echoAt.clear();
    const cur = this.cur;
    if (!cur) return;
    this.cur = null;
    cur.resolve({ ok: false, down: true });
  }
}
