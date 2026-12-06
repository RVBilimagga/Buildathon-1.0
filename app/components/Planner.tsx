"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { assess, compare, nowIndex, type Comparison, type HourRisk, type Workload, type Wx } from "@/lib/heat";
import { HEATWAVE, HEATWAVE_CITY, HEATWAVE_NOW_HOUR } from "@/lib/scenario";
import { alertText, blockLabel, type Lang } from "@/lib/alert";
import { Timeline, Legend } from "./Timeline";
import { CountUp } from "./CountUp";
import { DayTrack } from "./DayTrack";
import { CityInput, type City } from "./CityInput";

const NAGPUR: City = { name: "Nagpur", admin: "Maharashtra", country: "India", lat: 21.1458, lon: 79.0882 };
type Scenario = "live" | "heatwave";
interface Data { wx: Wx[]; nowIdx: number }
type Load = { s: "loading" } | { s: "error"; msg: string } | { s: "ok"; d: Data };

const p2 = (n: number) => String(n).padStart(2, "0");

async function fetchForecast(c: City, signal: AbortSignal): Promise<Data> {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,shortwave_radiation&timezone=auto&forecast_days=3`;
  const r = await fetch(u, { signal });
  if (!r.ok) throw new Error(`Forecast service returned ${r.status}`);
  const j = await r.json();
  const h = j.hourly;
  if (!h?.time?.length) throw new Error("No forecast data for this location");
  // null values: carry the previous valid reading forward (first hour: next valid one)
  const col = (a: (number | null)[]) => {
    let last = a.find((v) => v != null);
    return a.map((v) => (last = v ?? last) as number);
  };
  const [T, RH, WS, SR] = [h.temperature_2m, h.relative_humidity_2m, h.wind_speed_10m, h.shortwave_radiation].map(col);
  if (T[0] == null || RH[0] == null) throw new Error("Forecast data incomplete for this location");
  const wx: Wx[] = h.time.map((time: string, i: number) => ({ time, t: T[i], rh: RH[i], wind: WS[i] ?? 0, sr: SR[i] ?? 0 }));
  return { wx, nowIdx: nowIndex(wx, j.utc_offset_seconds ?? 0) };
}

const HEATWAVE_DATA: Data = { wx: HEATWAVE, nowIdx: HEATWAVE_NOW_HOUR };
const cardEase = [0.23, 1, 0.32, 1] as const;
const pop = { type: "spring", duration: 0.4, bounce: 0.15 } as const;

/** Card: rises in on mount, cursor spotlight on hover (pointer position goes to CSS vars, no re-render). */
function Card({ children, className = "", delay = 0, id, label, style, glow }: {
  children: React.ReactNode; className?: string; delay?: number; id?: string; label?: string; style?: React.CSSProperties; glow?: boolean;
}) {
  return (
    <motion.section
      id={id}
      aria-label={label}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: cardEase, delay }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
      style={style}
      className={`card spotlight ${glow ? "risk-glow" : ""} ${className}`}
    >
      {children}
    </motion.section>
  );
}

export function Planner() {
  const sp = useSearchParams();
  const [city, setCity] = useState<City>(NAGPUR);
  const [workload, setWorkload] = useState<Workload>("moderate");
  const [required, setRequired] = useState(8);
  const [acclim, setAcclim] = useState(true);
  const [scenario, setScenario] = useState<Scenario>(sp.get("scenario") === "heatwave" ? "heatwave" : "live");
  const [fetched, setFetched] = useState<{ key: string; r: { d: Data } | { msg: string } } | null>(null);
  const [tries, setTries] = useState(0);
  const [lang, setLang] = useState<Lang>("en");
  const [copied, setCopied] = useState(false);

  const key = `${city.lat},${city.lon},${tries}`;
  useEffect(() => {
    if (scenario === "heatwave") return;
    const ac = new AbortController();
    fetchForecast(city, ac.signal)
      .then((d) => setFetched({ key, r: { d } }))
      .catch((e) => {
        if (!ac.signal.aborted) setFetched({ key, r: { msg: e instanceof Error ? e.message : "Could not load forecast" } });
      });
    return () => ac.abort();
  }, [city, scenario, key]);

  const load: Load =
    scenario === "heatwave"
      ? { s: "ok", d: HEATWAVE_DATA }
      : !fetched || fetched.key !== key
        ? { s: "loading" }
        : "d" in fetched.r
          ? { s: "ok", d: fetched.r.d }
          : { s: "error", msg: fetched.r.msg };

  const pickScenario = (s: Scenario) => {
    setScenario(s);
    window.history.replaceState(null, "", s === "heatwave" ? "/plan?scenario=heatwave" : "/plan");
  };

  const data = load.s === "ok" ? load.d : null;
  const result = useMemo(() => {
    if (!data) return null;
    const hours = assess(data.wx, workload, acclim);
    const nowIdx = data.nowIdx;
    return { hours, nowIdx, view: hours.slice(0, 48), cmp: compare(hours, nowIdx, required) };
  }, [data, workload, acclim, required]);

  const cityName = scenario === "heatwave" ? HEATWAVE_CITY.name : city.name;
  const text = result ? alertText(result.cmp.opt, result.hours, result.nowIdx, cityName, lang) : "";
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  }, [text]);

  return (
    <div>
      <motion.div className="mb-9" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: cardEase }}>
        <p className="eyebrow mb-3">Shift planner</p>
        <h1 className="text-balance text-4xl font-semibold tracking-tighter sm:text-5xl">Plan a heat-safe shift</h1>
        <p className="mt-3 max-w-xl text-pretty text-base text-muted">Hourly WBGT risk, a split-shift plan and a worker alert, straight from the forecast.</p>
      </motion.div>

      {/* Controls */}
      <Card label="Controls" className="grid gap-6 p-5 md:grid-cols-2 lg:grid-cols-12" delay={0.05}>
        <div className="lg:col-span-4">
          <label htmlFor="city-input" className="eyebrow mb-2 block">Site location</label>
          <CityInput
            value={city}
            onPick={(c) => {
              setCity(c);
              if (scenario !== "live") pickScenario("live");
            }}
          />
        </div>
        <div className="lg:col-span-4">
          <span id="workload-label" className="eyebrow mb-2 block">Workload</span>
          <Segmented
            labelledBy="workload-label"
            value={workload}
            onChange={(v) => setWorkload(v as Workload)}
            options={[["light", "Light"], ["moderate", "Moderate"], ["heavy", "Heavy"]]}
            testPrefix="workload-"
          />
        </div>
        <div className="lg:col-span-4">
          <label htmlFor="hours-slider" className="eyebrow mb-1 flex justify-between">
            <span>Required work hours</span>
            <span className="text-foreground tabular-nums">{required} h</span>
          </label>
          <input id="hours-slider" type="range" min={4} max={10} step={1} value={required} style={{ "--p": `${((required - 4) / 6) * 100}%` } as React.CSSProperties} onChange={(e) => setRequired(+e.target.value)} />
        </div>
        <div className="flex items-center justify-between gap-4 lg:col-span-4">
          <div>
            <span id="acc-label" className="eyebrow block">Acclimatized crew</span>
            <span className="text-xs text-muted">Off adds a 2.5 °C safety margin</span>
          </div>
          <button
            id="acclimatized-toggle"
            data-testid="acclimatized-toggle"
            role="switch"
            aria-checked={acclim}
            aria-labelledby="acc-label"
            onClick={() => setAcclim((a) => !a)}
            className={`press relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-200 ${acclim ? "border-inverse bg-inverse" : "border-line2 bg-surface"}`}
          >
            <motion.span
              initial={false}
              animate={{ x: acclim ? 20 : 0 }}
              transition={pop}
              className={`absolute left-0.5 top-0.5 h-[18px] w-[18px] rounded-full transition-colors duration-200 ${acclim ? "bg-inverse-fg" : "bg-muted"}`}
            />
          </button>
        </div>
        <div className="lg:col-span-8">
          <span id="scenario-label" className="eyebrow mb-2 block">Scenario</span>
          <Segmented
            labelledBy="scenario-label"
            value={scenario}
            onChange={(v) => pickScenario(v as Scenario)}
            options={[["live", "Live forecast"], ["heatwave", "Heatwave day (May 2024 replay)"]]}
            testPrefix="scenario-"
          />
          <AnimatePresence initial={false}>
            {scenario === "heatwave" && (
              <motion.p
                key="hw"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                className="mt-2 text-xs text-muted"
              >
                Bundled 48 h replay of a Nagpur heatwave day (synthetic, 30 to 46 °C). The city search is paused.
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </Card>

      <div className="mt-6" aria-live="polite">
        {load.s === "loading" && <Skeleton />}
        {load.s === "error" && (
          <div role="alert" className="card flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <p className="font-medium">Could not load the forecast</p>
              <p className="mt-1 text-sm text-muted">{load.msg}. Check your connection and try again.</p>
            </div>
            <button onClick={() => setTries((t) => t + 1)} className="press btn-primary rounded-lg px-4 py-2 text-sm font-medium">
              Retry
            </button>
          </div>
        )}
      </div>

      {result && (
        <div className="space-y-6">
          <Now result={result} cityName={cityName} />

          <Card id="timeline" className="p-5" delay={0.08}>
            <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow">48 h WBGT timeline</p>
                <p className="mt-1 text-sm text-muted">Bar height is WBGT. Ticks below mark the recommended hours.</p>
              </div>
              <Legend />
            </div>
            <Timeline eager hours={result.view} nowIdx={result.nowIdx} chosen={new Set(result.cmp.opt.idxs)} />
          </Card>

          <Optimizer result={result} required={required} />
          <Schedule result={result} />

          <Card id="alert" className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Worker alert</p>
                <p className="mt-1 text-sm text-muted">One tap to WhatsApp. Workers need no app.</p>
              </div>
              <div className="w-44">
                <Segmented labelledBy="" ariaLabel="Alert language" value={lang} onChange={(v) => setLang(v as Lang)} options={[["en", "English"], ["hi", "हिन्दी"]]} testPrefix="lang-" />
              </div>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.pre
                key={lang}
                lang={lang}
                initial={{ opacity: 0, y: 4, filter: "blur(2px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, filter: "blur(2px)", transition: { duration: 0.1 } }}
                transition={{ duration: 0.2 }}
                className="whitespace-pre-wrap rounded-lg border border-line bg-surface p-4 font-sans text-sm leading-relaxed"
              >
                {text}
              </motion.pre>
            </AnimatePresence>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                data-testid="share-whatsapp"
                href={`https://wa.me/?text=${encodeURIComponent(text)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="press btn-primary rounded-lg px-4 py-2 text-sm font-medium"
              >
                Share on WhatsApp
              </a>
              <button data-testid="copy-alert" onClick={copy} className="press min-w-[96px] rounded-lg border border-line2 px-4 py-2 text-sm hover:border-foreground">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={copied ? "c" : "n"} className="block" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }}>
                    {copied ? "Copied" : "Copy text"}
                  </motion.span>
                </AnimatePresence>
              </button>
            </div>
          </Card>

          <p className="pb-4 text-xs text-muted">
            Approximate model, not a medical device. WBGT is estimated from forecast temperature, humidity, wind and solar radiation using the Stull
            wet-bulb formula and an empirical globe-temperature approximation; limits follow ACGIH TLVs. Follow your site safety officer and local law.
            Weather data: Open-Meteo.
          </p>
        </div>
      )}
    </div>
  );
}

type R = { hours: HourRisk[]; nowIdx: number; view: HourRisk[]; cmp: Comparison };

function Now({ result, cityName }: { result: R; cityName: string }) {
  const h = result.hours[result.nowIdx];
  const stats: [string, number, string][] = [
    ["Temp", h.t, "°C"],
    ["Humidity", h.rh, "%"],
    ["Wind", h.wind, " km/h"],
    ["Sun", h.sr, " W/m²"],
  ];
  return (
    <Card label="Current conditions" glow style={{ "--risk": h.band.color } as React.CSSProperties} className="p-5 sm:p-6" delay={0.04}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">Now · {cityName} · {p2(h.hour)}:00 local</p>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="font-mono text-7xl font-medium leading-none tracking-tighter sm:text-8xl" style={{ color: h.band.color }}>
              <CountUp to={h.wbgt} decimals={1} />
            </span>
            <span className="font-mono text-lg text-muted">°C WBGT</span>
          </div>
        </div>
        <div className="space-y-3 text-sm">
          <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1 font-medium transition-colors duration-300" style={{ borderColor: h.band.color, color: h.band.color, background: `color-mix(in srgb, ${h.band.color} 12%, transparent)` }}>
            <span className="h-2 w-2 rounded-full" style={{ background: h.band.color }} />
            {h.band.label}
          </span>
          <p className="text-muted">
            Work {Math.round(h.fraction * 100)}% / rest {Math.round((1 - h.fraction) * 100)}% · drink <CountUp instant to={h.waterMl} /> ml/h
          </p>
        </div>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
        {stats.map(([k, v, u]) => (
          <div key={k} className="bg-card px-4 py-3">
            <dt className="eyebrow">{k}</dt>
            <dd className="mt-1 font-mono text-lg"><CountUp instant to={v} suffix={u} /></dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function Optimizer({ result, required }: { result: R; required: number }) {
  const { cmp, hours, nowIdx } = result;
  const today = hours[nowIdx].date;
  const baseDay = cmp.base.idxs.length ? (hours[cmp.base.idxs[0]].date === today ? "today" : "tomorrow") : "";
  const rows: [string, number, number, number, string][] = [
    ["Clock hours", cmp.opt.clockHours, cmp.base.clockHours, 0, ""],
    ["Productive hours", cmp.opt.productive, cmp.base.productive, 1, ""],
    ["Peak WBGT", cmp.opt.peakWbgt, cmp.base.peakWbgt, 1, " °C"],
    ["Average WBGT", cmp.opt.avgWbgt, cmp.base.avgWbgt, 1, " °C"],
    ["Heat dose", cmp.opt.dose, cmp.base.dose, 1, ""],
  ];
  const kpis: [string, number, number, string][] = [
    ["Productive hours lost on a 9–5 shift (of 8)", cmp.hoursLost, 1, " h"],
    ["Peak WBGT avoided", Number.isFinite(cmp.peakAvoided) ? Math.max(0, cmp.peakAvoided) : NaN, 1, " °C"],
    ["Heat dose reduced", cmp.doseReductionPct, 0, "%"],
  ];
  return (
    <Card id="optimizer" className="p-5">
      <p className="eyebrow">Shift optimizer</p>
      <div className="mt-3">
        {cmp.opt.idxs.length === 0 ? (
          <p className="text-lg font-medium">No safe hours in the next 24 h. Postpone outdoor work.</p>
        ) : (
          <>
            <ul className="flex flex-wrap gap-2">
              <AnimatePresence mode="popLayout" initial={false}>
                {cmp.opt.blocks.map((b) => {
                  const l = blockLabel(b, hours, today);
                  return (
                    <motion.li
                      layout
                      key={l}
                      initial={{ opacity: 0, scale: 0.92, y: 4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.12 } }}
                      transition={pop}
                      data-testid="shift-block"
                      className="rounded-lg border border-foreground bg-foreground/[0.04] px-3 py-1.5 font-mono text-lg"
                    >
                      {l}
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
            <p className="mt-3 text-pretty text-sm text-muted">
              {cmp.opt.shortfall
                ? `Heat caps the next 24 h at ${cmp.opt.productive.toFixed(1)} productive hours, short of your ${required}. This is the best available plan.`
                : `Delivers ${cmp.opt.productive.toFixed(1)} productive hours in ${cmp.opt.clockHours} clock hours, using the coolest hours of the next 24 h.`}
            </p>
          </>
        )}
      </div>

      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div className="space-y-5">
          <DayTrack label="HeatShift recommended" hours={hours} shift={cmp.opt} />
          <DayTrack label={`Naive 09:00–17:00 (${baseDay})`} hours={hours} shift={cmp.base} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="eyebrow text-left">
                <th className="pb-2 font-normal">Metric</th>
                <th className="pb-2 text-right font-normal">HeatShift</th>
                <th className="pb-2 text-right font-normal">9–5</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([k, a, b, d, u]) => (
                <tr key={k} className="border-t border-line">
                  <td className="py-2 text-muted">{k}</td>
                  <td className="py-2 text-right font-mono"><CountUp instant to={a} decimals={d} suffix={u} /></td>
                  <td className="py-2 text-right font-mono text-muted"><CountUp instant to={b} decimals={d} suffix={u} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3">
        {kpis.map(([k, v, d, u]) => (
          <div key={k} className="bg-card p-4">
            <dt className="eyebrow">{k}</dt>
            <dd className="mt-1 font-mono text-3xl tracking-tight"><CountUp instant to={v} decimals={d} suffix={u} /></dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted">Heat dose = sum of (WBGT − 25 °C), floored at 0, over each scheduled hour.</p>
    </Card>
  );
}

function Schedule({ result }: { result: R }) {
  const { cmp, hours, nowIdx } = result;
  const today = hours[nowIdx].date;
  return (
    <Card id="schedule" className="p-5">
      <p className="eyebrow mb-4">Recommended schedule, hour by hour</p>
      {cmp.opt.idxs.length === 0 ? (
        <p className="text-sm text-muted">No hours qualify.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="eyebrow text-left">
                {["Time", "Temp", "RH", "WBGT", "Risk", "Work / rest per hour", "Water"].map((c) => (
                  <th key={c} className="pb-2 pr-3 font-normal">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cmp.opt.idxs.map((i, k) => {
                const h = hours[i];
                return (
                  <motion.tr
                    key={i}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(k * 0.02, 0.3), ease: cardEase }}
                    className="border-t border-line transition-colors hover:bg-foreground/[0.03]"
                  >
                    <td className="py-2 pr-3 font-mono">{h.date === today ? "" : "Tmrw "}{p2(h.hour)}:00</td>
                    <td className="py-2 pr-3 font-mono">{h.t.toFixed(0)}°C</td>
                    <td className="py-2 pr-3 font-mono">{h.rh.toFixed(0)}%</td>
                    <td className="py-2 pr-3 font-mono">{h.wbgt.toFixed(1)}</td>
                    <td className="py-2 pr-3">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full" style={{ background: h.band.color }} />
                        {h.band.label}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono">{Math.round(h.fraction * 60)} / {Math.round((1 - h.fraction) * 60)} min</td>
                    <td className="py-2 font-mono">{h.waterMl} ml</td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function Segmented({
  value, onChange, options, testPrefix, labelledBy, ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  testPrefix: string;
  labelledBy: string;
  ariaLabel?: string;
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy || undefined} aria-label={ariaLabel} className="flex rounded-lg border border-line2 bg-surface p-0.5"
      onKeyDown={(e) => {
        const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const i = options.findIndex(([v]) => v === value);
        const nx = options[(i + d + options.length) % options.length][0];
        onChange(nx);
        const g = e.currentTarget;
        requestAnimationFrame(() => (g.querySelector(`[data-testid="${testPrefix + nx}"]`) as HTMLElement | null)?.focus());
      }}
    >
      {options.map(([v, l]) => {
        const on = v === value;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            data-testid={testPrefix + v}
            onClick={() => onChange(v)}
            className={`press relative flex-1 rounded-md px-2 py-1.5 text-sm transition-colors duration-200 ${on ? "text-inverse-fg" : "text-muted hover:text-foreground"}`}
          >
            {on && <motion.span layoutId={`seg-${testPrefix}`} className="absolute inset-0 rounded-md bg-inverse" transition={pop} />}
            <span className="relative">{l}</span>
          </button>
        );
      })}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading forecast">
      <div className="skeleton h-40" />
      <div className="skeleton h-72" />
      <div className="skeleton h-64" />
    </div>
  );
}
