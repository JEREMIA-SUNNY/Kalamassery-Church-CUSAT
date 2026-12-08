"use client";

import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { prayFor } from "@/actions/member";
import { getDeviceId, getPrayedSet, markPrayed } from "@/lib/device";

const BURST = [
  { x: -14, r: -18 },
  { x: 0, r: 0 },
  { x: 14, r: 18 },
];

export function PrayButton({ id, count, size = "md" }: { id: string; count: number; size?: "sm" | "md" }) {
  const [n, setN] = useState(count);
  const [prayed, setPrayed] = useState(false);
  const [burst, setBurst] = useState(0);
  const [pending, start] = useTransition();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state, read after hydration
    setPrayed(getPrayedSet().has(id));
  }, [id]);

  const tap = () => {
    if (prayed || pending) return;
    setPrayed(true);
    setN((x) => x + 1);
    setBurst((b) => b + 1);
    start(async () => {
      const res = await prayFor(id, getDeviceId());
      if (res.ok && typeof res.count === "number") {
        setN(res.count);
        markPrayed(id);
      } else {
        setPrayed(false);
        setN((x) => x - 1);
      }
    });
  };

  return (
    <motion.button
      type="button"
      onClick={tap}
      aria-pressed={prayed}
      aria-label={prayed ? `You prayed for this. ${n} prayed` : `I prayed for this. ${n} prayed`}
      whileHover={prayed ? undefined : { scale: 1.06 }}
      whileTap={{ scale: 0.85 }}
      animate={prayed ? { scale: [1, 1.18, 1] } : { scale: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 15 }}
      className={`relative inline-flex shrink-0 items-center gap-1 rounded-full border font-semibold tabular-nums transition-colors ${
        size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm"
      } ${prayed ? "border-violet-300 bg-violet-100 text-violet-800" : "border-line bg-violet-50/60 text-ink hover:bg-violet-100"}`}
    >
      <motion.span aria-hidden animate={prayed ? { rotate: [0, -12, 10, 0] } : { rotate: 0 }} transition={{ duration: 0.5 }}>
        🙏
      </motion.span>
      <span className="relative inline-block overflow-hidden" style={{ minWidth: "1ch" }}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={n}
            className="inline-block"
            initial={{ y: "100%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "-100%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
          >
            {n}
          </motion.span>
        </AnimatePresence>
      </span>
      {/* floating hands burst */}
      <AnimatePresence>
        {burst > 0 &&
          BURST.map((b, i) => (
            <motion.span
              key={`${burst}-${i}`}
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-0 text-sm"
              initial={{ opacity: 0, y: 0, x: "-50%", scale: 0.4 }}
              animate={{ opacity: [0, 1, 0], y: -38 - i * 6, x: `calc(-50% + ${b.x}px)`, rotate: b.r, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, delay: i * 0.06, ease: "easeOut" }}
              onAnimationComplete={() => i === BURST.length - 1 && setBurst(0)}
            >
              🙏
            </motion.span>
          ))}
      </AnimatePresence>
    </motion.button>
  );
}
