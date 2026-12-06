import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { Planner } from "@/components/Planner";

export const metadata = { title: "Plan a shift - HeatShift" };

export default function PlanPage() {
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-5 py-10">
        <Suspense fallback={null}>
          <Planner />
        </Suspense>
      </main>
    </>
  );
}
