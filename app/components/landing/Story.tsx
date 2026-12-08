"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export interface Pt {
  hour: number;
  wbgt: number;
  t: number;
  color: string;
  frac: number;
  base: boolean; // inside the usual 09-17 shift
  chosen: boolean; // picked by the optimizer
}
export interface StoryStep {
  title: string;
  body: React.ReactNode;
}
export interface StoryProps {
  pts: Pt[]; // hourly points, day 1 00:00 onward
  steps: StoryStep[];
  summary: string;
  baseProd: string;
  optProd: string;
  doseLine: string;
  stopLabel: string;
  dateLabels: [string, string];
  zones: { color: string; label: string; lo: number; hi: number }[]; // work-share zones on the WBGT axis
}

const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
const f1 = (n: number) => n.toFixed(1);
const hh = (n: number) => String(n % 24).padStart(2, "0");

const headerH = () => document.querySelector("header")?.getBoundingClientRect().height ?? 56;

export function Story(p: StoryProps) {
  const [step, setStep] = useState(-1);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  // Active step = the one crossing a reading line. Desktop: viewport middle. Mobile: just under the sticky chart.
  useEffect(() => {
    let io: IntersectionObserver | undefined;
    const mount = () => {
      io?.disconnect();
      const mobile = !window.matchMedia("(min-width: 1024px)").matches;
      const line = mobile && bar.current ? headerH() + bar.current.offsetHeight + 40 : Math.round(innerHeight * 0.5);
      io = new IntersectionObserver(
        (es) => es.forEach((e) => e.isIntersecting && setStep(Number((e.target as HTMLElement).dataset.i))),
        { rootMargin: `-${line}px 0px -${Math.max(0, innerHeight - line - 24)}px 0px` },
      );
      stepRefs.current.forEach((el) => el && io!.observe(el));
    };
    const pin = () => { if (bar.current) bar.current.style.top = `${Math.round(headerH())}px`; };
    pin();
    mount();
    addEventListener("resize", mount);
    addEventListener("resize", pin);
    const io2 = new IntersectionObserver(([e]) => e.isIntersecting && setStep((s) => Math.max(s, 0)), { threshold: 0.5 });
    if (stage.current) io2.observe(stage.current);
    return () => { removeEventListener("resize", mount); removeEventListener("resize", pin); io?.disconnect(); io2.disconnect(); };
  }, []);

  const go = useCallback((i: number) => {
    const t = stepRefs.current[i]?.firstElementChild as HTMLElement | undefined;
    if (!t || !bar.current) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const to = scrollY + t.getBoundingClientRect().top - headerH() - bar.current.offsetHeight - 32;
    scrollTo({ top: to, behavior: reduce ? "auto" : "smooth" });
  }, []);

  return (
    <div className="lg:grid lg:grid-cols-12 lg:gap-x-10">
      <div
        ref={bar}
        className="sticky top-14 z-20 -mx-5 border-b border-line bg-background px-5 pb-0 pt-3 lg:static lg:col-span-8 lg:col-start-5 lg:row-start-1 lg:mx-0 lg:self-stretch lg:border-0 lg:bg-transparent lg:p-0"
      >
        <div ref={stage} className="lg:sticky lg:top-20 lg:rounded-xl lg:border lg:border-line lg:bg-card lg:p-5">
          <Chart {...p} step={step} />
          <div role="group" aria-label="Story steps" className="flex lg:hidden">
            {p.steps.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => go(i)}
                aria-label={`Step ${i + 1} of ${p.steps.length}: ${s.title}`}
                aria-current={step === i ? "step" : undefined}
                className="group h-11 flex-1 touch-manipulation px-[3px] first:pl-0 last:pr-0"
              >
                <span className="block h-[2px] w-full transition-colors duration-300" style={{ background: step === i ? "var(--foreground)" : "var(--line2)" }} />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="lg:col-span-4 lg:col-start-1 lg:row-start-1">
        {p.steps.map((s, i) => (
          <article
            key={i}
            data-i={i}
            ref={(el) => { stepRefs.current[i] = el; }}
            className="lp-step flex min-h-[48svh] items-start pb-8 pt-8 last:min-h-[64svh] lg:min-h-[88svh] lg:items-center lg:py-10"
            data-on={step === i || (step < 0 && i === 0)}
          >
            <div>
              <h3 className="text-balance text-[clamp(22px,6vw,32px)] font-semibold leading-[1.15] tracking-[-0.02em]">{s.title}</h3>
              <div className="mt-4 max-w-[52ch] text-[15px] leading-[1.6] text-muted [&_strong]:font-medium [&_strong]:text-foreground">{s.body}</div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function Chart(p: StoryProps & { step: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [sz, setSz] = useState({ w: 720, h: 460 });
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSz({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { pts, step } = p;
  const { w: W, h: H } = sz;
  const narrow = W < 560;
  const m = { l: narrow ? 26 : 34, r: narrow ? 44 : 58, t: 22, b: 40 };
  const pw = W - m.l - m.r;
  const ph = H - m.t - m.b;
  const n = pts.length;
  const yMin = 22;
  const top = Math.max(...pts.map((q) => q.wbgt));
  const room = narrow ? 60 : 62;
  const fr = room / ph;
  const yMax = Math.ceil((top + 0.3 - fr * yMin) / (1 - fr));
  const x = (i: number) => m.l + (i * pw) / n;
  const y = (v: number) => m.t + ph - ((v - yMin) / (yMax - yMin)) * ph;
  const base = y(yMin);
  const bw = pw / n;
  const peak = pts.reduce((a, q, i) => (q.wbgt > pts[a].wbgt ? i : a), 0);
  const ticks: number[] = [];
  for (let v = yMin + 2; v < yMax; v += narrow ? 4 : 2) ticks.push(v);

  const show = (on: boolean, delay = 0): React.CSSProperties => ({
    opacity: on ? 1 : 0,
    transition: `opacity 400ms ${EASE} ${on ? delay : 0}ms`,
  });
  const cx = Math.min(Math.max(x(peak + 0.5), m.l + (narrow ? 84 : 110)), W - m.r - (narrow ? 84 : 110));
  const halo = { paintOrder: "stroke", stroke: "var(--background)", strokeWidth: 4, strokeLinejoin: "round" } as React.CSSProperties;
  const mono = { fontFamily: "var(--font-geist-mono), monospace", fontVariantNumeric: "tabular-nums" } as React.CSSProperties;
  const fs = narrow ? 10 : 11;

  // optimizer blocks
  const blocks: { s: number; e: number }[] = [];
  pts.forEach((q, i) => {
    if (!q.chosen) return;
    const l = blocks[blocks.length - 1];
    if (l && l.e === i - 1) l.e = i;
    else blocks.push({ s: i, e: i });
  });

  const line = pts.map((q, i) => `${i ? "L" : "M"}${(x(i) + bw / 2).toFixed(1)},${y(q.wbgt).toFixed(1)}`).join("");
  const grown = step >= 0;

  // hover (mouse) or tap/drag (touch) reads out any hour
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - r.left - m.l) / bw);
    setSel(i >= 0 && i < n ? i : null);
  };
  const s = sel != null && grown ? pts[sel] : null;

  return (
    <figure className="m-0">
      <figcaption className="mb-1 flex flex-col gap-y-0.5 font-mono text-[12px] leading-[18px] text-muted sm:flex-row sm:justify-between sm:gap-x-4 sm:text-[11px]">
        <span className="text-foreground">WBGT by hour, °C</span>
        <span className="tabular-nums" aria-live="off">
          {s ? (
            <>
              <span className="text-foreground">{hh(s.hour)}:00</span> · WBGT {f1(s.wbgt)} · air {f1(s.t)} °C · {Math.round(s.frac * 100)}% work
            </>
          ) : (
            "Nagpur replay · heavy work · acclimatized"
          )}
        </span>
      </figcaption>
      <div ref={box} className="h-[236px] sm:h-[300px] lg:h-[min(66svh,600px)]">
        <svg
          className="lp-chart block touch-pan-y select-none"
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={p.summary}
          style={{ overflow: "visible", WebkitTapHighlightColor: "transparent" }}
          onPointerDown={pick}
          onPointerMove={(e) => e.pointerType === "mouse" && pick(e)}
          onPointerLeave={(e) => e.pointerType === "mouse" && setSel(null)}
        >
          {/* gridlines + y axis */}
          {ticks.map((v) => (
            <g key={v} style={mono} fontSize={10} fill="var(--muted)">
              <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
              <text x={m.l - 6} y={y(v) + 3.5} textAnchor="end">{v}</text>
            </g>
          ))}
          <line x1={m.l} x2={W - m.r} y1={base} y2={base} stroke="var(--line2)" />
          {/* work-share key on the right axis */}
          {p.zones.map((z, i) => {
            const lo = Math.max(z.lo, yMin), hi = Math.min(z.hi, yMax);
            const mid = y((lo + hi) / 2);
            return (
              <g key={i} style={{ display: narrow && i > 0 && i < 4 ? "none" : undefined }}>
                {i > 0 && <line x1={m.l} x2={W - m.r + 4} y1={y(z.lo)} y2={y(z.lo)} stroke="var(--line2)" strokeDasharray="2 3" />}
                <rect className="lp-bar" x={W - m.r + 8} y={mid - 3} width={6} height={6} fill={z.color} />
                <text x={W - m.r + 18} y={mid + 3.5} fontSize={10} fill="var(--muted)" style={mono}>{z.label}</text>
              </g>
            );
          })}
          <text x={W - m.r + 8} y={m.t - 8} fontSize={10} fill="var(--muted)" style={mono}>{narrow ? "work" : "work share"}</text>

          {/* shift overlay */}
          <rect x={x(9)} y={m.t} width={x(17) - x(9)} height={ph} fill="var(--foreground)" style={show(step === 1)} fillOpacity={0.06} />

          {/* hour bars: drawn left to right, transform only */}
          {pts.map((q, i) => {
            const colored = step === 1 ? q.base : step >= 2 ? q.chosen : false;
            const dim = step >= 2 ? !q.chosen : step === 1 ? !q.base : false;
            const hgt = base - y(q.wbgt);
            return (
              <g
                key={i}
                style={{
                  transformBox: "fill-box", transformOrigin: "50% 100%",
                  transform: grown ? "scaleY(1)" : "scaleY(0)",
                  transition: `transform 560ms ${EASE} ${grown ? i * 22 : 0}ms`,
                }}
              >
                <rect x={x(i) + 1} y={y(q.wbgt)} width={Math.max(1, bw - 2)} height={hgt} fill="var(--foreground)" style={{ opacity: dim ? 0.1 : 0.34, transition: `opacity 500ms ${EASE}` }} />
                <rect className="lp-bar" x={x(i) + 1} y={y(q.wbgt)} width={Math.max(1, bw - 2)} height={hgt} fill={q.color} style={{ opacity: colored ? 1 : 0, transition: `opacity 500ms ${EASE} ${colored ? (step === 1 ? q.hour * 25 : 0) : 0}ms` }} />
              </g>
            );
          })}
          <path d={line} fill="none" stroke="var(--foreground)" strokeWidth={1.5} strokeLinejoin="round" style={{ clipPath: grown ? "inset(-4px -4px -4px -4px)" : "inset(-4px 100% -4px -4px)", transition: `clip-path ${grown ? 900 : 0}ms ${EASE}` }} />

          {/* hovered / tapped hour */}
          {s && sel != null && (
            <g pointerEvents="none">
              <rect x={x(sel)} y={m.t} width={bw} height={ph} fill="var(--foreground)" fillOpacity={0.1} />
              <circle cx={x(sel) + bw / 2} cy={y(s.wbgt)} r={3.5} fill="var(--background)" stroke="var(--foreground)" strokeWidth={1.5} />
            </g>
          )}

          {/* x axis */}
          {[0, 6, 12, 18, 24, 30].map((h) => (
            <g key={h} style={mono} fontSize={10} fill="var(--muted)">
              <line x1={x(h)} x2={x(h)} y1={base} y2={base + 4} stroke="var(--line2)" />
              <text x={x(h)} y={base + 16} textAnchor={h === 0 ? "start" : h === 30 ? "end" : "middle"}>{hh(h)}:00</text>
            </g>
          ))}
          <g style={mono} fontSize={10} fill="var(--muted)">
            <text x={m.l} y={base + 31}>{p.dateLabels[0]}</text>
            <text x={x(24)} y={base + 31} textAnchor="middle">{p.dateLabels[1]}</text>
          </g>
          <line x1={x(24)} x2={x(24)} y1={m.t} y2={base} stroke="var(--line2)" strokeDasharray="2 3" />

          {/* annotations: leader line from label to the mark it describes */}
          <g style={{ ...mono, ...show(step === 0 && !s, 700) }} fontSize={fs} fill="var(--foreground)">
            <line x1={x(peak + 0.5)} x2={x(peak + 0.5)} y1={m.t + 18} y2={y(pts[peak].wbgt) - 5} stroke="var(--foreground)" strokeWidth={0.75} />
            <circle cx={x(peak + 0.5)} cy={y(pts[peak].wbgt)} r={3} fill="var(--background)" stroke="var(--foreground)" strokeWidth={1.5} />
            <text x={cx} y={m.t + 12} textAnchor="middle" style={halo}>{`${hh(pts[peak].hour)}:00 · WBGT ${f1(pts[peak].wbgt)} · air ${f1(pts[peak].t)} °C`}</text>
          </g>
          <g style={{ ...mono, ...show(step === 1 && !s, 250) }} fontSize={fs} fill="var(--foreground)">
            <path d={`M${x(9)},${m.t + 4}V${m.t}H${x(17)}V${m.t + 4}`} fill="none" stroke="var(--foreground)" strokeWidth={0.75} />
            <line x1={x(13.5)} x2={x(13.5)} y1={m.t + 52} y2={y(pts[13].wbgt) - 5} stroke="var(--foreground)" strokeWidth={0.75} />
            <text x={x(13.5)} y={m.t + 15} textAnchor="middle" fill="var(--muted)" style={halo}>09:00–17:00 · the usual shift</text>
            <text x={x(13.5)} y={m.t + 30} textAnchor="middle" style={halo}>{p.stopLabel}</text>
            <text x={x(13.5)} y={m.t + 45} textAnchor="middle" fontWeight={600} style={halo}>{p.baseProd}</text>
          </g>
          <g style={{ ...mono, ...show(step >= 2 && !s, 350) }} fontSize={fs} fill="var(--foreground)">
            <text x={m.l + 8} y={m.t + 14} fontSize={narrow ? 12 : 14} fontWeight={600} style={halo}>{p.optProd}</text>
            <text x={m.l + 8} y={m.t + 30} fill="var(--muted)" style={halo}>{p.doseLine}</text>
            {blocks.map((b, k) => {
              const t0 = Math.min(...pts.slice(b.s, b.e + 1).map((q) => y(q.wbgt))) - 7;
              const lab = narrow ? `${hh(pts[b.s].hour)}–${hh(pts[b.e].hour + 1)}` : `${hh(pts[b.s].hour)}:00–${hh(pts[b.e].hour + 1)}:00`;
              const last = b.e === n - 1;
              return (
                <g key={k}>
                  <path d={`M${x(b.s) + 1},${t0 + 4}V${t0}H${x(b.e + 1) - 1}V${t0 + 4}`} fill="none" stroke="var(--foreground)" strokeWidth={0.75} />
                  <text x={last ? x(b.e + 1) : x(b.s)} y={t0 - 5} textAnchor={last ? "end" : "start"} style={halo}>{last ? `${lab} +1d` : lab}</text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </figure>
  );
}
