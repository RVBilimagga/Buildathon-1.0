// HeatShift heat model. Pure functions, no I/O.
export type Workload = "light" | "moderate" | "heavy";

export interface Wx {
  time: string; // local ISO "YYYY-MM-DDTHH:00"
  t: number; // degC
  rh: number; // %
  wind: number; // km/h
  sr: number; // W/m2
}

export type BandKey = "safe" | "caution" | "high" | "extreme" | "stop";
export interface Band {
  key: BandKey;
  label: string;
  color: string;
}

export const BANDS: Record<BandKey, Band> = {
  safe: { key: "safe", label: "Safe", color: "#22c55e" },
  caution: { key: "caution", label: "Caution", color: "#eab308" },
  high: { key: "high", label: "High", color: "#f97316" },
  extreme: { key: "extreme", label: "Extreme", color: "#ef4444" },
  stop: { key: "stop", label: "Stop", color: "#a855f7" },
};

/** Stull (2011) wet-bulb approximation. */
export function wetBulb(t: number, rh: number): number {
  return (
    t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
    Math.atan(t + rh) -
    Math.atan(rh - 1.676331) +
    0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) -
    4.686035
  );
}

// ponytail: empirical approximation, swap for Liljegren model if accuracy needed
export function globeTemp(t: number, windKmh: number, sr: number): number {
  const ws = Math.max(0, windKmh) / 3.6;
  return t + Math.max(0, 0.0175 * sr - 1.2 * Math.sqrt(ws));
}

/** Outdoor WBGT (solar load included). */
export function wbgt(w: Pick<Wx, "t" | "rh" | "wind" | "sr">): number {
  return 0.7 * wetBulb(w.t, w.rh) + 0.2 * globeTemp(w.t, w.wind, w.sr) + 0.1 * w.t;
}

// ACGIH TLV limits (acclimatized, degC WBGT): [work fraction, light, moderate, heavy]
const TLV: [number, number, number, number][] = [
  [1, 31.0, 28.0, 26.0],
  [0.75, 31.0, 29.0, 27.5],
  [0.5, 32.0, 30.0, 29.0],
  [0.25, 32.5, 31.5, 30.5],
];
const COL: Record<Workload, 1 | 2 | 3> = { light: 1, moderate: 2, heavy: 3 };

/** Highest work fraction whose limit >= WBGT; 0 if above the 25% limit. */
export function workFraction(w: number, load: Workload, acclimatized: boolean): number {
  const off = acclimatized ? 0 : 2.5;
  for (const row of TLV) if (row[COL[load]] - off >= w) return row[0];
  return 0;
}

export function riskBand(fraction: number): Band {
  if (fraction >= 1) return BANDS.safe;
  if (fraction >= 0.75) return BANDS.caution;
  if (fraction >= 0.5) return BANDS.high;
  if (fraction >= 0.25) return BANDS.extreme;
  return BANDS.stop;
}

/** ml of water per hour. Never above 1500. */
export function hydrationMl(w: number): number {
  const ml = w < 26 ? 250 : w < 29 ? 500 : w < 31 ? 750 : 1000;
  return Math.min(ml, 1500);
}

export interface HourRisk extends Wx {
  i: number;
  date: string;
  hour: number;
  wbgt: number;
  fraction: number;
  band: Band;
  waterMl: number;
}

export function assess(wx: Wx[], load: Workload, acclimatized: boolean): HourRisk[] {
  return wx.map((w, i) => {
    const b = wbgt(w);
    const fraction = workFraction(b, load, acclimatized);
    return {
      ...w,
      i,
      date: w.time.slice(0, 10),
      hour: Number(w.time.slice(11, 13)),
      wbgt: b,
      fraction,
      band: riskBand(fraction),
      waterMl: hydrationMl(b),
    };
  });
}

export interface Block {
  start: number; // index of first hour
  end: number; // index of last hour (inclusive)
}

export interface Shift {
  idxs: number[]; // sorted hour indices used
  blocks: Block[];
  clockHours: number;
  productive: number;
  avgWbgt: number;
  peakWbgt: number;
  dose: number; // heat dose: sum of max(0, WBGT-25) over scheduled hours (not weighted by work fraction, so stopped hours still count as exposure)
  shortfall: boolean;
}

export function toBlocks(sorted: number[]): Block[] {
  const out: Block[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i === last.end + 1) last.end = i;
    else out.push({ start: i, end: i });
  }
  return out;
}

export function shiftStats(hours: HourRisk[], idxs: number[], required = 0): Shift {
  const sorted = [...idxs].sort((a, b) => a - b);
  const sel = sorted.map((i) => hours[i]);
  const productive = sel.reduce((s, h) => s + h.fraction, 0);
  const n = sel.length || 1;
  return {
    idxs: sorted,
    blocks: toBlocks(sorted),
    clockHours: sorted.length,
    productive,
    avgWbgt: sel.length ? sel.reduce((s, h) => s + h.wbgt, 0) / n : NaN, // NaN when no hours
    peakWbgt: sel.length ? sel.reduce((m, h) => Math.max(m, h.wbgt), -Infinity) : NaN,
    dose: sel.reduce((s, h) => s + Math.max(0, h.wbgt - 25), 0),
    shortfall: productive + 1e-9 < required,
  };
}

/** Pick the least-exposed hours (next 24 h, 05:00-20:00 local) that deliver `required` productive hours. */
export function optimize(hours: HourRisk[], nowIdx: number, required: number): Shift {
  const cands = hours
    .filter((h) => h.i >= nowIdx && h.i < nowIdx + 24 && h.hour >= 5 && h.hour < 20 && h.fraction > 0)
    .sort((a, b) => b.fraction - a.fraction || a.wbgt - b.wbgt);
  const chosen: number[] = [];
  let sum = 0;
  for (const h of cands) {
    if (sum >= required - 1e-9) break;
    chosen.push(h.i);
    sum += h.fraction;
  }
  return shiftStats(hours, chosen, required);
}

/** Naive 09:00-17:00 on today (if before 09:00 now) else tomorrow. */
export function baseline(hours: HourRisk[], nowIdx: number): Shift {
  const nowH = hours[nowIdx];
  const startDay = nowH.hour < 9 ? 0 : 1;
  const base = new Date(nowH.date + "T00:00:00Z");
  base.setUTCDate(base.getUTCDate() + startDay);
  const day = base.toISOString().slice(0, 10);
  const idxs = hours.filter((h) => h.date === day && h.hour >= 9 && h.hour < 17).map((h) => h.i);
  return shiftStats(hours, idxs, 8);
}

export interface Comparison {
  opt: Shift;
  base: Shift;
  hoursLost: number; // 8 - sum fractions under 9-5
  peakAvoided: number;
  doseReductionPct: number;
}

export function compare(hours: HourRisk[], nowIdx: number, required: number): Comparison {
  const opt = optimize(hours, nowIdx, required);
  const base = baseline(hours, nowIdx);
  return {
    opt,
    base,
    hoursLost: Math.max(0, 8 - base.productive),
    peakAvoided: base.peakWbgt - opt.peakWbgt, // NaN if either shift is empty
    doseReductionPct: base.dose > 0 ? Math.max(0, ((base.dose - opt.dose) / base.dose) * 100) : 0,
  };
}

/** Index of the current local hour in `hours`, given the location's UTC offset (s). */
export function nowIndex(hours: { time: string }[], utcOffsetSec: number, nowMs = Date.now()): number {
  const key = new Date(nowMs + utcOffsetSec * 1000).toISOString().slice(0, 13) + ":00";
  let best = 0; // nearest hour at or before now (ISO strings sort chronologically)
  hours.forEach((h, i) => { if (h.time <= key) best = i; });
  return best;
}
