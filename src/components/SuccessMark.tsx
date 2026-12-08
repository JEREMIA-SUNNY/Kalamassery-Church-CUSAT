"use client";

import { motion } from "motion/react";

const FLOATERS = [
  { x: -70, delay: 0.55, size: "text-xl" },
  { x: 64, delay: 0.7, size: "text-2xl" },
  { x: -30, delay: 0.85, size: "text-lg" },
  { x: 34, delay: 1.0, size: "text-xl" },
];

/** Drawn checkmark (or clock for held requests) with a soft 🙏 lift-off. */
export function SuccessMark({ held }: { held: boolean }) {
  const color = held ? "#7f57e3" : "#10b981";
  return (
    <div className="relative flex h-28 w-28 items-center justify-center">
      <motion.span
        className="absolute inset-0 rounded-full"
        style={{ background: held ? "#ece4ff" : "#d1fae5" }}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 16 }}
      />
      <motion.span
        className="absolute inset-0 rounded-full border-2"
        style={{ borderColor: color }}
        initial={{ scale: 0.8, opacity: 0.8 }}
        animate={{ scale: 1.6, opacity: 0 }}
        transition={{ duration: 1.1, delay: 0.25, ease: "easeOut" }}
      />
      <svg viewBox="0 0 52 52" className="relative h-16 w-16" aria-hidden>
        <motion.circle
          cx="26"
          cy="26"
          r="23"
          fill="none"
          stroke={color}
          strokeWidth="3"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.5, delay: 0.15, ease: "easeInOut" }}
        />
        {held ? (
          <motion.path
            d="M26 14 V26 L33 31"
            fill="none"
            stroke={color}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.4, delay: 0.6 }}
          />
        ) : (
          <motion.path
            d="M15 27 L23 35 L38 18"
            fill="none"
            stroke={color}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.4, delay: 0.6, ease: "easeOut" }}
          />
        )}
      </svg>
      {!held &&
        FLOATERS.map((f, i) => (
          <motion.span
            key={i}
            aria-hidden
            className={`pointer-events-none absolute ${f.size}`}
            initial={{ opacity: 0, y: 10, x: f.x * 0.4, scale: 0.6 }}
            animate={{ opacity: [0, 1, 0], y: -90, x: f.x, scale: 1 }}
            transition={{ duration: 1.8, delay: f.delay, ease: "easeOut" }}
          >
            🙏
          </motion.span>
        ))}
    </div>
  );
}
