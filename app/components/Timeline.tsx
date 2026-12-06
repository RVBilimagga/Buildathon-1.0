"use client";
import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import type { HourRisk } from "@/lib/heat";

const MIN = 15;
const MAX = 38;
const pct = (w: number) => Math.max(5, Math.min(100, ((w - MIN) / (MAX - MIN)) * 100));
const GUIDES = [20, 25, 30, 35];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayLabel = (date: string) => {
  const d = new Date(date + "T00:00:00Z");
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}`;
};

const ease = [0.23, 1, 0.32, 1] as const;
const spring = { type: "spring", stiffness: 420, damping: 36, mass: 0.7 } as const;
const TOP = 28; // room above the plot for the Now label

export function Timeline({
  hours,
  nowIdx,
  chosen,
  height = 200,
  interactive = true,
  eager = false,
}: {
  hours: HourRisk[];
  nowIdx?: number;
  chosen?: Set<number>;
  height?: number;
  interactive?: boolean;
  eager?: boolean; // grow bars on mount instead of waiting for scroll-into-view
}) {
  const [hov, setHov] = useState<{ k: number; x: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const barRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const inV = useInView(wrap, { once: true, margin: "0px 0px -40px 0px" });
  const seen = eager || inV;
  const gid = useId();
  const n = hours.length;
  const h = hov ? hours[hov.k] : null;

  // stagger the grow-in on first paint only; later scenario/workload changes retarget instantly
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 900);
    return () => clearTimeout(t);
  }, []);

  // bring "now" into view when the strip overflows (mobile)
  const first = useRef(true);
  useEffect(() => {
    const sc = scroller.current;
    const el = nowIdx == null ? null : barRefs.current[nowIdx];
    if (!sc || !el || sc.scrollWidth <= sc.clientWidth + 1) return;
    const left = Math.max(0, el.offsetLeft - 56);
    sc.scrollTo({ left, behavior: first.current ? "auto" : "smooth" });
    first.current = false;
  }, [nowIdx, n]);

  const over = (k: number) => {
    const w = wrap.current;
    const b = barRefs.current[k];
    if (!w || !b) return;
    const wr = w.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    const x = br.left - wr.left + br.width / 2;
    setHov({ k, x: Math.min(Math.max(x, 130), Math.max(wr.width - 130, 130)) });
  };

  return (
    <div ref={wrap} className="relative" onMouseLeave={() => setHov(null)}>
      <div className="flex gap-2">
        {/* y axis, fixed while the strip scrolls */}
        <div aria-hidden className="w-5 shrink-0" style={{ paddingTop: TOP }}>
          <div className="relative font-mono text-[11px] leading-none text-muted" style={{ height }}>
            {GUIDES.map((g) => (
              <span key={g} className="absolute right-0 translate-y-1/2" style={{ bottom: `${pct(g)}%` }}>{g}</span>
            ))}
          </div>
        </div>
        <div ref={scroller} className="no-sb min-w-0 flex-1 snap-x snap-proximity overflow-x-auto overscroll-x-contain" tabIndex={-1}>
          <div className="relative min-w-[780px] md:min-w-0" style={{ paddingTop: TOP }}>
            <div className="relative" style={{ height }}>
              {GUIDES.map((g) => (
                <span key={g} aria-hidden className={`absolute inset-x-0 border-t ${g === 25 ? "border-line2" : "border-line"}`} style={{ bottom: `${pct(g)}%` }} />
              ))}
              <div className="absolute inset-0 flex items-end gap-[2px]">
                {hours.map((x, k) => (
                  <button
                    key={x.i}
                    ref={(el) => { barRefs.current[k] = el; }}
                    type="button"
                    disabled={!interactive}
                    tabIndex={interactive ? 0 : -1}
                    aria-label={`${x.date} ${String(x.hour).padStart(2, "0")}:00, WBGT ${x.wbgt.toFixed(1)} degrees, ${x.band.label}`}
                    onMouseEnter={() => over(k)}
                    onClick={() => over(k)}
                    onFocus={() => over(k)}
                    onBlur={() => setHov(null)}
                    className={`relative flex h-full min-w-0 flex-1 items-end rounded-[3px] disabled:cursor-default ${x.hour % 6 === 0 ? "snap-start" : ""}`}
                  >
                    <motion.span
                      className="block h-full w-full rounded-t-[3px]"
                      style={{ transformOrigin: "bottom", opacity: !hov || hov.k === k ? 1 : 0.45, transition: "opacity 150ms ease" }}
                      initial={{ scaleY: 0, backgroundColor: x.band.color }}
                      animate={{ scaleY: seen ? pct(x.wbgt) / 100 : 0, backgroundColor: x.band.color }}
                      transition={{ duration: 0.45, ease, delay: settled ? 0 : Math.min(k * 0.01, 0.5) }}
                    />
                    {nowIdx === x.i && (
                      <motion.span
                        layoutId={`now-${gid}`}
                        transition={spring}
                        aria-hidden
                        className="pointer-events-none absolute bottom-0 left-0 w-px bg-foreground"
                        style={{ top: -TOP + 4 }}
                      >
                        <span className="absolute left-1.5 top-0 rounded-[3px] bg-foreground px-1 font-mono text-[10px] font-medium uppercase leading-4 text-background">Now</span>
                      </motion.span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            {chosen && (
              <div className="mt-1.5 flex gap-[2px]" aria-hidden>
                {hours.map((x) => (
                  <motion.span
                    key={x.i}
                    className="h-1 flex-1 rounded-full bg-foreground"
                    initial={false}
                    animate={{ opacity: chosen.has(x.i) ? 1 : 0.0, scaleX: chosen.has(x.i) ? 1 : 0.4 }}
                    transition={{ duration: 0.25, ease }}
                  />
                ))}
              </div>
            )}
            <div className="mt-2 flex gap-[2px] font-mono text-[11px] leading-4 text-muted" aria-hidden>
              {hours.map((x) => (
                <span key={x.i} className="relative h-9 flex-1">
                  {x.hour % 6 === 0 && (
                    <span className="absolute left-0 whitespace-nowrap border-l border-line2 pl-1">
                      {String(x.hour).padStart(2, "0")}
                      {x.hour === 0 && <span className="block text-foreground">{dayLabel(x.date)}</span>}
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <AnimatePresence>
        {h && hov && interactive && (
          <motion.div
            key="tip"
            className="pointer-events-none absolute left-0 z-10"
            style={{ top: 4 }}
            initial={{ x: hov.x, opacity: 0 }}
            animate={{ x: hov.x, opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ x: spring, opacity: { duration: 0.15 } }}
          >
            <div
              role="status"
              className="w-max max-w-[260px] -translate-x-1/2 rounded-lg border border-line2 bg-card px-3 py-2 text-xs"
              style={{ boxShadow: "var(--elev)" }}
            >
              <div className="font-mono text-muted">
                {dayLabel(h.date)} {String(h.hour).padStart(2, "0")}:00
              </div>
              <div className="mt-1 flex items-center gap-2 font-medium">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: h.band.color }} />
                <span className="font-mono">WBGT {h.wbgt.toFixed(1)} °C</span> · {h.band.label}
              </div>
              <div className="mt-1 font-mono text-[11px] text-muted">
                {h.t.toFixed(0)}°C · RH {h.rh.toFixed(0)}% · work {Math.round(h.fraction * 100)}% / rest {Math.round((1 - h.fraction) * 100)}% · water {h.waterMl} ml/h
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Legend() {
  const items = [
    ["#22c55e", "Safe"],
    ["#eab308", "Caution"],
    ["#f97316", "High"],
    ["#ef4444", "Extreme"],
    ["#a855f7", "Stop"],
  ];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
      {items.map(([c, l]) => (
        <li key={l} className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px]" style={{ background: c }} />
          {l}
        </li>
      ))}
    </ul>
  );
}
