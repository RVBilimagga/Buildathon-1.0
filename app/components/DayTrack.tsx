import type { HourRisk, Shift } from "@/lib/heat";

/** 05:00-20:00 hour-of-day strip. Cells in `shift` are filled with their risk colour. */
export function DayTrack({ label, hours, shift }: { label: string; hours: HourRisk[]; shift: Shift }) {
  const byHour = new Map<number, HourRisk>();
  for (const i of shift.idxs) byHour.set(hours[i].hour, hours[i]);
  const cells = Array.from({ length: 15 }, (_, k) => 5 + k);
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-muted">{shift.productive.toFixed(1)} productive h</span>
      </div>
      <div className="flex gap-[3px]" role="img" aria-label={`${label}: ${shift.clockHours} clock hours, ${shift.productive.toFixed(1)} productive`}>
        {cells.map((hr) => {
          const x = byHour.get(hr);
          return (
            <span
              key={hr}
              className="h-7 flex-1 rounded-[4px] border"
              style={x ? { background: x.band.color, borderColor: x.band.color, opacity: 0.4 + 0.6 * x.fraction } : { borderColor: "#1f1f1f" }}
            />
          );
        })}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-muted">
        <span>05</span><span>09</span><span>13</span><span>17</span><span>20</span>
      </div>
    </div>
  );
}
