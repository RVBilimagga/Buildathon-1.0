"use client";
import { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";

/** Number ticker: counts up on first view, then tweens between values. Writes text directly (no re-render per frame). */
export function CountUp({ to, decimals = 0, suffix = "", className, instant }: { to: number; decimals?: number; suffix?: string; className?: string; instant?: boolean }) {
  // instant: render the real value immediately (no in-view gate), tween only when it changes later
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const cur = useRef(instant ? to : 0);
  const ok = Number.isFinite(to);
  useEffect(() => {
    const el = ref.current;
    if (!el || (!inView && !instant) || !ok) return;
    const fmt = (v: number) => v.toFixed(decimals) + suffix;
    if (reduce) {
      cur.current = to;
      el.textContent = fmt(to);
      return;
    }
    const c = animate(cur.current, to, {
      duration: 0.7,
      ease: [0.23, 1, 0.32, 1],
      onUpdate: (v) => {
        cur.current = v;
        el.textContent = fmt(v);
      },
    });
    return () => c.stop();
  }, [inView, instant, to, ok, decimals, suffix, reduce]);
  if (!ok) return <span className={className}>–</span>;
  return (
    <span ref={ref} className={`tabular-nums ${className ?? ""}`}>
      {((instant ? to : 0)).toFixed(decimals) + suffix}
    </span>
  );
}
