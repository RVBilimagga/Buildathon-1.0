import Link from "next/link";
import { Nav, Footer } from "@/components/Nav";
import { Reveal } from "@/components/Reveal";
import { CountUp } from "@/components/CountUp";
import { Timeline, Legend } from "@/components/Timeline";
import { DayTrack } from "@/components/DayTrack";
import { assess, compare } from "@/lib/heat";
import { HEATWAVE, HEATWAVE_NOW_HOUR } from "@/lib/scenario";

const hours = assess(HEATWAVE, "moderate", true);
const cmp = compare(hours, HEATWAVE_NOW_HOUR, 6);

const STATS = [
  { v: 5.8, d: 1, s: "%", t: "of working hours in India lost to heat stress by 2030" },
  { v: 34, d: 0, s: "M", t: "full-time jobs' worth of lost hours in India" },
  { v: 2.2, d: 1, s: "%", t: "of working hours lost worldwide by 2030" },
  { v: 80, d: 0, s: "M", t: "full-time jobs' worth of lost hours worldwide" },
];

const STEPS = [
  ["01", "Describe the job", "Search your site's city. Pick light, moderate or heavy work, the hours you need done, and whether the crew is acclimatized."],
  ["02", "We read the forecast", "Hourly temperature, humidity, wind and sun become WBGT, the occupational heat-stress index. Each hour gets a risk band, a work/rest split and a water target."],
  ["03", "Send the shift", "The optimizer picks the coolest hours that still deliver your work. Share the alert on WhatsApp in English or Hindi. Workers need no app."],
];

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <section className="relative overflow-hidden border-b border-line">
          <div aria-hidden className="dot-grid absolute inset-0" />
          <div className="relative mx-auto max-w-[1100px] px-5 pb-16 pt-20 sm:pt-28">
            <Reveal>
              <p className="eyebrow mb-5">Heat-safe shift planner</p>
              <h1 className="max-w-3xl text-5xl font-semibold leading-[1.02] tracking-tight sm:text-7xl">
                Heat is a shift hazard. Plan around it.
              </h1>
              <p className="mt-6 max-w-xl text-lg text-[#a1a1a1]">
                HeatShift turns the free hourly forecast into a work plan for your site: which hours are safe, how long to rest,
                how much water to drink. No login. Nothing for workers to install.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/plan" className="press rounded-lg bg-white px-5 py-2.5 text-sm font-medium text-black hover:bg-[#d4d4d4]">
                  Plan a shift
                </Link>
                <Link href="/plan?scenario=heatwave" className="press rounded-lg border border-line2 px-5 py-2.5 text-sm hover:border-white">
                  See a 46°C heatwave day
                </Link>
              </div>
            </Reveal>
            <Reveal delay={0.1} className="card mt-14 p-5">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <p className="eyebrow">Nagpur, heatwave replay · moderate work · WBGT per hour</p>
                <Legend />
              </div>
              <Timeline hours={hours.slice(0, 36)} nowIdx={HEATWAVE_NOW_HOUR} height={150} />
            </Reveal>
          </div>
        </section>

        <section className="mx-auto max-w-[1100px] px-5 pt-24">
          <Reveal>
            <p className="eyebrow mb-3">The problem</p>
            <h2 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
              The forecast is free. The shift plan is not.
            </h2>
            <p className="mt-4 max-w-2xl text-[#a1a1a1]">
              Construction crews, delivery riders, farm workers and street vendors in India keep fixed 9-to-5 hours straight through
              the hottest part of the day. Nobody turns the forecast into a schedule, and workers rarely get a warning in their own language.
            </p>
          </Reveal>
          <div className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.t} className="bg-black p-5 sm:p-6">
                <div className="font-mono text-4xl font-medium tracking-tight sm:text-5xl">
                  <CountUp to={s.v} decimals={s.d} suffix={s.s} />
                </div>
                <p className="mt-3 text-sm text-[#a1a1a1]">{s.t}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 font-mono text-xs text-muted">Source: ILO, Working on a Warmer Planet (2019)</p>
        </section>

        <section id="how" className="mx-auto max-w-[1100px] scroll-mt-20 px-5 pt-24">
          <Reveal>
            <p className="eyebrow mb-3">How it works</p>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Three steps, under a minute.</h2>
          </Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map(([n, t, d], i) => (
              <Reveal key={n} delay={i * 0.06} className="card lift p-6">
                <span className="font-mono text-sm text-muted">{n}</span>
                <h3 className="mt-6 text-lg font-medium">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#a1a1a1]">{d}</p>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1100px] px-5 pt-24">
          <Reveal>
            <p className="eyebrow mb-3">The shift optimizer</p>
            <h2 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">Same work, moved out of the peak.</h2>
            <p className="mt-4 max-w-2xl text-[#a1a1a1]">
              It ranks the next 24 hours by how much work each one safely allows, takes the best until your required hours are met, and
              groups them into blocks. Below: 6 productive hours of moderate work on the replayed Nagpur heatwave day.
            </p>
          </Reveal>
          <Reveal className="card mt-10 grid gap-8 p-6 md:grid-cols-2">
            <div className="space-y-6">
              <DayTrack label="Naive 09:00–17:00" hours={hours} shift={cmp.base} />
              <DayTrack label="HeatShift split shift" hours={hours} shift={cmp.opt} />
            </div>
            <dl className="grid grid-cols-2 gap-4 self-center text-sm">
              <div>
                <dt className="eyebrow">Hours lost of a 9–5 shift</dt>
                <dd className="mt-1 font-mono text-3xl">{cmp.hoursLost.toFixed(1)}</dd>
              </div>
              <div>
                <dt className="eyebrow">Peak WBGT avoided</dt>
                <dd className="mt-1 font-mono text-3xl">{cmp.peakAvoided.toFixed(1)}°C</dd>
              </div>
              <div>
                <dt className="eyebrow">Heat dose</dt>
                <dd className="mt-1 font-mono text-3xl">−{cmp.doseReductionPct.toFixed(0)}%</dd>
              </div>
              <div>
                <dt className="eyebrow">Productive hours</dt>
                <dd className="mt-1 font-mono text-3xl">{cmp.opt.productive.toFixed(1)}</dd>
              </div>
            </dl>
          </Reveal>
          <Reveal className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line p-6">
            <p className="max-w-lg text-lg">Try it on the forecast for your own site. Free, no sign-up.</p>
            <Link href="/plan" className="press rounded-lg bg-white px-5 py-2.5 text-sm font-medium text-black hover:bg-[#d4d4d4]">
              Plan a shift
            </Link>
          </Reveal>
        </section>
      </main>
      <Footer />
    </>
  );
}
