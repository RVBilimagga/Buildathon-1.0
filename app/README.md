# HeatShift

Heat-safe shift planner for outdoor workers. It turns the free Open-Meteo hourly forecast into hourly WBGT risk, ACGIH work/rest ratios, hydration targets, a split-shift recommendation compared with a naive 09:00-17:00 shift, and a worker alert (English/Hindi) shareable via WhatsApp. No login, client-side only.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000  (/plan is the app)
npm run build && npm start
npx tsx lib/heat.check.ts   # model self-checks
```

`/plan?scenario=heatwave` preselects the bundled Nagpur heatwave replay (synthetic 48 h dataset in `lib/scenario.ts`).

## Model notes (`lib/heat.ts`)

- Wet bulb: Stull (2011). Globe temperature: empirical approximation `T + max(0, 0.0175*SR - 1.2*sqrt(wind m/s))`. WBGT = 0.7 Tw + 0.2 Tg + 0.1 T.
- Work fraction: ACGIH TLVs (acclimatized), minus 2.5 C when not acclimatized.
- Optimizer: next 24 h, 05:00-20:00 local, best work fraction first then lowest WBGT, until required productive hours are met. If the heat caps the day below the requirement, the best available plan is shown and flagged.
- Heat dose = sum of max(0, WBGT - 25) over scheduled hours (not weighted by work fraction).
- Approximate model, not a medical device.

## Data

[Open-Meteo](https://open-meteo.com) forecast and geocoding APIs (free, no key). Hours use the location's own timezone.
