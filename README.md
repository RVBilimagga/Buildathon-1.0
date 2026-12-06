# HeatShift

Heat-safe shift planner for outdoor workers. It turns an hourly weather forecast into a work schedule that keeps the required productive hours inside the cooler parts of the day.

## Problem

- The ILO report *Working on a Warmer Planet* (2019) estimates that heat stress will cut 5.8% of working hours in India by 2030. That is equal to 34 million full-time jobs.
- Outdoor workers in construction, delivery, farming, street vending and traffic policing usually work fixed 9-to-5 shifts through the hottest hours.
- Heat illness can be predicted from weather data, but nothing turns that forecast into a shift plan. Supervisors have no simple tool, and workers get no warning in their own language.

## Solution

HeatShift turns a free hourly forecast into a heat-safe work plan for a site. It takes seconds and needs no login.

1. Pick a location (city search) and the job: workload (light, moderate or heavy), required work hours, and whether the workers are acclimatized.
2. HeatShift estimates hourly WBGT (wet-bulb globe temperature, the occupational heat-stress index) for the next 48 hours.
3. Each hour gets a risk band, an ACGIH work/rest limit (100, 75, 50, 25 or 0% work) and a water intake guideline.
4. A shift optimizer finds the clock hours that deliver the required productive hours with the least heat exposure. It usually produces a split shift, for example 05:00 to 10:00 plus 16:00 to 19:00. It compares the result with a naive 09:00 to 17:00 shift: productive hours lost, peak WBGT avoided and heat dose reduction.
5. A worker alert in English or Hindi can be shared through a WhatsApp link (`wa.me`), so workers do not need to install an app.

### Shift optimizer

The optimizer looks at the next 24 hours, limited to 05:00 to 20:00 local time, and skips hours where no work is allowed. It sorts those hours by work fraction (highest first), then by WBGT (lowest first), and takes hours until their combined work fraction covers the required hours. The chosen hours are grouped into contiguous blocks. The naive baseline is 09:00 to 17:00 on the same day, scored with the same metrics.

## Heat model

Source: `app/lib/heat.ts`. These are pure functions with a runnable self-check.

Inputs per hour from Open-Meteo: air temperature `T` (°C), relative humidity `RH` (%), wind speed `wind` (km/h, converted to m/s) and shortwave radiation `SR` (W/m²).

- Wet-bulb temperature (Stull 2011):
  `Tw = T·atan(0.151977·√(RH + 8.313659)) + atan(T + RH) − atan(RH − 1.676331) + 0.00391838·RH^1.5·atan(0.023101·RH) − 4.686035`
- Globe temperature (empirical approximation):
  `Tg = T + max(0, 0.0175·SR − 1.2·√wind_ms)`
- Outdoor WBGT:
  `WBGT = 0.7·Tw + 0.2·Tg + 0.1·T`
- Work fraction: the highest work share whose limit is at or above the hour's WBGT. The limits are the ACGIH TLVs for acclimatized workers:

  | Work share | Light | Moderate | Heavy |
  |---|---|---|---|
  | 100% | 31.0 | 28.0 | 26.0 |
  | 75% | 31.0 | 29.0 | 27.5 |
  | 50% | 32.0 | 30.0 | 29.0 |
  | 25% | 32.5 | 31.5 | 30.5 |
  | 0% | above the 25% limit: stop work | | |

  For workers who are not acclimatized, subtract 2.5 °C from every limit.
- Risk band from the work fraction: 1.0 Safe, 0.75 Caution, 0.5 High, 0.25 Extreme, 0 Stop.
- Water guidance: WBGT below 26 gives 250 ml/h; 26 to 29 gives 500 ml/h; 29 to 31 gives 750 ml/h; 31 and above gives 1000 ml/h. The value is capped at 1500 ml/h.
- Heat dose for a shift: the sum of `max(0, WBGT − 25)` over the scheduled hours. Stopped hours still count, because the worker is still exposed.

## Tech stack

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Geist Sans and Geist Mono, `motion` for animation.
- Client-side app. Deploys on Vercel.
- Data: Open-Meteo forecast and geocoding APIs. Free, no API key.
- Deck: python-pptx (`deck/build_deck.py`).
- Demo video: Playwright (`video/record.mjs`) with ffmpeg for muxing. Narration generated with ElevenLabs.

## Repo layout

```
app/      Next.js app: pages (/, /plan), UI components, heat model (lib/heat.ts),
          heatwave replay data (lib/scenario.ts), self-check (lib/heat.check.ts)
deck/     Pitch deck: HeatShift_Buildathon.pptx and .pdf, build_deck.py (regenerates the PPTX)
video/    Demo recorder (record.mjs) and ElevenLabs narration segments (audio/)
SPEC.md   Product and technical spec
```

## Run locally

```bash
cd app
npm install
npm run dev
```

Open http://localhost:3000.

- `/plan` uses the live forecast for the selected city (default: Nagpur).
- `/plan?scenario=heatwave` loads the bundled heatwave replay (a synthetic, May-2024-style Nagpur day, 30 to 46 °C). Use it to see the optimizer under summer conditions.

### Self-check

```bash
cd app
npx tsx lib/heat.check.ts
```

The check covers the heat model and the optimizer with assertions. It exits with an error if any check fails.

## Limitations

- The WBGT model is an approximation. It uses the Stull wet-bulb formula and an empirical globe-temperature term, not the full Liljegren model. It is not a medical device and does not replace local occupational safety rules or a supervisor's judgment.
- The ACGIH work/rest limits are a guideline. Actual limits depend on the job, clothing, sun exposure and the individual worker.
- The forecast comes from Open-Meteo's free tier, which has usage limits. Forecast accuracy depends on the weather model.
- The heatwave replay is synthesized plausible data. It is not a recorded dataset.

## Roadmap

- IMD heat alerts as an input to the plan.
- SMS and IVR alerts for workers without smartphones.
- Contractor dashboard covering multiple sites.
- More Indian languages for worker alerts.

## Links

- Live demo: <!-- LIVE_URL --> (to be added)
- Demo video: <!-- DEMO_VIDEO_URL --> (to be added)
- Pitch deck: <!-- DECK_URL --> (to be added)

## Credits

- Weather data: [Open-Meteo](https://open-meteo.com) (free, no API key).
- Built with [Claude Code](https://claude.com/claude-code).
