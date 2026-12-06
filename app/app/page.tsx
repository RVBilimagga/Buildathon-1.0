import Link from "next/link";
import { Nav, Footer } from "@/components/Nav";
import { CountUp } from "@/components/CountUp";
import { assess, compare, globeTemp, wetBulb, BANDS, type BandKey } from "@/lib/heat";
import { alertText } from "@/lib/alert";
import { HEATWAVE, HEATWAVE_NOW_HOUR, HEATWAVE_CITY } from "@/lib/scenario";
import { Story, type Pt } from "@/components/landing/Story";
import { Rise } from "@/components/landing/Rise";
import { HeatStrip } from "@/components/landing/HeatStrip";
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
    title: "The day, hour by hour",
    body: (
      <p>
        Air temperature never drops below 30 °C, even at night, and reaches <strong>{f1(peakAir.t)} °C at {pad(peakAir.hour)}:00</strong>. Add humidity, wind and sun and the heat stress index, WBGT, peaks at <strong>{f1(peakW.wbgt)} °C at {pad(peakW.hour)}:00</strong>. The colour key on the right axis is the share of each hour a heavy-duty crew may work.
      </p>
    ),
  },
  {
    title: "09:00 to 17:00 lands on the worst hours",
    body: (
      <p>
        {stopBase.length} of its 8 hours sit above the 25% limit: <strong>stop work</strong>. Over the whole shift the model allows <span className="lp-num">{prod(cmp.base.productive)}</span> productive hours of the 8 the job needs. Peak exposure: WBGT <span className="lp-num">{f1(cmp.base.peakWbgt)}</span> °C.
      </p>
    ),
  },
  {
    title: "Same job, moved to the hours that can carry it",
    body: (
      <>
        <p>
          <strong>{optBlocks.slice(0, -1).join(", ")} and {optBlocks[optBlocks.length - 1]}</strong>: 8 clock hours, <strong className="lp-num">{prod(cmp.opt.productive)} productive</strong>. Heat dose, the WBGT degrees above 25 summed over scheduled hours, falls from <span className="lp-num">{f1(cmp.base.dose)}</span> to <span className="lp-num">{f1(cmp.opt.dose)}</span> °C·h.
        </p>
        <p className="mt-3">
          This day has no 8 productive hours between 05:00 and 20:00. HeatShift shows the shortfall instead of padding the plan.
        </p>
      </>
    ),
  },
  {
    title: "The crew gets it in Hindi, on WhatsApp",
    body: (
      <>
        <p>One tap from the planner. No app, no login for workers.</p>
        <div className="mt-5 border border-line2 bg-card">
          <div className="border-b border-line px-4 py-2 font-mono text-[12px] text-muted">Worker alert · हिन्दी</div>
          <p lang="hi" className="whitespace-pre-line px-4 py-3 text-[15px] leading-relaxed text-foreground">{alertHi}</p>
        </div>
      </>
    ),
  },
];

const facts = [
  { who: "India", v: 5.8, d: 1, s: "%", t: "of working hours lost to heat stress by 2030" },
  { who: "India", v: 34, d: 0, s: "M", t: "full-time jobs' worth of hours lost by 2030" },
  { who: "World", v: 2.2, d: 1, s: "%", t: "of working hours lost to heat stress by 2030" },
  { who: "World", v: 80, d: 0, s: "M", t: "full-time jobs' worth of hours lost by 2030" },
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

// 8px rhythm: section gaps 96 / 160, intra-section 32 / 48.
const shell = "mx-auto max-w-[1100px] pl-[max(20px,env(safe-area-inset-left))] pr-[max(20px,env(safe-area-inset-right))]";
const h2 = "text-balance text-[clamp(32px,9vw,48px)] font-semibold leading-[1.08] tracking-[-0.03em]";
const label = "font-mono text-[12px] text-muted";
const btnP = "press inline-flex h-12 min-w-[44px] items-center justify-center bg-inverse px-6 text-[15px] font-medium text-inverse-fg hover:opacity-90 max-sm:w-full";
const btnS = "lp-link press inline-flex h-12 items-center text-[15px] font-medium underline decoration-line2 underline-offset-[6px] hover:decoration-foreground max-sm:justify-center";

function Ctas() {
  return (
    <div className="flex flex-col gap-y-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-8">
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
        <section id="hero" className={`${shell} pt-8 sm:pt-16`}>
          <Rise>
            <ul className="m-0 grid list-none gap-y-1 border-t border-foreground pt-3 font-mono text-[12px] leading-[18px] text-muted sm:flex sm:flex-wrap sm:gap-x-6">
              <li className="text-foreground">{HEATWAVE_CITY.name}, India</li>
              <li>Heatwave replay, 28 May 2024 (modelled data)</li>
              <li>Heavy work, acclimatized crew</li>
            </ul>
          </Rise>
          <Rise delay={0.05}>
            <h1 className="mt-8 max-w-[15ch] text-balance text-[clamp(40px,10.6vw,96px)] font-semibold leading-[0.96] tracking-[-0.035em] sm:mt-12">
              A {Math.round(peakAir.t)}&nbsp;°C day has {prod(cmp.opt.productive)} productive hours. They are not 9&nbsp;to&nbsp;5.
            </h1>
          </Rise>
          <div className="mt-8 grid gap-8 sm:mt-14 lg:grid-cols-12">
            <Rise delay={0.1} className="lg:col-span-5">
              <p className="max-w-[44ch] text-[17px] leading-[1.6] text-muted sm:text-lg">
                On the replayed heatwave, a 09:00 to 17:00 shift for heavy outdoor work yields <span className="lp-num text-foreground">{prod(cmp.base.productive)} productive hours</span>. HeatShift scores every forecast hour for heat stress and moves the work to the hours that can carry it.
              </p>
            </Rise>
            <Rise delay={0.15} className="lg:col-span-6 lg:col-start-7 lg:self-end">
              <Ctas />
            </Rise>
          </div>
          <div className="mt-12 sm:mt-20">
            <HeatStrip colors={hours.slice(0, 48).map((h) => h.band.color)} />
            <div aria-hidden className="mt-2 flex justify-between font-mono text-[11px] tabular-nums text-muted">
              {["00", "06", "12", "18", "00", "06", "12", "18", "24"].map((t, i) => <span key={i}>{t}</span>)}
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[12px] leading-[18px] text-muted">
              <span>Work share allowed, one column per hour over two days</span>
              <span className="flex items-center gap-3">
                {zones.map((z) => (
                  <span key={z.key} className="flex items-center gap-1.5 tabular-nums">
                    <span aria-hidden className="lp-swatch h-2 w-2" style={{ background: z.color }} />
                    {z.label}
                  </span>
                ))}
              </span>
            </p>
          </div>
        </section>

        <section id="story" className={`${shell} mt-24 sm:mt-40`} aria-labelledby="story-h">
          <div className="border-t border-line pt-4">
            <h2 id="story-h" className={`${label} font-normal`}>The replay</h2>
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

        <section id="stats" className={`${shell} mt-24 sm:mt-32`} aria-labelledby="stats-h">
          <div className="border-t border-foreground pt-4">
            <h2 id="stats-h" className={`${label} font-normal`}>Why it matters</h2>
          </div>
          <dl className="mt-8 grid grid-cols-2 border-b border-line lg:grid-cols-4">
            {facts.map((f, i) => (
              <Rise key={i} delay={i * 0.05} className={`border-line py-6 ${i % 2 ? "border-l pl-4 sm:pl-6" : "pr-4"} ${i >= 2 ? "border-t lg:border-t-0" : ""} lg:border-l lg:px-6 lg:first:border-l-0 lg:first:pl-0`}>
                <dt className={label}>{f.who}</dt>
                <dd className="m-0">
                  <CountUp to={f.v} decimals={f.d} suffix={f.s} className="mt-3 block text-[clamp(40px,12.5vw,64px)] font-semibold leading-none tracking-[-0.03em]" />
                  <span className="mt-3 block max-w-[24ch] text-sm leading-snug text-muted">{f.t}</span>
                </dd>
              </Rise>
            ))}
          </dl>
          <p className="mt-4 font-mono text-[12px] text-muted">Source: ILO, Working on a Warmer Planet (2019).</p>
        </section>

        <section id="how" className={`${shell} mt-24 scroll-mt-20 sm:mt-40`}>
          <div className="border-t border-foreground pt-8 sm:pt-10">
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-5">
                <h2 className={h2}>How it is computed</h2>
                <p className="mt-6 max-w-[46ch] leading-[1.65] text-muted">
                  Hourly temperature, humidity, wind and solar radiation come from Open-Meteo, a free forecast API. Each hour becomes a wet-bulb globe temperature (WBGT), the occupational heat-stress index. WBGT is then looked up in the ACGIH threshold limit table for the chosen workload, which gives the share of the hour a crew can work.
                </p>
                <p className="mt-4 max-w-[46ch] leading-[1.65] text-muted">
                  The optimizer takes the next 24 hours between 05:00 and 20:00, ranks hours by work share and then by lower WBGT, and picks until the requested productive hours are met. Hours with a work share of zero are never scheduled.
                </p>
                <p className="mt-8 max-w-[46ch] border-t border-line pt-4 text-[15px] leading-[1.65]">
                  An approximation, not a medical device. Globe temperature is estimated from sun and wind, not measured. Treat the plan as planning support and follow your site safety officer.
                </p>
              </div>
              <div className="min-w-0 lg:col-span-7">
                <div className="lp-scroll border border-line2 bg-surface" tabIndex={0} role="region" aria-label="WBGT formulas, scrolls sideways">
                  <pre className="m-0 w-max min-w-full p-5 font-mono text-[12px] leading-[1.75] text-foreground sm:text-[13px]">{`Tw   = T·atan(0.151977·√(RH + 8.313659)) + atan(T + RH)
       − atan(RH − 1.676331)
       + 0.00391838·RH^1.5·atan(0.023101·RH) − 4.686035
                                         Stull (2011) wet bulb
Tg   = T + max(0, 0.0175·SR − 1.2·√wind_m/s)
                                         globe, approximation
WBGT = 0.7·Tw + 0.2·Tg + 0.1·T           outdoor, sun load`}</pre>
                </div>
                <p className="lp-num mt-3 font-mono text-[12px] leading-[1.6] text-muted">
                  Worked example, replay {pad(ex.hour)}:00: T {f1(ex.t)} °C, RH {ex.rh}%, wind {f1(ex.wind)} km/h, SR {ex.sr} W/m² gives Tw {f1(exTw)}, Tg {f1(exTg)}, WBGT {f1(ex.wbgt)} °C.
                </p>

                <p className="mt-12 pb-3 font-mono text-[12px] leading-[1.6] text-muted" id="tlv-cap">
                  ACGIH TLV, max WBGT (°C) for a share of each hour worked. Acclimatized; subtract 2.5 °C if not.
                </p>
                <div className="lp-scroll" tabIndex={0} role="region" aria-labelledby="tlv-cap">
                  <table className="w-full min-w-[460px] border-collapse font-mono text-[13px] tabular-nums">
                    <thead>
                      <tr className="border-b border-line2 text-muted">
                        <th scope="col" className="py-2 pr-3 text-left font-normal">Work share</th>
                        <th scope="col" className="px-3 py-2 text-right font-normal">Light</th>
                        <th scope="col" className="px-3 py-2 text-right font-normal">Moderate</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium text-foreground">Heavy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {TLV.map((r) => (
                        <tr key={r.share} className="border-b border-line">
                          <th scope="row" className="py-0 pr-3 text-left font-normal">
                            <span className="flex h-11 items-center gap-2.5">
                              <span aria-hidden className="lp-swatch h-2.5 w-2.5 shrink-0" style={{ background: BANDS[r.key].color }} />
                              <span className="w-[4ch] text-right">{r.share}</span> <span className="text-muted">{BANDS[r.key].label}</span>
                            </span>
                          </th>
                          {r.v.map((v, c) => (
                            <td key={c} className={`px-3 py-0 text-right ${c === 2 ? "font-medium" : ""}`} style={{ background: `color-mix(in srgb, ${BANDS[r.key].color} ${c === 2 ? 24 : 9}%, transparent)` }}>
                              {v}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 font-mono text-[12px] text-muted">The chart above uses the Heavy column.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="who" className={`${shell} mt-24 scroll-mt-20 sm:mt-40`} aria-labelledby="who-h">
          <div className="border-t border-foreground pt-4">
            <h2 id="who-h" className={`${label} font-normal`}>Who it is for</h2>
          </div>
          <Rise>
            <p className="mt-8 max-w-[24ch] text-balance text-[clamp(28px,7.4vw,56px)] font-semibold leading-[1.1] tracking-[-0.03em] sm:max-w-[30ch]">
              Construction crews, delivery riders, farm workers, street vendors, traffic police and sanitation crews, and the supervisors who set their hours.
            </p>
          </Rise>
          <p className="mt-6 max-w-[52ch] leading-[1.65] text-muted">
            Supervisors plan in the browser. Workers get a plain WhatsApp message in English or Hindi.
          </p>
        </section>

        <section id="cta" className={`${shell} mt-24 pb-[max(0px,env(safe-area-inset-bottom))] sm:mt-40`}>
          <div className="border-t border-foreground pt-10 sm:pt-14">
            <Rise>
              <h2 className="max-w-[18ch] text-balance text-[clamp(34px,9.6vw,72px)] font-semibold leading-[1] tracking-[-0.035em]">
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
