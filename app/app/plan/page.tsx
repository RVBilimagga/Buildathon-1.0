import { Suspense } from "react";
import type { Viewport } from "next";
import { Nav } from "@/components/Nav";
import { Planner } from "@/components/Planner";

export const metadata = { title: "Plan a shift - HeatShift" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function PlanPage() {
  return (
    <div className="flex flex-1 flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-[1100px] flex-1 pb-[max(3rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-8 sm:px-6 sm:pt-14">
        <Suspense fallback={null}>
          <Planner />
        </Suspense>
      </main>
    </div>
  );
}
