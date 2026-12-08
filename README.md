<picture><source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg"><img alt="HeatShift: heat-safe shift plans for outdoor workers. A 24-hour WBGT strip from the heatwave replay, colored by risk band, with HeatShift's chosen hours marked." src="docs/banner-light.svg"></picture>

HeatShift turns a free hourly weather forecast into a heat-safe shift plan for outdoor workers, in seconds and with no login.

[Live demo](https://heatshift-pearl.vercel.app) <!-- LIVE_URL --> · [Demo video](https://drive.google.com/file/d/1c0UhcPNkhxOxeycXdbsgzX-rmtyJP7G_/view) <!-- DEMO_VIDEO_URL --> · [Pitch deck](https://docs.google.com/presentation/d/1ptXQeAGqjFCVQdmkrvciZ-y8gcc6iDgP/edit?usp=sharing) <!-- DECK_URL -->

---

## The problem

Outdoor workers in construction, delivery, farming, street vending and traffic policing usually work fixed 9-to-5 shifts through the hottest hours. Heat illness is predictable from weather data, but nothing turns the forecast into a shift plan.

ILO, *Working on a Warmer Planet* (2019), projected for 2030:

| | Working hours lost | Full-time jobs |
|---|---|---|
| India | 5.8% | 34M |
| Global | 2.2% | 80M |

## What it does

- Pick a city and the job: workload (light, moderate, heavy), required work hours, acclimatized or not.
- Estimates hourly WBGT, the occupational heat-stress index, for the next 48 hours.
- Gives every hour a risk band, an ACGIH work/rest limit (100, 75, 50, 25 or 0% work) and a water guideline.
- Finds the clock hours that deliver the work with the least heat exposure, and compares them with a 09:00 to 17:00 shift.
- Shares a worker alert in English or Hindi over WhatsApp (`wa.me`), so workers install nothing.

## The optimizer

It sorts the next 24 hours (05:00 to 20:00 local, hours with no allowed work skipped) by work fraction, highest first, then by WBGT, lowest first. It takes hours until their work fractions cover the required hours, then groups them into blocks.

Heatwave replay (synthetic Nagpur day), heavy work, 8 h required, acclimatized. HeatShift picks 06:00 to 10:00, 17:00 to 20:00 and next-day 05:00 to 06:00.

| | 09:00 to 17:00 | HeatShift |
|---|---:|---:|
| Productive hours | 0.3 | 5.5 |
| Peak WBGT | 33.8 °C | 30.1 °C |
| Heat dose (°C·h above 25) | 56.5 | 18.3 |

Peak WBGT avoided: 3.7 °C. Heat dose: −68%. Even the best hours in this replay fall short of 8 productive hours, and HeatShift flags the shortfall rather than hiding it.

## Screenshots

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/landing-dark.png"><img alt="HeatShift landing page" src="docs/screenshots/landing-light.png"></picture>

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/plan-dark.png"><img alt="HeatShift plan page showing the 48-hour WBGT timeline and optimizer result" src="docs/screenshots/plan-light.png"></picture>

## How WBGT is computed

Source: `app/lib/heat.ts`. Pure functions. Inputs per hour from Open-Meteo: air temperature `T` (°C), relative humidity `RH` (%), wind (km/h, converted to m/s) and shortwave radiation `SR` (W/m²).

```text
Tw   = T·atan(0.151977·√(RH + 8.313659)) + atan(T + RH) − atan(RH − 1.676331)
       + 0.00391838·RH^1.5·atan(0.023101·RH) − 4.686035      (Stull 2011)
Tg   = T + max(0, 0.0175·SR − 1.2·√wind_ms)                  (empirical approximation)
WBGT = 0.7·Tw + 0.2·Tg + 0.1·T
```

An hour's work fraction is the highest work share whose limit is at or above its WBGT. Limits are the ACGIH TLVs for acclimatized workers, in °C WBGT. For workers who are not acclimatized, subtract 2.5 °C from every limit. Above the 25% limit: stop work.

| Work share | Light | Moderate | Heavy |
|---|---:|---:|---:|
| 100% | 31.0 | 28.0 | 26.0 |
| 75% | 31.0 | 29.0 | 27.5 |
| 50% | 32.0 | 30.0 | 29.0 |
| 25% | 32.5 | 31.5 | 30.5 |

Water: below 26 gives 250 ml/h, 26 to 29 gives 500, 29 to 31 gives 750, 31 and above gives 1000, capped at 1500 ml/h. Heat dose is the sum of `max(0, WBGT − 25)` over scheduled hours; stopped hours still count because the worker is still exposed.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/risk-scale-dark.svg"><img alt="Risk scale: Safe 100% work, Caution 75%, High 50%, Extreme 25%, Stop 0%" src="docs/risk-scale-light.svg"></picture>

## Run it

```bash
cd app
npm install
npm run dev
```

Open http://localhost:3000.

- `/plan` uses the live forecast for the selected city (default: Nagpur).
- `/plan?scenario=heatwave` loads the bundled heatwave replay, for summer conditions in any season.
- Add `?theme=light` for the light theme.

Self-check of the heat model and optimizer (exits with an error on failure):

```bash
npx tsx lib/heat.check.ts
```

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Geist Sans and Geist Mono, `motion`. Client-side, deploys on Vercel. Open-Meteo forecast and geocoding APIs, no key. Deck built with python-pptx. Demo video recorded with Playwright and muxed with ffmpeg.

## Repo layout

```text
app/     Next.js app, heat model (lib/heat.ts), heatwave replay (lib/scenario.ts), self-check
deck/    Pitch deck (.pptx, .pdf) and build_deck.py
video/   Demo recorder (record.mjs) and narration segments
docs/    README banners, risk-scale legends, screenshots
```

## Limits

- The WBGT model is an approximation: Stull wet-bulb plus an empirical globe-temperature term, not the full Liljegren model. It is not a medical device and does not replace local safety rules or a supervisor's judgment.
- ACGIH limits are a guideline. Real limits depend on the job, clothing, sun exposure and the individual.
- The heatwave replay is synthesized, plausible data, not a recorded dataset.
- Forecasts come from Open-Meteo's free tier, which has usage limits.

## Roadmap

- IMD heat alerts as a plan input.
- SMS and IVR alerts for workers without smartphones.
- Contractor dashboard across multiple sites.
- More Indian languages for worker alerts.

## Team

**Bilimagga** — Rishith Venu Bilimagga (solo). Buildathon 1.0, Round 1.

## Credits

Weather data from [Open-Meteo](https://open-meteo.com). Narration voiced with ElevenLabs. Built with [Claude Code](https://claude.com/claude-code).
