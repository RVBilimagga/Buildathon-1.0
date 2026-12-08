"use client";
import { ThinkingOrb } from "thinking-orbs";

/** Small status chip: the orb marks the moment the planner is working. size 20 is the inline preset. */
export function PlanStatus({ state, children, className = "" }: { state: "solving" | "weaving" | "searching"; children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex min-h-8 items-center gap-2 rounded-full border border-line2 bg-background/70 py-1 pl-2.5 pr-3.5 text-[13px] text-foreground ${className}`}>
      <ThinkingOrb size={20} state={state} theme="auto" aria-label={String(children)} />
      <span>{children}</span>
    </span>
  );
}
