"use client";
import { useId, useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import type { HourRisk } from "@/lib/heat";

const MIN = 15;
const MAX = 38;
const pct = (w: number) => Math.max(5, Math.min(100, ((w - MIN) / (MAX - MIN)) * 100));
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayLabel = (date: string) => {
  const d = new Date(date + "T00:00:00Z");
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}`;
};

const ease = [0.23, 1, 0.32, 1] as const;
const spring = { type: "spring", stiffness: 420, damping: 36, mass: 0.7 } as const;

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
  const inV = useInView(wrap, { once: true, margin: "0px 0px -40px 0px" });
  const seen = eager || inV;
  const gid = useId();
  const n = hours.length;
  const h = hov ? hours[hov.k] : null;
  const over = (k: number) => {
    const w = wrap.current?.clientWidth ?? 0;
    setHov({ k, x: Math.min(Math.max(((k + 0.5) / n) * w, 130), Math.max(w - 130, 130)) });
  };

  return (
    <div ref={wrap} className="relative" onMouseLeave={() => setHov(null)}>
      <div className="flex items-end gap-[2px]" style={{ height }}>
        {hours.map((x, k) => (
          <button
            key={x.i}
            type="button"
            disabled={!interactive}
            tabIndex={interactive ? 0 : -1}
            aria-label={`${x.date} ${String(x.hour).padStart(2, "0")}:00, WBGT ${x.wbgt.toFixed(1)} degrees, ${x.band.label}`}
            onMouseEnter={() => over(k)}
            onFocus={() => over(k)}
            onBlur={() => setHov(null)}
            className="relative flex h-full min-w-0 flex-1 items-end rounded-[3px] disabled:cursor-default"
          >
            <motion.span
              className="block h-full w-full rounded-t-[3px]"
              style={{ transformOrigin: "bottom", opacity: !hov || hov.k === k ? 1 : 0.5, transition: "opacity 150ms ease" }}
              initial={{ scaleY: 0, backgroundColor: x.band.color }}
              animate={{ scaleY: seen ? pct(x.wbgt) / 100 : 0, backgroundColor: x.band.color }}
              transition={{ duration: 0.45, ease, delay: Math.min(k * 0.01, 0.5) }}
            />
            {nowIdx === x.i && (
              <motion.span
                layoutId={`now-${gid}`}
                transition={spring}
                aria-hidden
                className="pointer-events-none absolute -top-5 bottom-0 left-0 w-px bg-foreground"
              >
                <span className="eyebrow absolute -top-0.5 left-1 text-foreground">Now</span>
              </motion.span>
            )}
          </button>
        ))}
      </div>
      {chosen && (
        <div className="mt-1 flex gap-[2px]" aria-hidden>
          {hours.map((x) => (
            <motion.span
              key={x.i}
              className="h-[3px] flex-1 rounded-full bg-foreground"
              initial={false}
              animate={{ opacity: chosen.has(x.i) ? 1 : 0, scaleX: chosen.has(x.i) ? 1 : 0.4 }}
              transition={{ duration: 0.25, ease }}
            />
          ))}
        </div>
      )}
      <div className="relative mt-2 flex gap-[2px] font-mono text-[10px] text-muted" aria-hidden>
        {hours.map((x) => (
          <span key={x.i} className="relative h-7 flex-1">
            {x.hour % 6 === 0 && (
              <span className="absolute left-0 whitespace-nowrap">
                {String(x.hour).padStart(2, "0")}
                {x.hour === 0 && <span className="block text-foreground/70">{dayLabel(x.date)}</span>}
              </span>
            )}
          </span>
        ))}
      </div>
      <AnimatePresence>
        {h && hov && interactive && (
          <motion.div
            key="tip"
            className="pointer-events-none absolute left-0 z-10"
            style={{ top: -8 }}
            initial={{ x: hov.x, opacity: 0 }}
            animate={{ x: hov.x, opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ x: spring, opacity: { duration: 0.15 } }}
          >
            <div
              role="status"
              className="w-max max-w-[260px] -translate-x-1/2 -translate-y-full rounded-lg border border-line2 bg-card px-3 py-2 text-xs"
              style={{ boxShadow: "var(--elev)" }}
            >
              <div className="font-mono text-muted">
                {dayLabel(h.date)} {String(h.hour).padStart(2, "0")}:00
              </div>
              <div className="mt-1 flex items-center gap-2 font-medium">
                <span className="h-2 w-2 rounded-full" style={{ background: h.band.color }} />
                WBGT {h.wbgt.toFixed(1)} °C · {h.band.label}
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
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map(([c, l]) => (
        <li key={l} className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm" style={{ background: c }} />
          {l}
        </li>
      ))}
    </ul>
  );
}
