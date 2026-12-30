/**
 * @typedef {"standard" | "lite" | "low" | "hold"} Rung
 * @typedef {{ fp: string, t: Rung, cap: Record<string, [number, number]>, sus: Rung | null, ok: number, acc: [number, number, number], up: boolean, late: string }} TierRecord
 * @typedef {{ rung: Rung, probe: boolean }} TierSession
 * @typedef {{ threads: number, chrome: number, gpu: string, screen: { w: number, h: number }, deviceMemory?: number, width: number }} TierPc
 * @typedef {{ n: number, s: number, q: number }} PairSums
 * @typedef {{ on: boolean, n: number, ms: number, pin: number, slow: number, en: number[], es: number[], bad: boolean, cut?: boolean, work: number }} AbBlock
 * @typedef {{ drop: "bad" | "few" | "work" | "pin" | "warm" } | { d: number, s: number, e: (number | null)[], t: "on" | "off" | null }} PairResult
 * @typedef {{ pairs: PairSums, v: "s" | "h" | "f" | "u" | null, late: boolean | null, drainFpsFight: number | null, hz: number }} MatchResult
 */

/** @type {Rung[]} */
export const RUNGS = ['standard', 'lite', 'low', 'hold'];
const DAY_S = 86400;

/**
 * @param {Rung} a
 * @param {Rung} b
 * @returns {Rung}
 */
const lower = (a, b) => (RUNGS.indexOf(a) >= RUNGS.indexOf(b) ? a : b);

/**
 * @param {number} n
 * @param {number} s
 * @param {number} q
 * @returns {number}
 */
export const sd = (n, s, q) => Math.sqrt(Math.max(0, (q - (s * s) / n) / (n - 1)));

/**
 * @param {string} gpu
 * @returns {string}
 */
export const gpuKey = (gpu) =>
  /\(0x0*([0-9a-f]+)\)/i.exec(gpu)?.[1].toUpperCase() ??
  gpu
    .replace(/^ANGLE \(/, '')
    .replace(/\s*(Direct3D11|vs_5_0|ps_5_0|D3D11|\)).*$/, '')
    .trim();

/**
 * @param {number} v
 * @param {TierPc} pc
 * @param {string} key
 * @returns {string}
 */
export const fingerprint = (v, pc, key) =>
  `${v}|${pc.threads}|${pc.chrome}|${key}|${pc.screen.w}x${pc.screen.h}|${pc.width}`;

/**
 * @param {object} rules
 * @param {number} threads
 * @param {number} chrome
 * @returns {Rung}
 */
export function prior(rules, threads, chrome) {
  const n = rules.start.newer;
  const s = n && chrome >= n.chrome ? { ...rules.start, ...n } : rules.start;
  return threads < s.lite ? 'low' : threads < s.standard ? 'lite' : 'standard';
}

/**
 * @param {object} rules
 * @param {number | undefined} deviceMemory
 * @param {string} key
 * @returns {Rung}
 */
export const ceiling = (rules, deviceMemory, key) =>
  (deviceMemory ?? 8) < rules.lowMemoryGb ? 'low' : (rules.gpuCeil[key] ?? 'standard');

/**
 * @param {TierRecord | null} rec
 * @param {object} rules
 * @param {TierPc} pc
 * @param {number} now unix seconds
 * @returns {{ rec: TierRecord, rung: Rung, probe: boolean, why: "prior" | "state" | "probe", gpuKey: string, tier: "standard" | "lite" | "low" }}
 */
export function startSession(rec, rules, pc, now) {
  const key = gpuKey(pc.gpu);
  const fp = fingerprint(rules.v, pc, key);
  const ceil = ceiling(rules, pc.deviceMemory, key);
  const state = rec?.fp === fp;
  const r = state
    ? rec
    : {
        fp,
        t: lower(prior(rules, pc.threads, pc.chrome), ceil),
        cap: {},
        sus: null,
        ok: 0,
        acc: [0, 0, 0],
        up: false,
        late: '',
      };
  const at = lower(r.t, ceil);
  const up = RUNGS[RUNGS.indexOf(at) - 1];
  const c = up && r.cap[up];
  const probe = !!up && (r.up || at === 'hold') && (!c || now >= c[0]) && lower(up, ceil) === up;
  const rung = probe ? up : at;
  return {
    rec: r,
    rung,
    probe,
    why: probe ? 'probe' : state ? 'state' : 'prior',
    gpuKey: key,
    tier: rung === 'hold' ? 'low' : rung,
  };
}

/**
 * @param {TierRecord} rec
 * @param {Rung} t
 * @param {number} now
 * @param {object} rules
 * @returns {TierRecord}
 */
function cap(rec, t, now, rules) {
  const k = rec.cap[t]?.[1] ?? 0;
  return {
    ...rec,
    cap: {
      ...rec.cap,
      [t]: [now + rules.floorDays * DAY_S * 2 ** Math.min(k, 2), k + 1],
    },
    up: false,
  };
}

/**
 * @param {TierRecord} rec
 * @param {Rung} t
 * @param {number} now
 * @param {object} rules
 * @returns {TierRecord}
 */
const demote = (rec, t, now, rules) => ({
  ...cap(rec, t, now, rules),
  t: RUNGS[RUNGS.indexOf(t) + 1],
  sus: null,
  ok: 0,
  acc: [0, 0, 0],
  late: '',
});

/**
 * @param {TierRecord} rec
 * @param {TierSession} ses
 * @param {number} now
 * @param {object} rules
 * @returns {TierRecord}
 */
export function onStrike(rec, ses, now, rules) {
  if (ses.probe) return { ...cap(rec, ses.rung, now, rules), up: true };
  return ses.rung === 'standard' || ses.rung === 'lite'
    ? { ...demote(rec, ses.rung, now, rules), up: true }
    : rec;
}

/**
 * @param {AbBlock} a
 * @param {AbBlock} b
 * @param {boolean} warm the first complete pair of its run
 * @param {object} ab
 * @returns {PairResult}
 */
export function pairStat(a, b, warm, ab) {
  const [on, off] = a.on ? [a, b] : [b, a];
  const pinned = (x) => x.pin >= ab.pinned * x.n;
  if (a.bad || b.bad || a.cut || b.cut) return { drop: 'bad' };
  if (a.n < ab.minFrames || b.n < ab.minFrames) return { drop: 'few' };
  if (on.work < ab.minWork * ab.blockMs) return { drop: 'work' };
  if (pinned(on) && pinned(off)) return { drop: 'pin' };
  if (warm) return { drop: 'warm' };
  const r = Math.log(on.ms / on.n / (off.ms / off.n));
  return {
    d: Math.max(-ab.clamp, Math.min(ab.clamp, r)),
    s: on.slow / on.n - off.slow / off.n,
    e: on.en.map((n, k) =>
      n && off.en[k] ? Math.log(on.es[k] / n / (off.es[k] / off.en[k])) : null,
    ),
    t: pinned(on) ? 'on' : pinned(off) ? 'off' : null,
  };
}

/**
 * @param {PairSums} acc
 * @param {object} ab
 * @returns {"s" | "h" | "f" | "u" | null}
 */
export function verdict(acc, ab) {
  const { n, s, q } = acc;
  if (n < ab.first || n % 2) return null;
  const m = s / n;
  const se = Math.max(sd(n, s, q), ab.sdFloor) / Math.sqrt(n);
  if (m - ab.zStrong * se > Math.log1p(ab.strongLo) && m > Math.log1p(ab.strong)) return 's';
  if (m - ab.z * se > Math.log1p(ab.hurtLo) && m > Math.log1p(ab.hurt)) return 'h';
  if (m + ab.z * se < Math.log1p(ab.fine)) return 'f';
  return n >= ab.maxPairs ? 'u' : null;
}

/**
 * @param {TierRecord} rec
 * @param {TierSession} ses
 * @param {"s" | "h" | "f" | "u"} v
 * @param {number} now
 * @param {object} rules
 * @returns {TierRecord}
 */
export function onVerdict(rec, ses, v, now, rules) {
  const t = ses.rung;
  if (ses.probe)
    return v === 'f'
      ? {
          ...rec,
          t,
          cap: Object.fromEntries(Object.entries(rec.cap).filter(([k]) => k !== t)),
          sus: null,
          ok: 1,
          acc: [0, 0, 0],
          up: false,
          late: '',
        }
      : cap(rec, t, now, rules);
  if (v === 's')
    return rec.ok >= 2 && rec.sus !== t ? { ...rec, sus: t, ok: 0 } : demote(rec, t, now, rules);
  if (v === 'h') return rec.sus === t ? demote(rec, t, now, rules) : { ...rec, sus: t, ok: 0 };
  if (v === 'f') return { ...rec, ok: rec.ok + 1, sus: rec.sus === t ? null : rec.sus };
  return rec;
}

/**
 * @param {TierRecord} rec
 * @param {TierSession} ses
 * @param {MatchResult} m
 * @param {number} now
 * @param {object} rules
 * @returns {TierRecord}
 */
export function onMatchEnd(rec, ses, m, now, rules) {
  const t = ses.rung;
  if (ses.probe) return m.late ? cap(rec, t, now, rules) : rec;
  const [n, s, q] = [rec.acc[0] + m.pairs.n, rec.acc[1] + m.pairs.s, rec.acc[2] + m.pairs.q];
  const p = rules.promote;
  const se = Math.max(sd(n, s, q), rules.ab.sdFloor) / Math.sqrt(n);
  const up =
    t !== 'standard' &&
    n >= p.minPairs &&
    s / n + p.z * se <= Math.log1p(p.loss) &&
    (m.drainFpsFight == null ? rec.up : m.drainFpsFight / m.hz >= p.fps / 60);
  const r = { ...rec, acc: [n, s, q], up: m.v === 'f' ? up : rec.up };
  if (m.late === null) return r;
  const late = (r.late + (m.late ? 'l' : 'o')).slice(-rules.late.of);
  return late.split('l').length > rules.late.need ? demote(r, t, now, rules) : { ...r, late };
}
