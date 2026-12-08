"use client";

/**
 * Effects adapted from Aceternity UI patterns (https://ui.aceternity.com):
 * Spotlight, Meteors, Text Generate, Hover Border Gradient, Card Spotlight.
 * Rewritten for this project's Motion + Tailwind v4 setup; all honour reduced motion.
 */

import Link from "next/link";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useMotionTemplate, useMotionValue } from "motion/react";

/** Soft diagonal beam of light sweeping in from the top-left. */
export function Spotlight({ className = "", fill = "white" }: { className?: string; fill?: string }) {
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute z-0 h-[169%] w-[138%] opacity-0 animate-spotlight motion-reduce:animate-none motion-reduce:opacity-60 lg:w-[84%] ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 3787 2842"
      fill="none"
    >
      <g filter="url(#spot-blur)">
        <ellipse cx="1924.71" cy="273.501" rx="1924.71" ry="273.501" transform="matrix(-0.822377 -0.568943 -0.568943 0.822377 3631.88 2291.09)" fill={fill} fillOpacity="0.21" />
      </g>
      <defs>
        <filter id="spot-blur" x="0.860352" y="0.838989" width="3785.16" height="2840.26" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="151" result="effect1_foregroundBlur" />
        </filter>
      </defs>
    </svg>
  );
}

/** Thin streaks falling diagonally; deterministic positions so SSR and client match. */
export function Meteors({ number = 14, className = "" }: { number?: number; className?: string }) {
  const meteors = useMemo(
    () =>
      Array.from({ length: number }, (_, i) => ({
        left: `${(i * 137) % 100}%`,
        delay: `${((i * 0.37) % 4).toFixed(2)}s`,
        duration: `${5 + ((i * 1.7) % 5)}s`,
      })),
    [number],
  );
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {meteors.map((m, i) => (
        <span
          key={i}
          style={{ left: m.left, animationDelay: m.delay, animationDuration: m.duration }}
          className="absolute top-0 h-0.5 w-0.5 rotate-[215deg] animate-meteor rounded-full bg-white/80 shadow-[0_0_0_1px_#ffffff10] motion-reduce:hidden before:absolute before:top-1/2 before:h-px before:w-[60px] before:-translate-y-1/2 before:bg-gradient-to-r before:from-white/70 before:to-transparent before:content-['']"
        />
      ))}
    </div>
  );
}

/** Words fade in from a blur, one after another. */
export function TextGenerate({ text, className = "", delay = 0.1 }: { text: string; className?: string; delay?: number }) {
  const words = text.split(" ");
  return (
    <span className={className}>
      {words.map((w, i) => (
        <motion.span
          key={`${w}-${i}`}
          className="inline-block"
          initial={{ opacity: 0, filter: "blur(10px)", y: 6 }}
          animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
          transition={{ duration: 0.6, delay: delay + i * 0.14, ease: [0.22, 1, 0.36, 1] }}
        >
          {w}
          {i < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </span>
  );
}

/** Pill with a light travelling around its border (Hover Border Gradient). */
export function GlowBorderLink({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={`group relative inline-flex overflow-hidden rounded-full p-[1.5px] shadow-lg shadow-violet-900/40 ${className}`}>
      <span aria-hidden className="absolute inset-[-200%] animate-border-spin bg-[conic-gradient(from_0deg,transparent_0deg,#c4b5fd_60deg,#f0a35e_110deg,transparent_160deg,transparent_360deg)] motion-reduce:animate-none" />
      <span className="relative inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 to-violet-700 px-5 py-3 font-semibold text-white transition group-hover:from-violet-500 group-hover:to-violet-600">
        {children}
      </span>
    </Link>
  );
}

/** Card whose border and surface light up under the pointer (Card Spotlight). */
export function SpotlightCard({ children, className = "", color = "rgba(127,87,227,0.10)" }: { children: ReactNode; className?: string; color?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(-400);
  const y = useMotionValue(-400);
  const bg = useMotionTemplate`radial-gradient(320px circle at ${x}px ${y}px, ${color}, transparent 70%)`;
  return (
    <div
      ref={ref}
      onMouseMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        x.set(e.clientX - r.left);
        y.set(e.clientY - r.top);
      }}
      onMouseLeave={() => (x.set(-400), y.set(-400))}
      className={`group/spot relative ${className}`}
    >
      <motion.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/spot:opacity-100" style={{ background: bg }} />
      {children}
    </div>
  );
}

/** Grid where a soft highlight glides between items on hover (Hover Effect). */
export function HoverGrid({ items, className = "" }: { items: { key: string; node: ReactNode }[]; className?: string }) {
  const [hovered, setHovered] = useState<number | null>(null);
  return (
    <div className={className}>
      {items.map((it, i) => (
        <div key={it.key} className="relative h-full p-1" onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(null)}>
          <AnimatePresence>
            {hovered === i && (
              <motion.span
                layoutId="hover-grid-bg"
                aria-hidden
                className="absolute inset-0 block rounded-[1.25rem] bg-gradient-to-br from-violet-200/70 to-violet-100/40"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.15 } }}
                exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.1 } }}
              />
            )}
          </AnimatePresence>
          <div className="relative h-full">{it.node}</div>
        </div>
      ))}
    </div>
  );
}
