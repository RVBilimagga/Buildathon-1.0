"use client";
import { useState } from "react";
import { motion } from "motion/react";
import type { HourRisk } from "@/lib/heat";

const MIN = 15;
const MAX = 38;
const pct = (w: number) => Math.max(5, Math.min(100, ((w - MIN) / (MAX - MIN)) * 100));
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayLabel = (date: string) => {
  const d = new Date(date + "T00:00:00Z");
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}`;
};

export function Timeline({
  hours,
  nowIdx,
  chosen,
  height = 200,
  interactive = true,
}: {
  hours: HourRisk[];
  nowIdx?: number;
  chosen?: Set<number>;
  height?: number;
  interactive?: boolean;
}) {
  const [hov, setHov] = useState<number | null>(null);
  const n = hours.length;
  const h = hov !== null ? hours[hov] : null;

  return (
    <div className="relative" onMouseLeave={() => setHov(null)}>
      <div className="flex items-end gap-[2px]" style={{ height }}>
        {hours.map((x, k) => (
          <button
            key={x.i}
            type="button"
            disabled={!interactive}
            tabIndex={interactive ? 0 : -1}
            aria-label={`${x.date} ${String(x.hour).padStart(2, "0")}:00, WBGT ${x.wbgt.toFixed(1)} degrees, ${x.band.label}`}
            onMouseEnter={() => setHov(k)}
            onFocus={() => setHov(k)}
            onBlur={() => setHov(null)}
            className="relative flex h-full min-w-0 flex-1 items-end disabled:cursor-default"
          >
            <motion.span
              className="block w-full rounded-t-[3px]"
              style={{
                height: `${pct(x.wbgt)}%`,
                background: x.band.color,
                transformOrigin: "bottom",
                opacity: hov === null || hov === k ? 1 : 0.55,
                transition: "opacity 150ms ease",
              }}
              initial={{ scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: Math.min(k * 0.012, 0.6) }}
            />
            {nowIdx === x.i && (
              <span aria-hidden className="pointer-events-none absolute -bottom-0 -top-5 left-0 w-px bg-white">
                <span className="eyebrow absolute -top-0.5 left-1 text-white">Now</span>
              </span>
            )}
          </button>
        ))}
      </div>
      {chosen && (
        <div className="mt-1 flex gap-[2px]" aria-hidden>
          {hours.map((x) => (
            <span key={x.i} className={`h-[3px] flex-1 rounded-full ${chosen.has(x.i) ? "bg-white" : "bg-transparent"}`} />
          ))}
        </div>
      )}
      <div className="relative mt-2 flex gap-[2px] font-mono text-[10px] text-muted" aria-hidden>
        {hours.map((x) => (
          <span key={x.i} className="relative h-7 flex-1">
            {x.hour % 6 === 0 && (
              <span className="absolute left-0 whitespace-nowrap">
                {String(x.hour).padStart(2, "0")}
                {x.hour === 0 && <span className="block text-[#bbb]">{dayLabel(x.date)}</span>}
              </span>
            )}
          </span>
        ))}
      </div>
      {h && interactive && (
        <div
          role="status"
          className="pointer-events-none absolute z-10 w-max max-w-[260px] -translate-x-1/2 -translate-y-full rounded-lg border border-line2 bg-black px-3 py-2 text-xs shadow-xl"
          style={{ left: `clamp(130px, ${((hov! + 0.5) / n) * 100}%, calc(100% - 130px))`, top: -8 }}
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
      )}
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
