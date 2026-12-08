// Slide-deck arrangement shared by the browser builder and the server PPTX writer.
// Pure functions only: no DB, no server-only imports.

import { CATEGORIES, categoryLabel } from "./categories";
import { formatLongDate } from "./dates";

export interface DeckRequest {
  id: string;
  text: string;
  anonymous: boolean;
  name: string | null;
  category: string | null;
  urgent: boolean;
  prayed: number;
  date: string;
}

export type SlideLayout = "list1" | "list2";
export interface DeckSlide {
  id: string;
  ids: string[];
}
export interface DeckSection {
  id: string;
  title: string;
  slides: DeckSlide[];
}
export interface Deck {
  title: string;
  layout: SlideLayout;
  sections: DeckSection[];
}

export type ArrangeMode = "category" | "anonymous" | "day";

export const MAX_RANGE_DAYS = 92;
export const LIMITS = { sections: 120, slides: 200, requests: 600, titleChars: 80 } as const;

/** Geometry of the list layouts, in inches on a 13.33 × 7.5 slide. Shared by the preview and the PPTX. */
export const LAYOUTS = {
  list1: {
    label: "1 column", cols: 1, cap: 10, availH: 5.3, maxSize: 20, minSize: 11, comfort: 14, minRow: 0.46,
    // row geometry, x offsets from the column start; kept small so the request text gets the room
    xs: [0.7], colW: 11.95, badgeW: 0.46, badgeH: 0.3, num: 11, barX: 0.56, textX: 0.7, textW: 8.51, metaX: 9.36, metaW: 1.85, meta: 11, pillX: 11.33, pillW: 0.62, pill: 10,
  },
  list2: {
    label: "2 columns", cols: 2, cap: 20, availH: 5.3, maxSize: 15, minSize: 9, comfort: 11, minRow: 0.46,
    xs: [0.7, 6.88], colW: 5.75, badgeW: 0.4, badgeH: 0.28, num: 10, barX: 0.48, textX: 0.6, textW: 3.4, metaX: 4.1, metaW: 1.0, meta: 9, pillX: 5.2, pillW: 0.55, pill: 8.5,
  },
} as const;

/** Category colours used on the slides (and the in-app preview). */
export const CAT_STYLE: Record<string, { c: string; tint: string }> = {
  health: { c: "0284C7", tint: "E0F2FE" },
  family: { c: "E11D48", tint: "FFE4E6" },
  job_exam: { c: "7C3AED", tint: "EDE9FE" },
  financial: { c: "D97706", tint: "FEF3C7" },
  spiritual: { c: "4F46E5", tint: "E0E7FF" },
  thanksgiving: { c: "CA8A04", tint: "FEF9C3" },
  other: { c: "EA580C", tint: "FFEDD5" },
};
export const NO_CAT = { c: "059669", tint: "D1FAE5" };
export const catStyle = (id: string | null | undefined) => (id && CAT_STYLE[id]) || NO_CAT;

export function capacityOf(layout: SlideLayout): number {
  return LAYOUTS[layout].cap;
}

/** Estimated wrapped line count for `text` at `size` pt in a box `w` inches wide. */
export function estimateLines(text: string, w: number, size: number): number {
  const perLine = Math.max(8, Math.floor((w * 72) / (size * 0.5)));
  return (
    text
      .split("\n")
      .filter((p) => p.trim())
      .reduce((n, p) => n + Math.max(1, Math.ceil(p.length / perLine)), 0) || 1
  );
}

export interface SlideFit {
  size: number;
  /** row heights in inches, per column */
  columns: number[][];
  /** false when even the smallest size overflows */
  fits: boolean;
}

function rowHeight(text: string, size: number, l: (typeof LAYOUTS)[SlideLayout]): number {
  return Math.max(l.minRow, (estimateLines(text, l.textW, size) * size * 1.22) / 72 + 0.2);
}

/** Largest uniform font size at which every row fits; rows then share out any spare height. */
export function fitSlide(texts: string[], layout: SlideLayout): SlideFit {
  const l = LAYOUTS[layout];
  const split = l.cols === 2 ? Math.ceil(texts.length / 2) : texts.length;
  const cols = l.cols === 2 ? [texts.slice(0, split), texts.slice(split)] : [texts];
  let size: number = l.minSize;
  let fits = false;
  for (let s = l.maxSize; s >= l.minSize; s--) {
    if (cols.every((c) => c.reduce((h, t) => h + rowHeight(t, s, l), 0) <= l.availH)) {
      size = s;
      fits = true;
      break;
    }
  }
  const columns = cols.map((c) => {
    const hs = c.map((t) => rowHeight(t, size, l));
    const spare = Math.max(0, l.availH - hs.reduce((a, b) => a + b, 0));
    const per = c.length ? Math.min(spare / c.length, 0.5) : 0;
    return hs.map((h) => h + per);
  });
  return { size, columns, fits };
}

/** Greedy packing: as many as fit at a comfortable reading size, never splitting a request. */
export function pack(reqs: DeckRequest[], layout: SlideLayout, newId: () => string): DeckSlide[] {
  const l = LAYOUTS[layout];
  const slides: DeckSlide[] = [];
  let cur: DeckRequest[] = [];
  for (const r of reqs) {
    const next = [...cur, r];
    const fit = fitSlide(
      next.map((x) => x.text),
      layout,
    );
    if (cur.length && (next.length > l.cap || !fit.fits || fit.size < l.comfort)) {
      slides.push({ id: newId(), ids: cur.map((x) => x.id) });
      cur = [r];
    } else cur = next;
  }
  if (cur.length) slides.push({ id: newId(), ids: cur.map((x) => x.id) });
  return slides;
}

const anonFirst = (rs: DeckRequest[]) => [...rs.filter((r) => r.anonymous), ...rs.filter((r) => !r.anonymous)];

/**
 * Groups requests (urgent always first, anonymous kept together inside each group).
 * With `separate`, every group starts on its own slides titled with the group name;
 * otherwise groups follow each other and share slides.
 */
export function arrange(
  reqs: DeckRequest[],
  mode: ArrangeMode,
  title: string,
  layout: SlideLayout = "list1",
  separate = false,
  newId?: () => string,
): Deck {
  let n = 0;
  const id = newId ?? (() => `x${n++}`);
  const groups: [string, DeckRequest[]][] = [];
  const rest = reqs.filter((r) => !r.urgent);
  groups.push(["Urgent", anonFirst(reqs.filter((r) => r.urgent))]);
  if (mode === "category") {
    for (const c of CATEGORIES) groups.push([c.label, anonFirst(rest.filter((r) => r.category === c.id))]);
    groups.push(["General", anonFirst(rest.filter((r) => !categoryLabel(r.category)))]);
  } else if (mode === "anonymous") {
    groups.push(["Anonymous requests", rest.filter((r) => r.anonymous)]);
    groups.push(["Named requests", rest.filter((r) => !r.anonymous)]);
  } else {
    for (const d of [...new Set(rest.map((r) => r.date))].sort()) groups.push([formatLongDate(d), anonFirst(rest.filter((r) => r.date === d))]);
  }
  const filled = groups.filter(([, rs]) => rs.length);
  const sections: DeckSection[] = separate
    ? filled.map(([t, rs]) => ({ id: id(), title: t, slides: pack(rs, layout, id) }))
    : filled.length
      ? [{ id: id(), title, slides: pack(filled.flatMap(([, rs]) => rs), layout, id) }]
      : [];
  return { title, layout, sections };
}

/** Every request id placed in the deck, in order. */
export function deckIds(deck: Deck): string[] {
  return deck.sections.flatMap((s) => s.slides.flatMap((sl) => sl.ids));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Validates an untrusted deck from the client. Returns a clean copy or null. */
export function parseDeck(input: unknown): Deck | null {
  if (!input || typeof input !== "object") return null;
  const d = input as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "");
  const layout: SlideLayout = d.layout === "list2" ? "list2" : "list1";
  if (!Array.isArray(d.sections) || d.sections.length > LIMITS.sections) return null;
  let slideCount = 0;
  const seen = new Set<string>();
  const sections: DeckSection[] = [];
  for (const s of d.sections as unknown[]) {
    if (!s || typeof s !== "object") return null;
    const sec = s as Record<string, unknown>;
    if (!Array.isArray(sec.slides)) return null;
    const slides: DeckSlide[] = [];
    for (const sl of sec.slides as unknown[]) {
      const ids = (sl as Record<string, unknown> | null)?.ids;
      if (!Array.isArray(ids) || ids.length > capacityOf(layout)) return null;
      if (++slideCount > LIMITS.slides) return null;
      const clean: string[] = [];
      for (const i of ids) {
        if (typeof i !== "string" || !UUID.test(i) || seen.has(i.toLowerCase())) return null;
        seen.add(i.toLowerCase());
        clean.push(i.toLowerCase());
      }
      slides.push({ id: String(slideCount), ids: clean });
    }
    sections.push({ id: String(sections.length), title: str(sec.title, LIMITS.titleChars) || "Prayer Requests", slides });
  }
  if (seen.size > LIMITS.requests) return null;
  return { title: str(d.title, 100) || "Prayer Requests", layout, sections };
}
