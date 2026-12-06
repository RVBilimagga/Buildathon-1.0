"use client";
import { motion } from "motion/react";
import type { HourRisk, Shift } from "@/lib/heat";

const ease = [0.23, 1, 0.32, 1] as const;

/** 05:00-20:00 hour-of-day strip. Cells in `shift` are filled with their risk colour. */
export function DayTrack({ label, hours, shift, muted }: { label: string; hours: HourRisk[]; shift: Shift; muted?: boolean }) {
  const byHour = new Map<number, HourRisk>();
  for (const i of shift.idxs) byHour.set(hours[i].hour, hours[i]);
  const cells = Array.from({ length: 15 }, (_, k) => 5 + k);
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className={`text-sm font-medium ${muted ? "text-muted" : ""}`}>{label}</span>
        <span className="shrink-0 font-mono text-xs text-muted">{shift.productive.toFixed(1)} productive h</span>
      </div>
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: "repeat(15, minmax(0, 1fr))" }} role="img" aria-label={`${label}: ${shift.clockHours} clock hours, ${shift.productive.toFixed(1)} productive`}>
        {cells.map((hr) => {
          const x = byHour.get(hr);
          return (
            <motion.span
              key={hr}
              className="h-8 rounded-[4px] border transition-[background-color,border-color] duration-300"
              style={{ transformOrigin: "bottom", ...(x ? { background: x.band.color, borderColor: x.band.color } : { borderColor: "var(--line2)", background: "transparent" }) }}
              initial={{ opacity: 0, scaleY: 0.5 }}
              animate={{ opacity: x ? 0.4 + 0.6 * x.fraction : 1, scaleY: 1 }}
              transition={{ duration: 0.35, ease, delay: (hr - 5) * 0.015 }}
            />
          );
        })}
      </div>
      <div className="mt-1.5 grid font-mono text-[11px] leading-4 text-muted" style={{ gridTemplateColumns: "repeat(15, minmax(0, 1fr))" }} aria-hidden>
        <span style={{ gridColumn: "1 / 4" }}>05</span>
        <span style={{ gridColumn: "5 / 8" }}>09</span>
        <span style={{ gridColumn: "9 / 12" }}>13</span>
        <span style={{ gridColumn: "13 / 16" }}>17</span>
      </div>
    </div>
  );
}
