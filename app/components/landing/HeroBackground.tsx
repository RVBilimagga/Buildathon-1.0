"use client";
import dynamic from "next/dynamic";

const GradientCanvas = dynamic(() => import("./GradientCanvas"), { ssr: false });

/** One WebGL gradient per page. The panel behind it carries a CSS fallback (.lp-hero), so a failed or slow canvas still looks intentional. */
export function HeroBackground() {
  return (
    <div aria-hidden className="lp-gradient pointer-events-none absolute inset-0 -z-10">
      <GradientCanvas />
    </div>
  );
}
