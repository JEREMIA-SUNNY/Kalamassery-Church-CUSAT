"use client";

import { useLayoutEffect, useState, type RefObject } from "react";

export interface AnchorPos {
  top: number;
  left: number;
  width: number;
  placement: "below" | "above";
}

/**
 * Fixed-position coordinates for a popover anchored to `ref`. Rendering the
 * popover in a portal with these coordinates keeps it above sibling cards
 * (motion transforms create stacking contexts) and out of overflow-hidden parents.
 */
export function useAnchor(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  { align = "start", width, estHeight = 260 }: { align?: "start" | "end"; width?: number; estHeight?: number } = {},
): AnchorPos | null {
  const [pos, setPos] = useState<AnchorPos | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const w = width ?? r.width;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let left = align === "end" ? r.right - w : r.left;
      left = Math.max(8, Math.min(left, vw - w - 8));
      const below = vh - r.bottom >= estHeight + 12 || r.top < estHeight + 12;
      setPos({ top: below ? r.bottom + 6 : r.top - 6, left, width: w, placement: below ? "below" : "above" });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, ref, align, width, estHeight]);

  return open ? pos : null;
}
