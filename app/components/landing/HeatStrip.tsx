"use client";
import { motion, useReducedMotion } from "motion/react";

/** 48 hourly columns, drawn left to right on first view. Transform + opacity only. */
export function HeatStrip({ colors }: { colors: string[] }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      role="img"
      aria-label="Heat strip: 48 hourly columns of the replay, coloured by work share allowed"
      className="lp-strip flex h-14 gap-[2px] sm:h-16"
      initial="hide"
      whileInView="show"
      viewport={{ once: true, margin: "-40px" }}
      transition={{ staggerChildren: reduce ? 0 : 0.014 }}
    >
      {colors.map((c, i) => (
        <motion.span
          key={i}
          className="flex-1 origin-bottom"
          style={{ background: c }}
          variants={{ hide: { opacity: 0, scaleY: reduce ? 1 : 0.2 }, show: { opacity: 1, scaleY: 1 } }}
          transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
        />
      ))}
    </motion.div>
  );
}
