"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ThinkingOrb } from "thinking-orbs";
import { assess, compare, nowIndex, type Comparison, type HourRisk, type Workload, type Wx } from "@/lib/heat";
import { HEATWAVE, HEATWAVE_CITY, HEATWAVE_NOW_HOUR } from "@/lib/scenario";
import { alertText, blockLabel, type Lang } from "@/lib/alert";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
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
const OPTIMIZE_MS = 600;
const cardCls = "relative overflow-visible border border-line bg-card ring-0 [--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(6)]";
const DOSE_TIP = "Sum of (WBGT − 25 °C), floored at 0, over each scheduled hour. Lower means less heat strain.";

/** Dotted-underline term with an explanatory tooltip. */
function Term({ children, tip }: { children: React.ReactNode; tip: string }) {
  return (
    <Tooltip>
      <TooltipTrigger className="cursor-help rounded-sm [text-transform:inherit] [letter-spacing:inherit] underline decoration-dotted decoration-muted/70 underline-offset-4 transition-colors hover:text-foreground">
        {children}
      </TooltipTrigger>
      <TooltipContent className="max-w-64 text-pretty py-2 leading-snug normal-case tracking-normal">{tip}</TooltipContent>
    </Tooltip>
  );
}

/** One planner section: a bordered card with a numbered header. Rises in once on mount. */
function Section({ n, title, note, aside, corner, children, id, className = "", delay = 0, style }: {
  n: string; title: string; note?: React.ReactNode; aside?: React.ReactNode; corner?: React.ReactNode; children: React.ReactNode; id?: string; className?: string; delay?: number; style?: React.CSSProperties;
}) {
  return (
    <motion.section
      id={id}
      aria-label={title}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: cardEase, delay }}
      style={style}
      className={className}
    >
      <Card className={cardCls}>
        <CardHeader className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <CardTitle role="heading" aria-level={2} className="flex items-baseline gap-2.5 text-base font-semibold tracking-tight">
              <span className="font-mono text-xs font-normal text-muted">{n}</span>
              {title}
            </CardTitle>
            {note && <CardDescription className="mt-1.5 max-w-prose text-pretty text-muted">{note}</CardDescription>}
          </div>
          {aside}
        </CardHeader>
        {corner}
        <CardContent>{children}</CardContent>
      </Card>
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

  // brief "Optimizing shift…" status after an input changes; the result itself is never withheld
  const [optimizing, setOptimizing] = useState(false);
  const optTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const settle = useCallback(() => {
    clearTimeout(optTimer.current);
    setOptimizing(true);
    optTimer.current = setTimeout(() => setOptimizing(false), OPTIMIZE_MS);
  }, []);
  useEffect(() => () => clearTimeout(optTimer.current), []);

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
    settle();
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
    <TooltipProvider delay={150}>
      <div>
        <motion.div className="mb-8 sm:mb-10" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: cardEase }}>
          <p className="eyebrow mb-3">Shift planner</p>
          <h1 className="text-balance text-[clamp(2rem,8vw,3.5rem)] font-semibold leading-none tracking-[-0.04em]">Plan a heat-safe shift</h1>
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
                onChange={(v) => { setWorkload(v as Workload); settle(); }}
                options={[["light", "Light"], ["moderate", "Moderate"], ["heavy", "Heavy"]]}
                testPrefix="workload-"
              />
            </div>
            <div className="md:col-span-2 lg:col-span-4">
              <div className="mb-0.5 flex items-baseline justify-between">
                <span id="hours-label" className="eyebrow">Required work hours</span>
                <span className="font-mono text-base font-medium tabular-nums">{required} h</span>
              </div>
              <Slider
                id="hours-slider"
                min={4}
                max={10}
                step={1}
                value={required}
                thumbLabel="Required work hours"
                onValueChange={(v) => { setRequired(Array.isArray(v) ? v[0] : v); settle(); }}
              />
              <div aria-hidden className="-mt-1.5 flex justify-between font-mono text-[11px] leading-4 text-muted">
                {[4, 5, 6, 7, 8, 9, 10].map((n) => <span key={n} className={cn("w-6 text-center transition-colors duration-150", n === required && "text-foreground")}>{n}</span>)}
              </div>
            </div>

            <Separator className="md:col-span-2 lg:col-span-12" />

            <div className="flex min-h-11 items-center justify-between gap-4 lg:col-span-4">
              <div>
                <label htmlFor="acclimatized-toggle" id="acc-label" className="eyebrow block cursor-pointer">Acclimatized crew</label>
                <span className="mt-1 block text-sm text-muted">Off adds a 2.5 °C safety margin</span>
              </div>
              <Switch
                nativeButton
                render={<button type="button" />}
                id="acclimatized-toggle"
                data-testid="acclimatized-toggle"
                aria-labelledby="acc-label"
                checked={acclim}
                onCheckedChange={(v) => { setAcclim(v); settle(); }}
              />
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

        <div className="mt-4 sm:mt-6" aria-live="polite">
          {load.s === "loading" && <LoadingForecast />}
          {load.s === "error" && (
            <Card role="alert" className={cardCls}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-semibold"><span aria-hidden className="h-2 w-2 rounded-full bg-extreme" />Could not load the forecast</CardTitle>
                <CardDescription className="max-w-prose text-pretty text-muted">{load.msg}. Check your connection and try again, or explore the bundled heatwave replay without a network.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 sm:flex-row">
                <Button onClick={() => setTries((t) => t + 1)} className="press h-12 px-5 sm:h-11">Retry</Button>
                <Button variant="outline" onClick={() => pickScenario("heatwave")} className="press h-12 px-5 sm:h-11">Open heatwave replay</Button>
              </CardContent>
            </Card>
          )}
        </div>

        {result && (
          <div className="space-y-4 sm:space-y-6">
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

            <Optimizer result={result} required={required} optimizing={optimizing} />
            <Schedule result={result} />

            <Section
              n="05"
              id="alert"
              title="Worker alert"
              note="One tap to WhatsApp. Workers need no app."
              aside={<Segmented ariaLabel="Alert language" value={lang} onChange={(v) => setLang(v as Lang)} options={[["en", "English"], ["hi", "हिन्दी"]]} testPrefix="lang-" className="w-full sm:w-56" />}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.pre
                  key={lang}
                  lang={lang}
                  initial={{ opacity: 0, y: 4, filter: "blur(2px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, filter: "blur(2px)", transition: { duration: 0.1 } }}
                  transition={{ duration: 0.2 }}
                  className="whitespace-pre-wrap rounded-lg border border-line bg-surface p-4 font-sans text-[15px] leading-relaxed sm:p-5"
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
                  className={cn(buttonVariants(), "press h-12 px-5 sm:h-11")}
                >
                  Share on WhatsApp
                </a>
                <Button data-testid="copy-alert" variant="outline" onClick={copy} className="press h-12 px-5 sm:h-11 sm:min-w-32">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span key={copied ? "c" : "n"} className="block" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }}>
                      {copied ? "Copied" : "Copy text"}
                    </motion.span>
                  </AnimatePresence>
                </Button>
              </div>
            </Section>

            <p className="max-w-prose pt-2 text-pretty text-xs leading-relaxed text-muted">
              Approximate model, not a medical device. WBGT is estimated from forecast temperature, humidity, wind and solar radiation using the Stull
              wet-bulb formula and an empirical globe-temperature approximation; limits follow ACGIH TLVs. Follow your site safety officer and local law.
              Weather data: Open-Meteo.
            </p>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}

type R = { hours: HourRisk[]; nowIdx: number; view: HourRisk[]; cmp: Comparison };

function RiskBadge({ h, className }: { h: HourRisk; className?: string }) {
  return (
    <Badge variant="outline" className={cn("h-6 gap-1.5 px-2.5 text-xs font-medium", className)}>
      <span aria-hidden className="size-2 rounded-full transition-colors duration-300" style={{ background: h.band.color }} />
      {h.band.label}
    </Badge>
  );
}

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
            <span className="risk-text font-mono text-[clamp(4rem,22vw,7rem)] font-medium leading-[0.85] tracking-tighter">
              <CountUp to={h.wbgt} decimals={1} />
            </span>
            <span className="font-mono text-base text-muted sm:text-lg">
              °C <Term tip="Wet-bulb globe temperature: one number combining air temperature, humidity, wind and sun. Work limits follow ACGIH TLVs.">WBGT</Term>
            </span>
          </div>
          <RiskBadge h={h} className="mt-4 h-8 px-3 text-sm" />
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
      <dl className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {stats.map(([k, v, u]) => (
          <div key={k} className="rounded-lg bg-surface px-4 py-3">
            <dt className="eyebrow">{k}</dt>
            <dd className="mt-1 font-mono text-xl tracking-tight"><CountUp instant to={v} suffix={u} /></dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function Optimizer({ result, required, optimizing }: { result: R; required: number; optimizing: boolean }) {
  const { cmp, hours, nowIdx } = result;
  const today = hours[nowIdx].date;
  const baseDay = cmp.base.idxs.length ? (hours[cmp.base.idxs[0]].date === today ? "today" : "tomorrow") : "";
  const dose = <Term tip={DOSE_TIP}>Heat dose</Term>;
  const rows: [React.ReactNode, number, number, number, string][] = [
    ["Clock hours", cmp.opt.clockHours, cmp.base.clockHours, 0, ""],
    [<Term key="p" tip="Clock hours weighted by the work share the heat allows: 60 minutes at 50% work counts as 0.5.">Productive hours</Term>, cmp.opt.productive, cmp.base.productive, 1, ""],
    ["Peak WBGT", cmp.opt.peakWbgt, cmp.base.peakWbgt, 1, " °C"],
    ["Average WBGT", cmp.opt.avgWbgt, cmp.base.avgWbgt, 1, " °C"],
    [dose, cmp.opt.dose, cmp.base.dose, 1, ""],
  ];
  const kpis: [React.ReactNode, number, number, string][] = [
    ["Productive hours lost on a 9–5 shift (of 8)", cmp.hoursLost, 1, " h"],
    ["Peak WBGT avoided", Number.isFinite(cmp.peakAvoided) ? Math.max(0, cmp.peakAvoided) : NaN, 1, " °C"],
    [<>{dose} reduced</>, cmp.doseReductionPct, 0, "%"],
  ];
  return (
    <Section
      n="03"
      id="optimizer"
      title="Shift optimizer"
      corner={
        <AnimatePresence>
          {optimizing && (
            <motion.div
              role="status"
              className="absolute right-(--card-spacing) top-(--card-spacing) flex h-6 items-center gap-2 text-xs text-muted"
              initial={{ opacity: 0, y: -2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ duration: 0.15, ease: cardEase }}
            >
              <ThinkingOrb state="solving" size={20} aria-label="Optimizing shift" />
              <span className="hidden sm:inline">Optimizing shift…</span>
            </motion.div>
          )}
        </AnimatePresence>
      }
    >
      <div className={cn("space-y-6 transition-opacity duration-150 ease-out", optimizing && "opacity-60")}>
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

        <dl className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3">
          {kpis.map(([k, v, d, u], i) => (
            <div key={i} className="rounded-lg bg-surface p-4 last:col-span-2 sm:p-5 md:last:col-span-1">
              <dt className="eyebrow">{k}</dt>
              <dd className="mt-2 font-mono text-4xl font-medium tracking-tighter sm:text-5xl"><CountUp instant to={v} decimals={d} suffix={u} /></dd>
            </div>
          ))}
        </dl>

        <div className="grid gap-6 md:grid-cols-2 md:gap-8">
          <DayTrack label="HeatShift recommended" hours={hours} shift={cmp.opt} />
          <DayTrack label={`Naive 09:00–17:00 (${baseDay})`} hours={hours} shift={cmp.base} muted />
        </div>

        <Separator />

        <dl className="grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-5">
          {rows.map(([k, a, b, d, u], i) => (
            <div key={i} className="last:col-span-2 md:last:col-span-1">
              <dt className="eyebrow">{k}</dt>
              <dd className="mt-1.5 font-mono text-2xl tracking-tight"><CountUp instant to={a} decimals={d} suffix={u} /></dd>
              <dd className="mt-0.5 font-mono text-xs text-muted">9–5: <CountUp instant to={b} decimals={d} suffix={u} /></dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}

const MotionRow = motion.create(TableRow);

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
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {["Time", "Temp", "RH", "WBGT", "Risk", "Work / rest per hour", "Water"].map((c) => (
                    <TableHead key={c} className="eyebrow h-9 px-3 font-normal first:pl-0 last:pr-0">{c}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((h, k) => (
                  <MotionRow
                    key={h.i}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(k * 0.02, 0.3), ease: cardEase }}
                  >
                    <TableCell className="py-2.5 pl-0 pr-3 font-mono">{time(h)}</TableCell>
                    <TableCell className="px-3 py-2.5 font-mono">{h.t.toFixed(0)}°C</TableCell>
                    <TableCell className="px-3 py-2.5 font-mono">{h.rh.toFixed(0)}%</TableCell>
                    <TableCell className="px-3 py-2.5 font-mono font-medium">{h.wbgt.toFixed(1)}</TableCell>
                    <TableCell className="px-3 py-2.5"><RiskBadge h={h} /></TableCell>
                    <TableCell className="px-3 py-2.5 font-mono">{Math.round(h.fraction * 60)} / {Math.round((1 - h.fraction) * 60)} min</TableCell>
                    <TableCell className="py-2.5 pl-3 pr-0 font-mono">{h.waterMl} ml</TableCell>
                  </MotionRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {/* mobile: stacked rows */}
          <ul className="-mt-2 md:hidden">
            {rows.map((h, k) => (
              <motion.li
                key={h.i}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(k * 0.02, 0.3), ease: cardEase }}
                className="border-b border-line py-3.5 last:border-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-base">{time(h)}</span>
                  <span className="inline-flex items-center gap-2">
                    <RiskBadge h={h} />
                    <span className="font-mono text-base font-medium">{h.wbgt.toFixed(1)}</span>
                  </span>
                </div>
                <div className="mt-1.5 flex justify-between gap-3 font-mono text-xs text-muted">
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

/** Single-choice segmented control on shadcn ToggleGroup, with a sliding selected pill. */
function Segmented({
  value, onChange, options, testPrefix, labelledBy, ariaLabel, className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  testPrefix: string;
  labelledBy?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(v) => { if (v[0]) onChange(v[0]); }}
      aria-labelledby={labelledBy}
      aria-label={ariaLabel}
      spacing={1}
      className={cn("w-full rounded-lg border border-line2 bg-surface p-1", className)}
    >
      {options.map(([v, l]) => {
        const on = v === value;
        return (
          <ToggleGroupItem
            key={v}
            value={v}
            data-testid={testPrefix + v}
            className={cn(
              "press relative h-11 min-w-0 flex-1 px-2 transition-colors duration-200 hover:bg-transparent aria-pressed:bg-transparent",
              on ? "text-inverse-fg hover:text-inverse-fg" : "text-muted hover:text-foreground",
            )}
          >
            {on && <motion.span layoutId={`seg-${testPrefix}`} className="absolute inset-0 rounded-md bg-inverse" transition={pop} />}
            <span className="relative truncate">{l}</span>
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}

function LoadingForecast() {
  return (
    <div className="space-y-4 sm:space-y-6" aria-busy="true">
      <Card className={cardCls}>
        <CardContent className="flex flex-col items-center gap-3 py-6 text-center sm:py-8">
          <ThinkingOrb state="searching" size={64} aria-label="Reading the forecast" />
          <p role="status" className="text-sm text-muted">Reading the forecast…</p>
        </CardContent>
      </Card>
      <Card className={cardCls}>
        <CardContent className="space-y-4">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-20 w-48 sm:h-28" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}
          </div>
        </CardContent>
      </Card>
      <Card className={cardCls}>
        <CardContent className="space-y-4">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-44 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
