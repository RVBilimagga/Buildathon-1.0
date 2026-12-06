"use client";
import { MotionConfig } from "motion/react";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}>
      {children}
    </MotionConfig>
  );
}
