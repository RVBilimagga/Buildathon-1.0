# HeatShift — heat-safe shift planner for outdoor workers

Sector: Climate & sustainability (also HealthTech / Smart cities). Buildathon 1.0, Round 1.

## Problem
- India's outdoor workforce (construction, delivery, farm, street vendors, traffic police) works fixed 9-to-5 style shifts straight through the hottest hours.
- ILO "Working on a Warmer Planet" (2019): heat stress will cut 5.8% of working hours in India by 2030, equal to 34 million full-time jobs. Globally 2.2% of hours, 80 million jobs.
- Heat illness is predictable from weather, but nobody turns the forecast into a shift plan. Supervisors have no tool, workers get no warning in their language.

## Solution
HeatShift turns a free hourly weather forecast into a heat-safe work plan for a site, in seconds, no login:
1. Pick a location (city search) and the job: workload (light / moderate / heavy), required work hours, acclimatized or not.
2. HeatShift estimates hourly WBGT (wet-bulb globe temperature, the occupational heat-stress standard) for the next 48 h.
3. Each hour gets a risk band and an ACGIH work/rest ratio (100 / 75 / 50 / 25 / 0 % work) plus hydration guidance.
4. **Shift optimizer** (the unique bit): finds the clock hours that deliver the required productive hours with the least heat exposure, usually a split shift (e.g. 05:00–10:00 + 16:00–19:00). Compares against the naive 09:00–17:00 shift: productive hours lost, peak WBGT avoided, heat dose reduced %.
5. One-tap worker alert in English or Hindi, shared via WhatsApp (wa.me link) — no app install for workers.

## Tech
- Next.js (App Router, TypeScript), Tailwind CSS, Geist Sans/Mono, `motion` for animation. Static/client-only; deploys on Vercel.
- Data: Open-Meteo forecast + geocoding APIs (free, no API key).
- Heat model in `lib/heat.ts`, pure functions, with a runnable self-check.

## Heat model (lib/heat.ts)
Inputs per hour from Open-Meteo: `temperature_2m` (°C), `relative_humidity_2m` (%), `wind_speed_10m` (km/h; convert to m/s), `shortwave_radiation` (W/m²).
- Wet-bulb (Stull 2011): `Tw = T*atan(0.151977*sqrt(RH+8.313659)) + atan(T+RH) - atan(RH-1.676331) + 0.00391838*RH^1.5*atan(0.023101*RH) - 4.686035`
- Globe temp approx: `Tg = T + max(0, 0.0175*SR - 1.2*sqrt(wind_ms))` (ponytail: empirical approximation, swap for Liljegren model if accuracy needed)
- Outdoor WBGT: `0.7*Tw + 0.2*Tg + 0.1*T`
- ACGIH TLV (acclimatized, °C WBGT) max work fraction for workload:
  | work % | light | moderate | heavy |
  | 100 (75-100) | 31.0 | 28.0 | 26.0 |
  | 75 (50-75) | 31.0 | 29.0 | 27.5 |
  | 50 (25-50) | 32.0 | 30.0 | 29.0 |
  | 25 (0-25) | 32.5 | 31.5 | 30.5 |
  | 0 | above the 25% limit: stop work |
  Not acclimatized: subtract 2.5 °C from every limit.
  Hour work fraction = the highest work % whose limit >= WBGT.
- Risk band by work fraction: 1.0 Safe (green), 0.75 Caution (yellow), 0.5 High (orange), 0.25 Extreme (red), 0 Stop (purple).
- Hydration: WBGT < 26: 250 ml/h; 26-29: 500 ml/h; 29-31: 750 ml/h; >= 31: 1000 ml/h (cap; never > 1.5 L/h).
- Optimizer: candidate hours = next 24 h from now within daylight-ish window 05:00–20:00 local. Sort by work fraction desc, then WBGT asc. Take hours until sum(work fraction) >= required hours. Group chosen hours into contiguous blocks. Output blocks, clock hours used, productive hours, avg/peak WBGT, heat dose = sum over chosen hours of max(0, WBGT-25) (unweighted: a resting worker on site is still exposed). Hours with work fraction 0 are never scheduled.
- Naive baseline: tomorrow (or today if before 09:00) 09:00–17:00, same metrics. Show productive hours lost under baseline (8 - sum fractions) and heat dose reduction %.

## Design
Vercel-minimal: pure black background (#000) with white text, hairline borders `#1f1f1f`/`#2e2e2e`, Geist Sans for text, Geist Mono for numbers/labels, small uppercase mono eyebrow labels, generous whitespace, max width ~1100px, rounded-xl cards, subtle grid/dot background in hero. Only color comes from the risk scale: green #22c55e, yellow #eab308, orange #f97316, red #ef4444, purple #a855f7.
Animations (motion): fade+rise on section enter, staggered bar growth on the 48 h timeline, number count-up on stats, layout animation when optimizer result changes, hover lift on cards. Respect `prefers-reduced-motion`.

## Pages
- `/` landing: nav (logo "HeatShift", links: How it works, Plan a shift →), hero ("Heat is a shift hazard. Plan around it." + subcopy + CTA to /plan + live-looking demo timeline strip), problem stats (5.8%, 34M, 2.2%, 80M with source line), how it works (3 steps numbered 01/02/03), optimizer explainer (naive 9–5 vs HeatShift split shift visual), footer.
- `/plan` app: controls panel (city search with debounced Open-Meteo geocoding dropdown, default city Nagpur; workload segmented control; required hours slider 4–10, default 8; acclimatized toggle), results: current WBGT big number + band, 48 h timeline bar chart (height = WBGT, color = band, now marker, hover tooltip with hour, temp, RH, WBGT, work/rest, water), optimizer card (recommended blocks vs 9–5 baseline with metrics), hour-by-hour schedule table for the recommended shift, worker alert card with EN/HI toggle and "Share on WhatsApp" button + copy button. Loading skeletons and an error state with retry.
- Stable element ids/data-testids for video recording: `#city-input`, `[data-testid=city-option]`, `[data-testid=workload-heavy]`, `#hours-slider`, `#timeline`, `#optimizer`, `#alert`, `[data-testid=lang-hi]`, `[data-testid=share-whatsapp]`.
