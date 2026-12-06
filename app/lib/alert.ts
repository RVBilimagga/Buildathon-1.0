import type { Block, HourRisk, Shift } from "./heat";

export type Lang = "en" | "hi";
const HI_BAND: Record<string, string> = {
  safe: "सुरक्षित",
  caution: "सावधानी",
  high: "ज़्यादा जोखिम",
  extreme: "अत्यधिक जोखिम",
  stop: "काम बंद",
};
const p2 = (n: number) => String(n).padStart(2, "0");

export function blockLabel(b: Block, hours: HourRisk[], today: string, lang: Lang = "en"): string {
  const s = hours[b.start];
  const e = hours[b.end];
  const endH = (e.hour + 1) % 24;
  const pre = s.date === today ? "" : lang === "hi" ? "कल " : "Tomorrow ";
  return `${pre}${p2(s.hour)}:00–${p2(endH)}:00`;
}

export function alertText(opt: Shift, hours: HourRisk[], nowIdx: number, city: string, lang: Lang): string {
  const today = hours[nowIdx].date;
  const blocks = opt.blocks.map((b) => blockLabel(b, hours, today, lang)).join(", ") || "-";
  const peakHour = opt.idxs.map((i) => hours[i]).sort((a, b) => b.wbgt - a.wbgt)[0];
  const peak = opt.idxs.length ? opt.peakWbgt.toFixed(1) : "-";
  const water = peakHour ? peakHour.waterMl : 250;
  const band = peakHour ? peakHour.band : { key: "safe", label: "Safe" };
  if (!opt.idxs.length) {
    return lang === "hi"
      ? `हीट अलर्ट – ${city}
अगले 24 घंटे में सुरक्षित काम का समय नहीं है, बाहर का काम टालें।`
      : `HEAT ALERT – ${city}
No safe work hours in the next 24 h. Postpone outdoor work.`;
  }
  if (lang === "hi") {
    return [
      `हीट अलर्ट – ${city}`,
      `काम का सुरक्षित समय: ${blocks}`,
      `सबसे ज़्यादा गर्मी (WBGT): ${peak} °C – ${HI_BAND[band.key]}`,
      `हर घंटे कम से कम ${water} मि.ली. पानी पिएँ।`,
      "इन समयों के बाहर तेज़ धूप में काम न करें; छाँव में आराम करें।",
      "चक्कर, उलझन या पसीना बंद होने पर तुरंत काम रोकें और मदद बुलाएँ।",
    ].join("\n");
  }
  return [
    `HEAT ALERT – ${city}`,
    `Safe work hours: ${blocks}`,
    `Peak heat stress (WBGT): ${peak} °C – ${band.label}`,
    `Drink at least ${water} ml of water every hour.`,
    "Do not work in direct sun outside these hours; rest in shade.",
    "If dizzy, confused or not sweating: stop work and call for help.",
  ].join("\n");
}
