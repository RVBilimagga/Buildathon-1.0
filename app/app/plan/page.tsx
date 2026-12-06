import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { Planner } from "@/components/Planner";

export const metadata = { title: "Plan a shift - HeatShift" };

export default function PlanPage() {
  return (
    <div className="relative isolate flex flex-1 flex-col">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[460px]">
        <div className="page-grid absolute inset-0" />
        <div className="page-glow absolute inset-0" />
      </div>
      <Nav />
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-5 py-10 sm:py-14">
        <Suspense fallback={null}>
          <Planner />
        </Suspense>
      </main>
    </div>
  );
}
