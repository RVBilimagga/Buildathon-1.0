import assert from "node:assert/strict";
import { assess, compare, nowIndex, wbgt, workFraction, hydrationMl, riskBand } from "./heat";
import { alertText } from "./alert";
import { HEATWAVE, HEATWAVE_NOW_HOUR } from "./scenario";

// WBGT monotonic in T and RH
let prev = -Infinity;
for (let t = 20; t <= 48; t += 2) {
  const w = wbgt({ t, rh: 40, wind: 8, sr: 600 });
  assert.ok(w > prev, `WBGT not increasing at T=${t}`);
  prev = w;
}
assert.ok(wbgt({ t: 35, rh: 70, wind: 8, sr: 600 }) > wbgt({ t: 35, rh: 30, wind: 8, sr: 600 }));

// cool hour => 1.0 for every workload; very hot => 0
const cool = wbgt({ t: 20, rh: 50, wind: 10, sr: 0 });
for (const l of ["light", "moderate", "heavy"] as const) assert.equal(workFraction(cool, l, false), 1);
const hot = wbgt({ t: 45, rh: 30, wind: 5, sr: 900 });
assert.equal(workFraction(hot, "light", true), 0);
// acclimatization offset: borderline 27.5 heavy ok when acclimatized (75%), worse if not
assert.ok(workFraction(27.0, "heavy", false) < workFraction(27.0, "heavy", true));
assert.equal(riskBand(0).key, "stop");
assert.equal(hydrationMl(32), 1000);
assert.ok(hydrationMl(32) <= 1500);

// optimizer on the heatwave replay
const now = HEATWAVE_NOW_HOUR;
const hours = assess(HEATWAVE, "moderate", true);
for (const req of [3, 4, 5, 6]) {
  const c = compare(hours, now, req);
  assert.ok(!c.opt.shortfall && c.opt.productive >= req - 1e-9, `required ${req}`);
  const covered = c.opt.blocks.reduce((s, b) => s + (b.end - b.start + 1), 0);
  assert.equal(covered, c.opt.idxs.length);
  for (const b of c.opt.blocks) for (let i = b.start; i <= b.end; i++) assert.ok(c.opt.idxs.includes(i)); // contiguous
  for (let k = 1; k < c.opt.blocks.length; k++) assert.ok(c.opt.blocks[k].start > c.opt.blocks[k - 1].end + 1); // maximal blocks
  assert.ok(c.opt.peakWbgt <= c.base.peakWbgt);
  assert.ok(c.opt.dose < c.base.dose);
}
// light work, acclimatized: 8 h is reachable
const light = compare(assess(HEATWAVE, "light", true), now, 8);
assert.ok(!light.opt.shortfall && light.opt.productive >= 8);
// 8 h moderate: not reachable, flagged, still beats 9-5
const c8 = compare(hours, now, 8);
assert.ok(c8.opt.shortfall && c8.opt.productive > c8.base.productive);
assert.equal(c8.base.clockHours, 8);
assert.ok(c8.hoursLost > 6, "9-5 loses most hours in a heatwave");
// empty shift: no -Infinity/0 artefacts, alert says postpone
const hotHours = assess(HEATWAVE.map((w) => ({ ...w, t: 50, sr: 900 })), "heavy", false);
const e = compare(hotHours, now, 8);
assert.equal(e.opt.idxs.length, 0);
assert.ok(Number.isNaN(e.opt.peakWbgt) && Number.isNaN(e.opt.avgWbgt) && Number.isNaN(e.peakAvoided));
assert.ok(/No safe work hours/.test(alertText(e.opt, hotHours, now, "X", "en")));
assert.ok(nowIndex(HEATWAVE, 0, Date.UTC(2030, 0, 1)) === 47, "nowIndex falls back to nearest hour at or before now");
const fmt = (c: typeof c8) => c.opt.blocks.map((b) => `${hours[b.start].time.slice(5, 16)}..${hours[b.end].hour + 1}:00`).join(" | ");
console.log("heat.check: all assertions passed");
console.log("heatwave moderate 8h:", fmt(c8), `productive=${c8.opt.productive} peak=${c8.opt.peakWbgt.toFixed(1)} dose=${c8.opt.dose.toFixed(1)}`);
console.log(`9-5: productive=${c8.base.productive} peak=${c8.base.peakWbgt.toFixed(1)} dose=${c8.base.dose.toFixed(1)} reduction=${c8.doseReductionPct.toFixed(0)}%`);
