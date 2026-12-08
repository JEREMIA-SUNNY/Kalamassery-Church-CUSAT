import { arrange, capacityOf, CUSTOM_ID, type ArrangeMode, type CustomPoint, type Deck, type DeckRequest, type SlideLayout } from "@/lib/deck";

/** Normalised editor state: slides (and the "not on slides" tray) hold request ids, sections hold slide ids. */
export interface Board {
  title: string;
  layout: SlideLayout;
  sections: { id: string; title: string; slideIds: string[] }[];
  items: Record<string, string[]>;
  /** Prayer points typed in the builder, by id (older drafts may not have this). */
  custom?: Record<string, CustomPoint>;
}

export const TRAY = "tray";

export function uid(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export const customId = () => `c-${uid()}`;

export function boardFromDeck(deck: Deck, tray: string[] = []): Board {
  const items: Record<string, string[]> = { [TRAY]: tray };
  const sections = deck.sections.map((s) => {
    for (const sl of s.slides) items[sl.id] = [...sl.ids];
    return { id: s.id, title: s.title, slideIds: s.slides.map((sl) => sl.id) };
  });
  return { title: deck.title, layout: deck.layout, sections, items };
}

export function autoBoard(reqs: DeckRequest[], mode: ArrangeMode, title: string, layout: SlideLayout, separate: boolean): Board {
  const b = boardFromDeck(arrange(reqs, mode, title, layout, separate, uid));
  if (!b.sections.length) {
    const slideId = uid();
    b.sections = [{ id: uid(), title, slideIds: [slideId] }];
    b.items[slideId] = [];
  }
  return b;
}

export function boardToDeck(b: Board): Deck {
  return {
    title: b.title,
    layout: b.layout,
    sections: b.sections.map((s) => ({ id: s.id, title: s.title, slides: s.slideIds.map((id) => ({ id, ids: b.items[id] ?? [] })) })),
    custom: Object.values(b.custom ?? {}),
  };
}

/** The container (slide id or TRAY) holding request `id`. */
export function findContainer(b: Board, id: string): string | undefined {
  return Object.keys(b.items).find((k) => b.items[k]!.includes(id));
}

/** All slide ids in deck order. */
export function slideOrder(b: Board): string[] {
  return b.sections.flatMap((s) => s.slideIds);
}

export function sectionOf(b: Board, slideId: string) {
  return b.sections.find((s) => s.slideIds.includes(slideId));
}

/**
 * Moves request `id` into slide `to` at `index` (end when omitted). Returns the same board
 * when the target is full, so callers can tell nothing happened.
 */
export function moveRequest(b: Board, id: string, to: string, index?: number): Board {
  const from = findContainer(b, id);
  if (!(to in b.items)) return b;
  if (from === to) {
    if (index === undefined) return b;
    const list = b.items[to]!.filter((x) => x !== id);
    list.splice(Math.min(index, list.length), 0, id);
    return { ...b, items: { ...b.items, [to]: list } };
  }
  if (to !== TRAY && b.items[to]!.length >= capacityOf(b.layout)) return b;
  const dst = [...b.items[to]!];
  dst.splice(index === undefined ? dst.length : Math.min(index, dst.length), 0, id);
  const items = { ...b.items, [to]: dst };
  if (from) items[from] = b.items[from]!.filter((x) => x !== id);
  return { ...b, items };
}

/** Drops ids that no longer exist, and puts requests missing from the board into the tray. */
export function reconcile(b: Board, reqs: DeckRequest[]): { board: Board; added: number } {
  const custom = Object.fromEntries(Object.entries(b.custom ?? {}).filter(([id]) => CUSTOM_ID.test(id)));
  const valid = new Set([...reqs.map((r) => r.id), ...Object.keys(custom)]);
  const items: Record<string, string[]> = {};
  const placed = new Set<string>();
  for (const [k, ids] of Object.entries(b.items)) {
    items[k] = ids.filter((i) => valid.has(i) && !placed.has(i));
    items[k].forEach((i) => placed.add(i));
  }
  const missing = reqs.filter((r) => !placed.has(r.id)).map((r) => r.id);
  items[TRAY] = [...(items[TRAY] ?? []), ...missing];
  const layout: SlideLayout = b.layout === "list2" ? "list2" : "list1";
  return { board: { ...b, layout, items, custom }, added: missing.length };
}

/** Switches layout, splitting any slide that is now over capacity into extra slides after it. */
export function relayout(b: Board, layout: SlideLayout): Board {
  const cap = capacityOf(layout);
  const items = { ...b.items };
  const sections = b.sections.map((s) => ({
    ...s,
    slideIds: s.slideIds.flatMap((id) => {
      const ids = items[id] ?? [];
      if (ids.length <= cap) return [id];
      const out: string[] = [];
      for (let i = 0; i < ids.length; i += cap) {
        const nid = i === 0 ? id : uid();
        items[nid] = ids.slice(i, i + cap);
        out.push(nid);
      }
      return out;
    }),
  }));
  return { ...b, layout, sections, items };
}

export function countPlaced(b: Board): number {
  return b.sections.reduce((n, s) => n + s.slideIds.reduce((m, id) => m + (b.items[id]?.length ?? 0), 0), 0);
}
