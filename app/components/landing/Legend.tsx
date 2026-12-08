"use client";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export interface Zone { key: string; color: string; label: string; lo: number; hi: number; name: string }

/** Work-share key. Each swatch explains its WBGT range on hover, focus or tap. */
export function Legend({ zones }: { zones: Zone[] }) {
  return (
    <TooltipProvider delay={120}>
      <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
        {zones.map((z) => (
          <li key={z.key}>
            <Tooltip>
              <TooltipTrigger
                render={<button type="button" />}
                className="press inline-flex h-11 items-center gap-1.5 rounded-full px-2.5 font-mono text-[12px] tabular-nums text-muted hover:text-foreground sm:h-8"
              >
                <span aria-hidden className="lp-swatch h-2.5 w-2.5 rounded-[3px]" style={{ background: z.color }} />
                {z.label}
              </TooltipTrigger>
              <TooltipContent>
                {z.name}: {z.hi > 90 ? `WBGT above ${z.lo}` : z.lo === 0 ? `WBGT up to ${z.hi}` : `WBGT ${z.lo} to ${z.hi}`} °C
              </TooltipContent>
            </Tooltip>
          </li>
        ))}
      </ul>
    </TooltipProvider>
  );
}
