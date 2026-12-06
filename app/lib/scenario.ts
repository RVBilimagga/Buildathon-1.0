import type { Wx } from "./heat";

// Synthetic replay of a Nagpur heatwave day (late May 2024): night ~30 C, peak ~46-47 C,
// RH 15-40 %, wind 5-15 km/h, radiation 0 at night to ~950 W/m2 at noon. 48 hourly rows.
const r1 = (x: number) => Math.round(x * 10) / 10;

function day(date: string, peak: number): Wx[] {
  return Array.from({ length: 24 }, (_, h) => {
    const c = Math.cos(((h - 15) / 24) * 2 * Math.PI); // 1 at 15:00, -1 at 03:00
    const g = Math.exp(-Math.pow((h - 14.5) / 4.2, 2) / 2) + Math.exp(-Math.pow((h + 24 - 14.5) / 4.2, 2) / 2);
    const t = 30 + (peak - 30) * Math.min(1, g);
    const rh = 27.5 - 12.5 * c;
    const wind = 10 + 5 * c * 0.9 + (h % 3 === 0 ? -1 : 0);
    const sun = Math.sin((Math.PI * (h - 6)) / 12);
    const sr = h >= 6 && h <= 18 ? 950 * Math.pow(Math.max(0, sun), 1.1) : 0;
    return {
      time: `${date}T${String(h).padStart(2, "0")}:00`,
      t: r1(t),
      rh: Math.round(rh),
      wind: r1(Math.max(5, wind)),
      sr: Math.round(sr),
    };
  });
}

export const HEATWAVE: Wx[] = [...day("2024-05-28", 46.2), ...day("2024-05-29", 47)];
export const HEATWAVE_NOW_HOUR = 6; // replay "now" = 06:00 on day 1
export const HEATWAVE_CITY = { name: "Nagpur", lat: 21.1458, lon: 79.0882 };
