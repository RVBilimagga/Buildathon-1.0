import Link from "next/link";
import { Nav, Footer } from "@/components/Nav";
import { CountUp } from "@/components/CountUp";
import { assess, compare, globeTemp, wetBulb, BANDS, type BandKey } from "@/lib/heat";
import { alertText } from "@/lib/alert";
import { HEATWAVE, HEATWAVE_NOW_HOUR, HEATWAVE_CITY } from "@/lib/scenario";
import { Story, type Pt } from "@/components/landing/Story";
import { Rise } from "@/components/landing/Rise";
import "@/components/landing/landing.css";

// Heavy work, acclimatized crew, 8 productive hours needed, on the replayed Nagpur heatwave. Every number below comes from lib/heat.ts.
const hours = assess(HEATWAVE, "heavy", true);
const cmp = compare(hours, HEATWAVE_NOW_HOUR, 8);
const chosen = new Set(cmp.opt.idxs);
const baseSet = new Set(cmp.base.idxs);
const pad = (n: number) => String(n % 24).padStart(2, "0");
const f1 = (n: number) => n.toFixed(1);

const pts: Pt[] = hours.slice(0, 30).map((h) => ({
  hour: h.hour, wbgt: h.wbgt, t: h.t, color: h.band.color, frac: h.fraction, base: baseSet.has(h.i), chosen: chosen.has(h.i),
}));
const day1 = hours.slice(0, 24);
const peakAir = day1.reduce((a, h) => (h.t > a.t ? h : a));
const peakW = day1.reduce((a, h) => (h.wbgt > a.wbgt ? h : a));
const stopBase = cmp.base.idxs.filter((i) => hours[i].fraction === 0);
const stopFrom = Math.min(...stopBase), stopTo = Math.max(...stopBase) + 1;
const prod = (n: number) => (Math.round(n * 100) / 100).toString();
const dosePct = Math.round(cmp.doseReductionPct);
const optBlocks = cmp.opt.blocks.map((b) => `${pad(hours[b.start].hour)}:00–${pad(hours[b.end].hour + 1)}:00${hours[b.start].date === hours[0].date ? "" : " next day"}`);

const zones = [
  { lo: 0, hi: 26, key: "safe", label: "100%" },
  { lo: 26, hi: 27.5, key: "caution", label: "75%" },
  { lo: 27.5, hi: 29, key: "high", label: "50%" },
  { lo: 29, hi: 30.5, key: "extreme", label: "25%" },
  { lo: 30.5, hi: 99, key: "stop", label: "0%" },
].map((z) => ({ ...z, color: BANDS[z.key as BandKey].color }));

const summary = `Bar chart of WBGT heat stress for each hour from 00:00 on 28 May to 05:00 on 29 May in the Nagpur heatwave replay. Heat stress peaks at ${f1(peakW.wbgt)} °C at ${pad(peakW.hour)}:00. A 09:00 to 17:00 shift yields ${prod(cmp.base.productive)} productive hours. The recommended split shift (${optBlocks.join(", ")}) yields ${prod(cmp.opt.productive)}.`;

const alertHi = alertText(cmp.opt, hours, HEATWAVE_NOW_HOUR, HEATWAVE_CITY.name, "hi");

const steps = [
  {
    kicker: "The raw day",
    title: "The day, hour by hour",
    body: (
      <p>
        Air temperature never drops below 30 °C, even at night, then reaches <strong>{f1(peakAir.t)} °C at {pad(peakAir.hour)}:00</strong>. Add humidity, wind and sun and the heat stress index, WBGT, peaks at <strong>{f1(peakW.wbgt)} °C at {pad(peakW.hour)}:00</strong>. The colour key on the right axis is the share of each hour a heavy-duty crew may work.
      </p>
    ),
  },
  {
    kicker: "The usual shift",
    title: "09:00 to 17:00 lands on the worst hours",
    body: (
      <p>
        {stopBase.length} of its 8 hours sit above the 25% limit: <strong>stop work</strong>. Across the whole shift the model allows {prod(cmp.base.productive)} productive hours of the 8 the job needs. Peak exposure: WBGT {f1(cmp.base.peakWbgt)} °C.
      </p>
    ),
  },
  {
    kicker: "The HeatShift plan",
    title: "Same job, moved to the hours that can carry it",
    body: (
      <>
        <p>
          <strong>{optBlocks.slice(0, -1).join(", ")} and {optBlocks[optBlocks.length - 1]}</strong>: 8 clock hours, <strong>{prod(cmp.opt.productive)} productive</strong>. Heat dose, the WBGT degrees above 25 summed over scheduled hours, falls from {f1(cmp.base.dose)} to {f1(cmp.opt.dose)} °C·h.
        </p>
        <p className="mt-3">
          This day does not contain 8 productive hours between 05:00 and 20:00. HeatShift shows the shortfall instead of padding the plan.
        </p>
      </>
    ),
  },
  {
    kicker: "The message",
    title: "The crew gets it in Hindi, on WhatsApp",
    body: (
      <>
        <p>One tap from the planner. No app, no login for workers.</p>
        <div className="mt-5 border border-line2 bg-card">
          <div className="border-b border-line px-4 py-2 font-mono text-[11px] text-muted">Worker alert · हिन्दी</div>
          <p lang="hi" className="whitespace-pre-line px-4 py-3 text-[14px] leading-relaxed text-foreground">{alertHi}</p>
        </div>
      </>
    ),
  },
];

const facts = [
  { who: "India", v: 5.8, d: 1, s: "%", t: "of working hours lost to heat stress by 2030" },
  { who: "India", v: 34, d: 0, s: "M", t: "full-time jobs' worth of hours lost" },
  { who: "World", v: 2.2, d: 1, s: "%", t: "of working hours lost to heat stress by 2030" },
  { who: "World", v: 80, d: 0, s: "M", t: "full-time jobs' worth of hours lost" },
];

// ACGIH TLV, acclimatized, WBGT °C. Mirrors lib/heat.ts.
const TLV: { share: string; key: BandKey; v: [string, string, string] }[] = [
  { share: "100%", key: "safe", v: ["31.0", "28.0", "26.0"] },
  { share: "75%", key: "caution", v: ["31.0", "29.0", "27.5"] },
  { share: "50%", key: "high", v: ["32.0", "30.0", "29.0"] },
  { share: "25%", key: "extreme", v: ["32.5", "31.5", "30.5"] },
  { share: "0%", key: "stop", v: ["above", "above", "above"] },
];

const ex = hours[13];
const exTw = wetBulb(ex.t, ex.rh), exTg = globeTemp(ex.t, ex.wind, ex.sr);

const shell = "mx-auto max-w-[1100px] px-5 sm:px-8";
const h2 = "text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-5xl";
const label = "font-mono text-[11px] uppercase tracking-[0.08em] text-muted";
const btnP = "press inline-flex h-12 items-center bg-inverse px-6 text-[15px] font-medium text-inverse-fg hover:opacity-90";
const btnS = "lp-link press inline-flex h-12 items-center text-[15px] font-medium underline decoration-line2 underline-offset-[6px] hover:decoration-foreground";

function Ctas() {
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
      <Link href="/plan" className={btnP}>Plan a shift</Link>
      <Link href="/plan?scenario=heatwave" className={btnS}>
        Replay the heatwave day&nbsp;<span aria-hidden className="lp-link-arrow">→</span>
      </Link>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <section id="hero" className={`${shell} pt-10 sm:pt-16`}>
          <Rise>
            <p className="flex flex-wrap gap-x-5 gap-y-1 border-t border-foreground pt-3 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
              <span className="text-foreground">{HEATWAVE_CITY.name}, India</span>
              <span>Heatwave replay, 28 May 2024 (modelled data)</span>
              <span>Heavy work · acclimatized crew</span>
            </p>
          </Rise>
          <Rise delay={0.05}>
            <h1 className="mt-8 max-w-[15ch] text-balance text-[clamp(44px,8.4vw,104px)] font-semibold leading-[0.95] tracking-[-0.035em] sm:mt-12">
              A {Math.round(peakAir.t)}&nbsp;°C day has {prod(cmp.opt.productive)} productive hours. They are not 9&nbsp;to&nbsp;5.
            </h1>
          </Rise>
          <div className="mt-10 grid gap-8 sm:mt-14 lg:grid-cols-12">
            <Rise delay={0.1} className="lg:col-span-5">
              <p className="max-w-[44ch] text-lg leading-relaxed text-muted">
                On the replayed heatwave, a 09:00 to 17:00 shift for heavy outdoor work yields <span className="text-foreground">{prod(cmp.base.productive)} productive hours</span>. HeatShift reads the hourly forecast, scores every hour for heat stress, and moves the work to the hours that can carry it.
              </p>
            </Rise>
            <Rise delay={0.15} className="lg:col-span-6 lg:col-start-7 lg:self-end">
              <Ctas />
            </Rise>
          </div>
          <Rise delay={0.2} className="mt-14 sm:mt-20">
            <div role="img" aria-label="Heat strip: 48 hourly columns of the replay, coloured by work share allowed" className="flex h-12 gap-[2px] sm:h-16">
              {hours.slice(0, 48).map((h) => (
                <span key={h.i} className="flex-1" style={{ background: h.band.color }} />
              ))}
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] text-muted sm:text-[11px]">
              {["00", "06", "12", "18", "00", "06", "12", "18", "24"].map((t, i) => <span key={i}>{t}</span>)}
            </div>
            <p className="mt-3 max-w-[60ch] font-mono text-[11px] leading-relaxed text-muted">
              Two days, one column per hour. Green: full work. Purple: stop. Scroll for the same data as a chart.
            </p>
          </Rise>
        </section>

        <section id="story" className={`${shell} mt-28 sm:mt-40`}>
          <div className="border-t border-line pt-4">
            <p className={label}>The replay</p>
          </div>
          <Story
            pts={pts}
            steps={steps}
            summary={summary}
            baseProd={`${prod(cmp.base.productive)} productive hours`}
            stopLabel={`${pad(hours[stopFrom].hour)}:00–${pad(hours[stopTo - 1].hour + 1)}:00 · work must stop`}
            optProd={`${prod(cmp.opt.productive)} productive hours`}
            doseLine={`heat dose −${dosePct}% · ${f1(cmp.base.dose)} → ${f1(cmp.opt.dose)} °C·h`}
            dateLabels={["28 May", "29 May"]}
            zones={zones}
          />
        </section>

        <section id="stats" className={`${shell} mt-24 sm:mt-32`}>
          <div className="border-t border-foreground pt-4">
            <p className={label}>Why it matters</p>
          </div>
          <dl className="mt-8 grid grid-cols-2 border-b border-line lg:grid-cols-4">
            {facts.map((f, i) => (
              <Rise key={i} delay={i * 0.05} className={`border-line py-6 pr-4 ${i % 2 ? "border-l pl-4 sm:pl-6" : ""} ${i >= 2 ? "border-t lg:border-t-0" : ""} lg:border-l lg:pl-6 lg:first:border-l-0 lg:first:pl-0`}>
                <dt className={label}>{f.who}</dt>
                <dd className="m-0">
                  <CountUp to={f.v} decimals={f.d} suffix={f.s} className="mt-3 block text-5xl font-semibold tracking-[-0.03em] sm:text-6xl" />
                  <span className="mt-3 block max-w-[24ch] text-sm leading-snug text-muted">{f.t}</span>
                </dd>
              </Rise>
            ))}
          </dl>
          <p className="mt-4 font-mono text-[11px] text-muted">Source: ILO, Working on a Warmer Planet (2019).</p>
        </section>

        <section id="how" className={`${shell} mt-28 scroll-mt-20 sm:mt-40`}>
          <div className="border-t border-foreground pt-4">
            <p className={label}>Method</p>
          </div>
          <div className="mt-8 grid gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-5">
              <h2 className={h2}>How it is computed</h2>
              <p className="mt-6 max-w-[46ch] leading-relaxed text-muted">
                Hourly temperature, humidity, wind and solar radiation come from Open-Meteo, a free forecast API. Each hour becomes a wet-bulb globe temperature (WBGT), the occupational heat-stress index. WBGT is then looked up in the ACGIH threshold limit table for the chosen workload, which gives the share of the hour a crew can work.
              </p>
              <p className="mt-4 max-w-[46ch] leading-relaxed text-muted">
                The optimizer takes the next 24 hours between 05:00 and 20:00, ranks hours by work share and then by lower WBGT, and picks until the requested productive hours are met. Hours with a work share of zero are never scheduled.
              </p>
              <p className="mt-6 max-w-[46ch] border-l-2 border-foreground pl-4 text-[15px] leading-relaxed">
                An approximation, not a medical device. Globe temperature is estimated from sun and wind, not measured. Treat the plan as planning support and follow your site safety officer.
              </p>
            </div>
            <div className="min-w-0 lg:col-span-7">
              <pre className="overflow-x-auto border border-line2 bg-surface p-5 font-mono text-[12px] leading-[1.75] text-foreground sm:text-[13px]">{`Tw   = T·atan(0.151977·√(RH + 8.313659)) + atan(T + RH)
       − atan(RH − 1.676331)
       + 0.00391838·RH^1.5·atan(0.023101·RH) − 4.686035
                                         Stull (2011) wet bulb
Tg   = T + max(0, 0.0175·SR − 1.2·√wind_m/s)
                                         globe, approximation
WBGT = 0.7·Tw + 0.2·Tg + 0.1·T           outdoor, sun load`}</pre>
              <p className="mt-3 font-mono text-[11px] leading-relaxed text-muted">
                Worked example, replay {pad(ex.hour)}:00: T {f1(ex.t)} °C, RH {ex.rh}%, wind {f1(ex.wind)} km/h, SR {ex.sr} W/m² gives Tw {f1(exTw)}, Tg {f1(exTg)}, WBGT {f1(ex.wbgt)} °C.
              </p>

              <table className="mt-10 w-full border-collapse font-mono text-[12px] sm:text-[13px]">
                <caption className="pb-3 text-left text-[11px] text-muted">
                  ACGIH TLV, max WBGT (°C) for a share of each hour worked. Acclimatized; subtract 2.5 °C if not.
                </caption>
                <thead>
                  <tr className="border-b border-line2 text-left text-muted">
                    <th scope="col" className="py-2 pr-3 font-normal">Work share</th>
                    <th scope="col" className="py-2 pr-3 font-normal">Light</th>
                    <th scope="col" className="py-2 pr-3 font-normal">Moderate</th>
                    <th scope="col" className="py-2 font-normal text-foreground">Heavy</th>
                  </tr>
                </thead>
                <tbody>
                  {TLV.map((r) => (
                    <tr key={r.share} className="border-b border-line">
                      <th scope="row" className="py-0 pr-3 text-left font-normal">
                        <span className="flex items-center gap-2 py-2">
                          <span aria-hidden className="h-2.5 w-2.5" style={{ background: BANDS[r.key].color }} />
                          {r.share} <span className="text-muted">{BANDS[r.key].label}</span>
                        </span>
                      </th>
                      {r.v.map((v, c) => (
                        <td key={c} className="py-2 pr-3 tabular-nums" style={{ background: `color-mix(in srgb, ${BANDS[r.key].color} ${c === 2 ? 26 : 10}%, transparent)`, paddingLeft: 8 }}>
                          {v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 font-mono text-[11px] text-muted">The chart above uses the Heavy column.</p>
            </div>
          </div>
        </section>

        <section id="who" className={`${shell} mt-28 scroll-mt-20 sm:mt-40`}>
          <div className="border-t border-foreground pt-4">
            <p className={label}>Who it is for</p>
          </div>
          <Rise>
            <p className="mt-8 max-w-[24ch] text-balance text-[clamp(30px,4.6vw,56px)] font-semibold leading-[1.1] tracking-[-0.03em] sm:max-w-[30ch]">
              Construction crews, delivery riders, farm workers, street vendors, traffic police and sanitation crews, and the supervisors who set their hours.
            </p>
          </Rise>
          <p className="mt-6 max-w-[52ch] leading-relaxed text-muted">
            Supervisors plan in the browser. Workers receive a plain WhatsApp message in English or Hindi.
          </p>
        </section>

        <section id="cta" className={`${shell} mt-28 sm:mt-40`}>
          <div className="border-t border-foreground pt-10 sm:pt-14">
            <Rise>
              <h2 className="max-w-[18ch] text-balance text-[clamp(36px,6vw,72px)] font-semibold leading-[1] tracking-[-0.035em]">
                Tomorrow&rsquo;s hottest hour is already in the forecast.
              </h2>
            </Rise>
            <Rise delay={0.08} className="mt-10">
              <Ctas />
            </Rise>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
