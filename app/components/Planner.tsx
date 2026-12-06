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

/** Numbered editorial section: hairline rule, mono label, content. Rises in once on mount. */
function Section({ n, title, note, aside, children, id, className = "", delay = 0, style }: {
  n: string; title: string; note?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; id?: string; className?: string; delay?: number; style?: React.CSSProperties;
}) {
  return (
    <motion.section
      id={id}
      aria-label={title}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: cardEase, delay }}
      style={style}
      className={`border-t border-line pt-5 sm:pt-6 ${className}`}
    >
      <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-6">
        <div className="min-w-0">
          <h2 className="eyebrow flex items-center gap-2"><span className="text-foreground">{n}</span><span aria-hidden className="h-px w-4 bg-line2" />{title}</h2>
          {note && <p className="mt-2 max-w-prose text-pretty text-sm text-muted">{note}</p>}
        </div>
        {aside}
      </header>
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
      <motion.div className="mb-8 sm:mb-12" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: cardEase }}>
        <p className="eyebrow mb-3">Shift planner</p>
        <h1 className="text-balance text-[clamp(2.25rem,9vw,4.5rem)] font-semibold leading-[0.95] tracking-[-0.045em]">Plan a heat-safe shift</h1>
        <p className="mt-4 max-w-xl text-pretty text-base text-muted sm:text-lg">Hourly WBGT risk, a split-shift plan and a worker alert, straight from the forecast.</p>
      </motion.div>

      {/* Controls */}
      <Section n="00" title="Controls" className="relative z-20" delay={0.05}>
        <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-12">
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
          <div className="md:col-span-2 lg:col-span-4">
            <label htmlFor="hours-slider" className="eyebrow flex items-baseline justify-between">
              <span>Required work hours</span>
              <span className="font-mono text-lg normal-case tracking-normal text-foreground">{required} h</span>
            </label>
            <input id="hours-slider" type="range" min={4} max={10} step={1} value={required} style={{ "--p": `${((required - 4) / 6) * 100}%` } as React.CSSProperties} onChange={(e) => setRequired(+e.target.value)} />
            <div aria-hidden className="-mt-1.5 flex justify-between px-3 font-mono text-[11px] leading-4 text-muted">
              {[4, 5, 6, 7, 8, 9, 10].map((n) => <span key={n} className={`w-3 text-center ${n === required ? "text-foreground" : ""}`}>{n}</span>)}
            </div>
          </div>
          <div className="flex min-h-11 items-center justify-between gap-4 lg:col-span-4">
            <div>
              <span id="acc-label" className="eyebrow block">Acclimatized crew</span>
              <span className="mt-0.5 block text-sm text-muted">Off adds a 2.5 °C safety margin</span>
            </div>
            <button
              id="acclimatized-toggle"
              data-testid="acclimatized-toggle"
              role="switch"
              aria-checked={acclim}
              aria-labelledby="acc-label"
              onClick={() => setAcclim((a) => !a)}
              className={`press relative h-8 w-14 shrink-0 rounded-full border transition-colors duration-200 before:absolute before:-inset-1.5 before:content-[''] ${acclim ? "border-inverse bg-inverse" : "border-line2 bg-surface"}`}
            >
              <motion.span
                initial={false}
                animate={{ x: acclim ? 24 : 0 }}
                transition={pop}
                className={`absolute left-1 top-1 h-6 w-6 rounded-full transition-colors duration-200 ${acclim ? "bg-inverse-fg" : "bg-muted"}`}
              />
            </button>
          </div>
          <div className="lg:col-span-8">
            <span id="scenario-label" className="eyebrow mb-2 block">Scenario</span>
            <Segmented
              labelledBy="scenario-label"
              value={scenario}
              onChange={(v) => pickScenario(v as Scenario)}
              options={[["live", "Live forecast"], ["heatwave", "Heatwave replay"]]}
              testPrefix="scenario-"
              className="sm:max-w-md"
            />
            <AnimatePresence initial={false}>
              {scenario === "heatwave" && (
                <motion.p
                  key="hw"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  className="mt-3 max-w-prose text-pretty text-sm text-muted"
                >
                  Bundled 48 h replay of a Nagpur heatwave day, May 2024 (synthetic, 30 to 46 °C). The city search is paused.
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>
      </Section>

      <div className="mt-10 sm:mt-14" aria-live="polite">
        {load.s === "loading" && <Skeleton />}
        {load.s === "error" && (
          <div role="alert" className="rounded-xl border border-line p-5 sm:p-6">
            <p className="flex items-center gap-2 font-medium"><span aria-hidden className="h-2 w-2 rounded-full bg-extreme" />Could not load the forecast</p>
            <p className="mt-2 max-w-prose text-sm text-muted">{load.msg}. Check your connection and try again, or explore the bundled heatwave replay without a network.</p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <button onClick={() => setTries((t) => t + 1)} className="press btn-primary h-11 rounded-lg px-5 text-sm font-medium">Retry</button>
              <button onClick={() => pickScenario("heatwave")} className="press h-11 rounded-lg border border-line2 px-5 text-sm hover:border-foreground">Open heatwave replay</button>
            </div>
          </div>
        )}
      </div>

      {result && (
        <div className="space-y-10 sm:space-y-14">
          <Now result={result} cityName={cityName} />

          <Section
            n="02"
            id="timeline"
            title="48 h WBGT timeline"
            note="Bar height is WBGT in °C. The bar under each hour marks the recommended hours."
            aside={<Legend />}
            delay={0.08}
          >
            <Timeline eager hours={result.view} nowIdx={result.nowIdx} chosen={new Set(result.cmp.opt.idxs)} />
            <p className="mt-1 font-mono text-[11px] text-muted md:hidden">Swipe to scroll · tap a bar for detail</p>
          </Section>

          <Optimizer result={result} required={required} />
          <Schedule result={result} />

          <Section n="05" id="alert" title="Worker alert" note="One tap to WhatsApp. Workers need no app." aside={<Segmented labelledBy="" ariaLabel="Alert language" value={lang} onChange={(v) => setLang(v as Lang)} options={[["en", "English"], ["hi", "हिन्दी"]]} testPrefix="lang-" className="w-full sm:w-56" />}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.pre
                key={lang}
                lang={lang}
                initial={{ opacity: 0, y: 4, filter: "blur(2px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, filter: "blur(2px)", transition: { duration: 0.1 } }}
                transition={{ duration: 0.2 }}
                className="whitespace-pre-wrap rounded-xl border border-line bg-surface p-4 font-sans text-[15px] leading-relaxed sm:p-5"
              >
                {text}
              </motion.pre>
            </AnimatePresence>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <a
                data-testid="share-whatsapp"
                href={`https://wa.me/?text=${encodeURIComponent(text)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="press btn-primary inline-flex h-12 items-center justify-center rounded-lg px-5 text-sm font-medium sm:h-11"
              >
                Share on WhatsApp
              </a>
              <button data-testid="copy-alert" onClick={copy} className="press inline-flex h-12 items-center justify-center rounded-lg border border-line2 px-5 text-sm hover:border-foreground sm:h-11 sm:min-w-32">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={copied ? "c" : "n"} className="block" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }}>
                    {copied ? "Copied" : "Copy text"}
                  </motion.span>
                </AnimatePresence>
              </button>
            </div>
          </Section>

          <p className="max-w-prose border-t border-line pt-5 text-pretty text-xs leading-relaxed text-muted">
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
    <Section n="01" title="Conditions now" note={<>{cityName} · {p2(h.hour)}:00 local</>} style={{ "--risk": h.band.color } as React.CSSProperties} delay={0.04}>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div>
          <div className="flex items-baseline gap-2 sm:gap-3">
            <span className="risk-text font-mono text-[clamp(4.5rem,24vw,8rem)] font-medium leading-[0.85] tracking-tighter">
              <CountUp to={h.wbgt} decimals={1} />
            </span>
            <span className="font-mono text-base text-muted sm:text-lg">°C WBGT</span>
          </div>
          <span className="mt-4 inline-flex h-8 items-center gap-2 rounded-full border border-line2 px-3 text-sm font-medium">
            <span aria-hidden className="h-2 w-2 rounded-full transition-colors duration-300" style={{ background: h.band.color }} />
            {h.band.label}
          </span>
        </div>
        <div className="w-full min-w-60 max-w-sm flex-1 sm:flex-none">
          <div className="flex items-baseline justify-between font-mono text-sm">
            <span>Work {Math.round(h.fraction * 100)}%</span>
            <span className="text-muted">rest {Math.round((1 - h.fraction) * 100)}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line2">
            <motion.div
              className="h-full w-full origin-left rounded-full"
              style={{ background: h.band.color }}
              initial={false}
              animate={{ scaleX: Math.max(h.fraction, 0.001) }}
              transition={{ duration: 0.45, ease: cardEase }}
            />
          </div>
          <p className="mt-3 font-mono text-sm text-muted">Drink <span className="text-foreground"><CountUp instant to={h.waterMl} /></span> ml/h</p>
        </div>
      </div>
      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
        {stats.map(([k, v, u]) => (
          <div key={k} className="bg-background px-4 py-3 sm:py-4">
            <dt className="eyebrow">{k}</dt>
            <dd className="mt-1 font-mono text-xl tracking-tight"><CountUp instant to={v} suffix={u} /></dd>
          </div>
        ))}
      </dl>
    </Section>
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
    <Section n="03" id="optimizer" title="Shift optimizer">
      <div>
        {cmp.opt.idxs.length === 0 ? (
          <p className="flex items-start gap-3 text-lg font-medium sm:text-xl"><span aria-hidden className="mt-2.5 h-2 w-2 shrink-0 rounded-full bg-extreme" />No safe hours in the next 24 h. Postpone outdoor work.</p>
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
                      className="rounded-lg bg-inverse px-3.5 py-2 font-mono text-xl tracking-tight text-inverse-fg sm:px-4 sm:text-2xl"
                    >
                      {l}
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
            <p className="mt-4 max-w-prose text-pretty text-sm text-muted">
              {cmp.opt.shortfall
                ? `Heat caps the next 24 h at ${cmp.opt.productive.toFixed(1)} productive hours, short of your ${required}. This is the best available plan.`
                : `Delivers ${cmp.opt.productive.toFixed(1)} productive hours in ${cmp.opt.clockHours} clock hours, using the coolest hours of the next 24 h.`}
            </p>
          </>
        )}
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3">
        {kpis.map(([k, v, d, u]) => (
          <div key={k} className="bg-background p-4 last:col-span-2 sm:p-5 md:last:col-span-1">
            <dt className="eyebrow">{k}</dt>
            <dd className="mt-2 font-mono text-4xl font-medium tracking-tighter sm:text-5xl"><CountUp instant to={v} decimals={d} suffix={u} /></dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted">Heat dose = sum of (WBGT − 25 °C), floored at 0, over each scheduled hour.</p>

      <div className="mt-8 grid gap-6 md:grid-cols-2 md:gap-8">
        <DayTrack label="HeatShift recommended" hours={hours} shift={cmp.opt} />
        <DayTrack label={`Naive 09:00–17:00 (${baseDay})`} hours={hours} shift={cmp.base} muted />
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-5">
        {rows.map(([k, a, b, d, u]) => (
          <div key={k} className="bg-background p-4 last:col-span-2 md:last:col-span-1">
            <dt className="eyebrow">{k}</dt>
            <dd className="mt-1.5 font-mono text-2xl tracking-tight"><CountUp instant to={a} decimals={d} suffix={u} /></dd>
            <dd className="mt-0.5 font-mono text-xs text-muted">9–5: <CountUp instant to={b} decimals={d} suffix={u} /></dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function Schedule({ result }: { result: R }) {
  const { cmp, hours, nowIdx } = result;
  const today = hours[nowIdx].date;
  const rows = cmp.opt.idxs.map((i) => hours[i]);
  const time = (h: HourRisk) => `${h.date === today ? "" : "Tmrw "}${p2(h.hour)}:00`;
  return (
    <Section n="04" id="schedule" title="Recommended schedule, hour by hour">
      {rows.length === 0 ? (
        <p className="text-sm text-muted">No hours to schedule. Try a lighter workload or check back after the heat passes.</p>
      ) : (
        <>
          {/* desktop: table */}
          <table className="hidden w-full text-sm md:table">
            <thead>
              <tr className="eyebrow text-left">
                {["Time", "Temp", "RH", "WBGT", "Risk", "Work / rest per hour", "Water"].map((c) => (
                  <th key={c} className="pb-3 pr-3 font-normal">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((h, k) => (
                <motion.tr
                  key={h.i}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(k * 0.02, 0.3), ease: cardEase }}
                  className="border-t border-line transition-colors hover:bg-foreground/[0.03]"
                >
                  <td className="py-2.5 pr-3 font-mono">{time(h)}</td>
                  <td className="py-2.5 pr-3 font-mono">{h.t.toFixed(0)}°C</td>
                  <td className="py-2.5 pr-3 font-mono">{h.rh.toFixed(0)}%</td>
                  <td className="py-2.5 pr-3 font-mono">{h.wbgt.toFixed(1)}</td>
                  <td className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-2">
                      <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: h.band.color }} />
                      {h.band.label}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-mono">{Math.round(h.fraction * 60)} / {Math.round((1 - h.fraction) * 60)} min</td>
                  <td className="py-2.5 font-mono">{h.waterMl} ml</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          {/* mobile: stacked rows */}
          <ul className="md:hidden">
            {rows.map((h, k) => (
              <motion.li
                key={h.i}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(k * 0.02, 0.3), ease: cardEase }}
                className="border-t border-line py-3.5"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-mono text-base">{time(h)}</span>
                  <span className="inline-flex items-center gap-2 text-sm">
                    <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: h.band.color }} />
                    {h.band.label}
                    <span className="font-mono text-base font-medium">{h.wbgt.toFixed(1)}</span>
                  </span>
                </div>
                <div className="mt-1 flex justify-between gap-3 font-mono text-xs text-muted">
                  <span>{h.t.toFixed(0)}°C · RH {h.rh.toFixed(0)}%</span>
                  <span>{Math.round(h.fraction * 60)}/{Math.round((1 - h.fraction) * 60)} min · {h.waterMl} ml</span>
                </div>
              </motion.li>
            ))}
          </ul>
        </>
      )}
    </Section>
  );
}

function Segmented({
  value, onChange, options, testPrefix, labelledBy, ariaLabel, className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  testPrefix: string;
  labelledBy: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy || undefined} aria-label={ariaLabel} className={`flex w-full gap-1 rounded-xl border border-line2 bg-surface p-1 ${className}`}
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
            className={`press relative min-h-10 min-w-0 flex-1 rounded-lg px-2 text-sm font-medium transition-colors duration-200 ${on ? "text-inverse-fg" : "text-muted hover:text-foreground"}`}
          >
            {on && <motion.span layoutId={`seg-${testPrefix}`} className="absolute inset-0 rounded-lg bg-inverse" transition={pop} />}
            <span className="relative">{l}</span>
          </button>
        );
      })}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-10 sm:space-y-14" aria-busy="true" aria-label="Loading forecast">
      <div className="border-t border-line pt-6">
        <div className="skeleton h-3 w-32" />
        <div className="skeleton mt-6 h-24 w-56 sm:h-32" />
        <div className="skeleton mt-8 h-24 w-full" />
      </div>
      <div className="border-t border-line pt-6">
        <div className="skeleton h-3 w-40" />
        <div className="skeleton mt-6 h-56 w-full" />
      </div>
      <div className="border-t border-line pt-6">
        <div className="skeleton h-3 w-28" />
        <div className="skeleton mt-6 h-32 w-full" />
      </div>
    </div>
  );
}
