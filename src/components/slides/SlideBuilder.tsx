"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, CalendarDays, Columns2, Download, Inbox, ListPlus, Lightbulb, PenLine, Plus, RotateCcw, Rows3, Search, Trash2, X } from "lucide-react";
import { loadDeckRequests } from "@/actions/slides";
import { categoryLabel } from "@/lib/categories";
import { formatLongDate } from "@/lib/dates";
import { capacityOf, catStyle, customToDeckRequest, fitSlide, LAYOUTS, type CustomPoint, type DeckRequest, type SlideLayout } from "@/lib/deck";
import { CategoryDot } from "../CategoryChip";
import { compactLines } from "@/lib/text";
import { toast } from "../ui/toast";
import { autoBoard, boardToDeck, countPlaced, customId, findContainer, moveRequest, reconcile, relayout, sectionOf, slideOrder, TRAY, uid, type Board } from "./board";
import { PointsDialog, type PointsResult } from "./PointsDialog";
import { RangeDialog, type RangeChoice } from "./RangeDialog";

const DRAFT_KEY = "pg_slides_draft";
const HELP_KEY = "pg_slides_help_hidden";
const LIB = "lib:";
const THUMB = "thumb:";
const CANVAS = "canvas";

interface Draft {
  range: RangeChoice;
  board: Board;
  savedAt: number;
}

function readDraft(): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as Draft | null;
    if (!d?.board?.items || !d.range?.from) return null;
    d.range = { ...d.range, layout: d.range.layout ?? "list1", separate: d.range.separate ?? false };
    return d;
  } catch {
    return null;
  }
}

function rangeText(r: { from: string; to: string }) {
  return r.from === r.to ? formatLongDate(r.from) : `${formatLongDate(r.from)} – ${formatLongDate(r.to)}`;
}

const stripLib = (id: string) => (id.startsWith(LIB) ? id.slice(LIB.length) : id);

// Rows win over the slide / list areas that contain them; keyboard drags fall back to closest centre.
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  if (!hits.length) return closestCenter(args);
  const specific = hits.filter((h) => h.id !== CANVAS && h.id !== TRAY);
  return specific.length ? specific : hits;
};

type Ops = {
  renameSection: (secId: string, t: string) => void;
  moveSection: (i: number, d: -1 | 1) => void;
  deleteSection: (secId: string) => void;
  addSection: () => void;
  addSlide: (secId: string, after?: string) => void;
  moveSlide: (slideId: string, d: -1 | 1) => void;
  deleteSlide: (slideId: string) => void;
};

export function SlideBuilder({ groupName }: { groupName: string }) {
  const [range, setRange] = useState<RangeChoice | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [reqs, setReqs] = useState<Record<string, DeckRequest>>({});
  const [dialog, setDialog] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, start] = useTransition();
  const [downloading, setDownloading] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [points, setPoints] = useState<null | { edit?: string }>(null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state, read after hydration
    setDraft(readDraft());
    setHelp(localStorage.getItem(HELP_KEY) !== "1");
  }, []);

  // autosave the arrangement on this device
  useEffect(() => {
    if (board && range) localStorage.setItem(DRAFT_KEY, JSON.stringify({ range, board, savedAt: Date.now() } satisfies Draft));
  }, [board, range]);

  const load = (choice: RangeChoice, restore?: Board) =>
    start(async () => {
      setError(null);
      const res = await loadDeckRequests(choice.from, choice.to);
      if (!res.ok) return setError(res.error);
      setReqs(Object.fromEntries(res.requests.map((r) => [r.id, r])));
      if (restore) {
        const { board: b, added } = reconcile(restore, res.requests);
        setBoard(b);
        if (added) toast(true, `${added} new request${added === 1 ? "" : "s"} not on a slide yet`);
      } else {
        setBoard(autoBoard(res.requests, choice.mode, "Prayer Requests", choice.layout, choice.separate));
      }
      setSel(null);
      setRange(choice);
      setDialog(false);
    });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const update = (fn: (b: Board) => Board) => setBoard((b) => (b ? fn(b) : b));

  // submitted requests plus the prayer points typed here, so both are shown and moved the same way
  const allReqs = useMemo(() => {
    const out = { ...reqs };
    for (const p of Object.values(board?.custom ?? {})) out[p.id] = customToDeckRequest(p);
    return out;
  }, [reqs, board?.custom]);

  const order = useMemo(() => (board ? slideOrder(board) : []), [board]);
  const current = sel && order.includes(sel) ? sel : (order[0] ?? null);

  /** Moves a request, telling the user when the target slide is full. */
  const place = (id: string, to: string, index?: number) => {
    if (!board) return;
    const next = moveRequest(board, id, to, index);
    if (next === board && findContainer(board, id) !== to) toast(false, `A slide holds up to ${capacityOf(board.layout)} requests in this design`);
    else setBoard(next);
  };

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));

  // Every move happens on drop. Nothing changes while hovering, so a drag can't loop re-renders.
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    if (!board || !over || !current) return;
    const a = String(active.id);
    const fromLibrary = a.startsWith(LIB);
    const id = stripLib(a);
    const o = String(over.id);
    if (o === TRAY) {
      if (!fromLibrary) place(id, TRAY);
    } else if (o.startsWith(THUMB)) {
      place(id, o.slice(THUMB.length));
    } else if (o === CANVAS) {
      place(id, current);
    } else if (o !== a) {
      const at = (board.items[current] ?? []).indexOf(stripLib(o));
      if (at >= 0) place(id, current, at);
    }
  };

  const ops: Ops = {
    renameSection: (secId, title) => update((b) => ({ ...b, sections: b.sections.map((s) => (s.id === secId ? { ...s, title } : s)) })),
    moveSection: (i, d) =>
      update((b) => {
        const sections = [...b.sections];
        [sections[i], sections[i + d]] = [sections[i + d]!, sections[i]!];
        return { ...b, sections };
      }),
    deleteSection: (secId) =>
      update((b) => {
        const sec = b.sections.find((s) => s.id === secId)!;
        const items: Record<string, string[]> = { ...b.items, [TRAY]: [...b.items[TRAY]!, ...sec.slideIds.flatMap((sl) => b.items[sl] ?? [])] };
        sec.slideIds.forEach((sl) => delete items[sl]);
        return { ...b, items, sections: b.sections.filter((s) => s.id !== secId) };
      }),
    addSection: () => {
      const slideId = uid();
      update((b) => ({ ...b, items: { ...b.items, [slideId]: [] }, sections: [...b.sections, { id: uid(), title: "New section", slideIds: [slideId] }] }));
      setSel(slideId);
    },
    addSlide: (secId, after) => {
      const slideId = uid();
      update((b) => ({
        ...b,
        items: { ...b.items, [slideId]: [] },
        sections: b.sections.map((s) => {
          if (s.id !== secId) return s;
          const ids = [...s.slideIds];
          ids.splice(after ? ids.indexOf(after) + 1 : ids.length, 0, slideId);
          return { ...s, slideIds: ids };
        }),
      }));
      setSel(slideId);
    },
    moveSlide: (slideId, d) =>
      update((b) => ({
        ...b,
        sections: b.sections.map((s) => {
          const i = s.slideIds.indexOf(slideId);
          if (i < 0 || i + d < 0 || i + d >= s.slideIds.length) return s;
          const ids = [...s.slideIds];
          [ids[i], ids[i + d]] = [ids[i + d]!, ids[i]!];
          return { ...s, slideIds: ids };
        }),
      })),
    deleteSlide: (slideId) =>
      update((b) => {
        const items: Record<string, string[]> = { ...b.items, [TRAY]: [...b.items[TRAY]!, ...(b.items[slideId] ?? [])] };
        delete items[slideId];
        return { ...b, items, sections: b.sections.map((s) => ({ ...s, slideIds: s.slideIds.filter((x) => x !== slideId) })).filter((s) => s.slideIds.length) };
      }),
  };

  /** Adds typed points to the slide being viewed (overflow on new slides after it) or on new slides at the end. */
  const addPoints = (r: PointsResult) => {
    if (!board) return;
    const cap = capacityOf(board.layout);
    const made: CustomPoint[] = r.points.map((text) => ({ id: customId(), text, name: r.name }));
    const custom = { ...board.custom };
    for (const p of made) custom[p.id] = p;
    const items = { ...board.items };
    let ids = made.map((p) => p.id);
    let sections = board.sections;
    let first: string | null = null;
    const chunk = () => {
      const out: string[] = [];
      for (; ids.length; ids = ids.slice(cap)) {
        const id = uid();
        items[id] = ids.slice(0, cap);
        out.push(id);
      }
      return out;
    };
    if (r.target === "current" && current) {
      const room = Math.max(0, cap - (items[current]?.length ?? 0));
      if (room) {
        items[current] = [...(items[current] ?? []), ...ids.slice(0, room)];
        ids = ids.slice(room);
        first = current;
      }
      const extra = chunk();
      first ??= extra[0] ?? null;
      sections = sections.map((sec) => {
        const i = sec.slideIds.indexOf(current);
        return i < 0 ? sec : { ...sec, slideIds: [...sec.slideIds.slice(0, i + 1), ...extra, ...sec.slideIds.slice(i + 1)] };
      });
    } else {
      const slides = chunk();
      first = slides[0] ?? null;
      sections = [...sections, { id: uid(), title: r.heading, slideIds: slides }];
    }
    setBoard({ ...board, custom, items, sections });
    setSel(first);
    setPoints(null);
    toast(true, `${made.length} prayer point${made.length === 1 ? "" : "s"} added`);
  };

  const editPoint = (id: string, r: PointsResult) => {
    update((b) => ({ ...b, custom: { ...b.custom, [id]: { id, text: r.points[0]!, name: r.name } } }));
    setPoints(null);
  };

  const deletePoint = (id: string) =>
    update((b) => {
      const custom = { ...b.custom };
      delete custom[id];
      return { ...b, custom, items: Object.fromEntries(Object.entries(b.items).map(([k, v]) => [k, v.filter((x) => x !== id)])) };
    });

  const download = async () => {
    if (!board || !range) return;
    setDownloading(true);
    try {
      const res = await fetch("/api/export/slides", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: range.from, to: range.to, deck: boardToDeck(board) }),
      });
      if (!res.ok) throw new Error(res.status === 429 ? "Too many downloads — try again in a while" : "Couldn't create the slides");
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "prayer-requests.pptx";
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast(true, "PowerPoint downloaded");
    } catch (e) {
      toast(false, e instanceof Error ? e.message : "Download failed");
    } finally {
      setDownloading(false);
    }
  };

  const placed = board ? countPlaced(board) : 0;
  const activeReq = activeId ? allReqs[stripLib(activeId)] : null;

  // slide number of every request, and the running number each slide starts at (numbers continue across slides)
  const { slideNo, startNo, filled } = useMemo(() => {
    const slideNo: Record<string, number> = {};
    const startNo: Record<string, number> = {};
    let n = 1;
    let filled = 0;
    if (board)
      order.forEach((id, i) => {
        const ids = board.items[id] ?? [];
        startNo[id] = n;
        n += ids.length;
        if (ids.length) filled++;
        for (const r of ids) slideNo[r] = i + 1;
      });
    return { slideNo, startNo, filled };
  }, [board, order]);

  return (
    <div className="mx-auto flex max-w-[110rem] flex-col px-4 py-5 sm:px-6 lg:h-dvh" style={{ "--chrome": help && board ? "31rem" : "19rem" } as React.CSSProperties}>
      <AnimatePresence>
        {dialog && (
          <RangeDialog
            key="range"
            initial={range ?? undefined}
            loading={loading}
            error={error}
            draftLabel={!board && draft ? `${rangeText(draft.range)} · saved ${new Date(draft.savedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : null}
            onContinueDraft={draft ? () => load(draft.range, draft.board) : undefined}
            onSubmit={(c) => load(c)}
            onClose={board ? () => setDialog(false) : undefined}
          />
        )}
        {points && board && (
          <PointsDialog
            key="points"
            edit={points.edit ? board.custom?.[points.edit] : undefined}
            canUseCurrent={!!current}
            onClose={() => setPoints(null)}
            onSubmit={(r) => (points.edit ? editPoint(points.edit, r) : addPoints(r))}
          />
        )}
      </AnimatePresence>

      {/* toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-3xl italic">Create Slides</h1>
          {range && board ? (
            <button type="button" onClick={() => setDialog(true)} className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-sm text-muted hover:border-violet-300 hover:text-violet-700">
              <CalendarDays className="h-4 w-4" aria-hidden /> {rangeText(range)} · {Object.keys(reqs).length} requests
              <span className="font-semibold text-violet-700">Change</span>
            </button>
          ) : (
            <p className="mt-1 text-sm text-muted">Arrange the prayer requests into slides for the meeting.</p>
          )}
        </div>
        {board && (
          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="Slide design" className="flex rounded-full border border-line bg-white p-0.5">
              {(["list1", "list2"] as SlideLayout[]).map((l) => {
                const Icon = l === "list1" ? Rows3 : Columns2;
                const on = board.layout === l;
                return (
                  <button
                    key={l}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      if (on) return;
                      setBoard(relayout(board, l));
                      toast(true, `Up to ${LAYOUTS[l].cap} per slide now. Use Auto-arrange to re-fill the slides.`);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${on ? "bg-violet-600 text-white" : "text-muted hover:text-violet-700"}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden /> {LAYOUTS[l].label}
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => setPoints({})} className="inline-flex items-center gap-1.5 rounded-full border border-violet-300 bg-violet-50 px-3.5 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-100">
              <ListPlus className="h-4 w-4" aria-hidden /> Add prayer points
            </button>
            <AnimatePresence mode="wait" initial={false}>
              {confirmReset ? (
                <motion.div key="confirm" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 py-1 pr-1 pl-3 text-sm">
                  Start over?
                  <button type="button" onClick={() => setConfirmReset(false)} className="rounded-full px-2.5 py-1 hover:bg-amber-100">
                    No
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const fresh = autoBoard(Object.values(reqs), range!.mode, board.title, board.layout, range!.separate);
                      const mine = Object.keys(board.custom ?? {});
                      setBoard({ ...fresh, custom: board.custom, items: { ...fresh.items, [TRAY]: [...(fresh.items[TRAY] ?? []), ...mine] } });
                      setSel(null);
                      setConfirmReset(false);
                    }}
                    className="rounded-full bg-amber-500 px-2.5 py-1 font-semibold text-white"
                  >
                    Yes, re-arrange
                  </button>
                </motion.div>
              ) : (
                <motion.button key="reset" type="button" onClick={() => setConfirmReset(true)} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-sm font-medium hover:border-violet-300">
                  <RotateCcw className="h-4 w-4" aria-hidden /> Auto-arrange
                </motion.button>
              )}
            </AnimatePresence>
            <button
              type="button"
              onClick={download}
              disabled={downloading || !placed}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 to-violet-800 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:brightness-110 disabled:opacity-50"
            >
              <Download className="h-4 w-4" aria-hidden /> {downloading ? "Creating…" : "Download PowerPoint"}
            </button>
          </div>
        )}
      </div>

      {board && help && (
        <div className="mt-3 flex shrink-0 items-start gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 px-4 py-3 text-sm text-violet-950">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-violet-600" aria-hidden />
          <ol className="grid flex-1 gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-4">
            <li><b>1.</b> The requests are already on slides for you. The big picture shows one slide.</li>
            <li><b>2.</b> Tap a small slide at the bottom to see it. Tap <b>+</b> on a request on the left to put it on that slide.</li>
            <li><b>3.</b> Tap <b>✕</b> on a row to take it off, or drag rows to change the order.</li>
            <li><b>4.</b> Use <b>Add prayer points</b> to type your own, then <b>Download PowerPoint</b>.</li>
          </ol>
          <button
            type="button"
            aria-label="Hide these tips"
            title="Hide these tips"
            onClick={() => {
              localStorage.setItem(HELP_KEY, "1");
              setHelp(false);
            }}
            className="rounded-full p-1 text-violet-700 hover:bg-violet-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {board && (
        <DndContext sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
          <div className="mt-4 grid min-h-0 flex-1 gap-4 lg:grid-cols-[19rem_minmax(0,1fr)]">
            <Library
              reqs={allReqs}
              board={board}
              slideNo={slideNo}
              current={current}
              onAdd={(id) => current && place(id, current)}
              onJump={(n) => setSel(order[n - 1] ?? null)}
              onEditPoint={(id) => setPoints({ edit: id })}
              onDeletePoint={deletePoint}
              onNewPoints={() => setPoints({})}
            />

            <div className="flex min-h-0 min-w-0 flex-col gap-3">
              {current ? (
                <Editor
                  board={board}
                  slideId={current}
                  reqs={allReqs}
                  groupName={groupName}
                  rangeLabel={range ? rangeText(range) : ""}
                  startNo={startNo[current] ?? 1}
                  page={order.indexOf(current) + 2}
                  pages={order.length + 2}
                  onTitle={(t) => update((b) => ({ ...b, title: t }))}
                  onRename={ops.renameSection}
                  onRemove={(id) => place(id, TRAY)}
                  onAddSlide={() => ops.addSlide(sectionOf(board, current)!.id, current)}
                  onDeleteSlide={() => ops.deleteSlide(current)}
                  onNewPoints={() => setPoints({})}
                />
              ) : (
                <p className="rounded-2xl border border-dashed border-line bg-white py-10 text-center text-sm text-muted">No slides yet. Add a section below.</p>
              )}
              <p className="text-xs text-muted">
                <b className="text-ink">{placed}</b> of {Object.keys(allReqs).length} items on <b className="text-ink">{filled}</b> slides · tap a small slide below to open it, or drag a row onto it to move it there
              </p>
              <Filmstrip board={board} current={current} onSelect={setSel} ops={ops} />
            </div>
          </div>

          <DragOverlay dropAnimation={{ duration: 160, easing: "cubic-bezier(0.22,1,0.36,1)" }}>{activeReq ? <Chip r={activeReq} overlay /> : null}</DragOverlay>
        </DndContext>
      )}

      {!board && !dialog && (
        <div className="mt-10 rounded-3xl border border-dashed border-line bg-white py-14 text-center">
          <p className="text-sm text-muted">Choose the days to start arranging.</p>
          <button type="button" onClick={() => setDialog(true)} className="mt-3 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white">
            Choose days
          </button>
        </div>
      )}
    </div>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-lg p-1.5 transition-colors disabled:opacity-30 ${danger ? "text-muted hover:bg-red-50 hover:text-red-600" : "text-muted hover:bg-violet-50 hover:text-violet-700"}`}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- left: every request in the range

function Library({
  reqs,
  board,
  slideNo,
  current,
  onAdd,
  onJump,
  onEditPoint,
  onDeletePoint,
  onNewPoints,
}: {
  reqs: Record<string, DeckRequest>;
  board: Board;
  slideNo: Record<string, number>;
  current: string | null;
  onAdd: (id: string) => void;
  onJump: (n: number) => void;
  onEditPoint: (id: string) => void;
  onDeletePoint: (id: string) => void;
  onNewPoints: () => void;
}) {
  const { setNodeRef, isOver, active } = useDroppable({ id: TRAY });
  const tray = board.items[TRAY] ?? [];
  const [tab, setTab] = useState<"out" | "all">(tray.length ? "out" : "all");
  const [q, setQ] = useState("");
  const all = Object.values(reqs);
  const needle = q.trim().toLowerCase();
  const shown = (tab === "out" ? tray.map((id) => reqs[id]).filter((r): r is DeckRequest => !!r) : all).filter(
    (r) => !needle || `${r.text} ${r.name ?? "anonymous"} ${categoryLabel(r.category) ?? ""}`.toLowerCase().includes(needle),
  );
  const dropping = isOver && !!active && !String(active.id).startsWith(LIB);
  const onCurrent = new Set(current ? board.items[current] : []);
  return (
    <aside
      ref={setNodeRef}
      aria-label="Prayer requests"
      className={`flex max-h-[28rem] min-h-0 flex-col rounded-3xl border-2 bg-white p-3 shadow-sm transition-colors lg:max-h-none ${dropping ? "border-violet-400 bg-violet-50/60" : "border-line"}`}
    >
      <h2 className="flex items-center gap-2 px-1 font-semibold">
        <Inbox className="h-4.5 w-4.5 text-violet-600" aria-hidden /> Prayer requests
      </h2>
      <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-violet-50 p-1 text-xs font-semibold">
        {(
          [
            ["out", `Not on slides (${tray.length})`],
            ["all", `All (${all.length})`],
          ] as const
        ).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`rounded-lg px-2 py-1.5 transition-colors ${tab === k ? "bg-white text-violet-800 shadow-sm" : "text-violet-700/70 hover:text-violet-800"}`}>
            {label}
          </button>
        ))}
      </div>
      <label className="mt-2 flex items-center gap-2 rounded-xl border border-line px-2.5 py-1.5 focus-within:border-violet-400">
        <Search className="h-4 w-4 text-muted" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search requests" aria-label="Search requests" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
      </label>
      <button type="button" onClick={onNewPoints} className="mt-2 flex items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-violet-200 py-2 text-xs font-semibold text-violet-700 hover:border-violet-400 hover:bg-violet-50">
        <ListPlus className="h-4 w-4" aria-hidden /> Type your own prayer points
      </button>
      {dropping && <p className="mt-2 rounded-xl border border-dashed border-violet-400 py-2 text-center text-xs font-semibold text-violet-700">Drop to take it off the slides</p>}
      <div className="mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5 pb-1">
        {shown.map((r) => (
          <LibraryItem
            key={r.id}
            r={r}
            slide={slideNo[r.id]}
            onCurrent={onCurrent.has(r.id)}
            canAdd={!!current}
            onAdd={() => onAdd(r.id)}
            onJump={onJump}
            onEdit={r.custom ? () => onEditPoint(r.id) : undefined}
            onDelete={r.custom ? () => onDeletePoint(r.id) : undefined}
          />
        ))}
        {!shown.length && (
          <p className="rounded-xl border border-dashed border-line py-6 text-center text-xs text-muted">{needle ? "No matches" : tab === "out" ? "Every request is on a slide ✓" : "No requests in this range"}</p>
        )}
      </div>
    </aside>
  );
}

function LibraryItem({
  r,
  slide,
  onCurrent,
  canAdd,
  onAdd,
  onJump,
  onEdit,
  onDelete,
}: {
  r: DeckRequest;
  slide?: number;
  onCurrent: boolean;
  canAdd: boolean;
  onAdd: () => void;
  onJump: (n: number) => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: LIB + r.id });
  return (
    <div ref={setNodeRef} className={`relative shrink-0 ${isDragging ? "opacity-40" : ""}`}>
      <Chip r={r} handle={{ ...attributes, ...listeners }} />
      <div className="absolute right-2 bottom-1.5 flex items-center gap-1">
        {onEdit && (
          <button type="button" onClick={onEdit} aria-label="Edit this prayer point" title="Edit" className="rounded-full p-0.5 text-muted hover:bg-violet-50 hover:text-violet-700">
            <PenLine className="h-3.5 w-3.5" />
          </button>
        )}
        {onDelete && (
          <button type="button" onClick={onDelete} aria-label="Delete this prayer point" title="Delete" className="rounded-full p-0.5 text-muted hover:bg-red-50 hover:text-red-600">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
        {slide ? (
          <button type="button" onClick={() => onJump(slide)} className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${onCurrent ? "bg-violet-600 text-white" : "bg-violet-50 text-violet-700 hover:bg-violet-100"}`}>
            Slide {slide}
          </button>
        ) : (
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">Not on slides</span>
        )}
        {canAdd && !onCurrent && (
          <button type="button" onClick={onAdd} aria-label="Add to this slide" title="Add to this slide" className="rounded-full bg-violet-600 p-0.5 text-white shadow hover:bg-violet-700">
            <Plus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

function Chip({ r, handle, overlay }: { r: DeckRequest; handle?: Record<string, unknown>; overlay?: boolean }) {
  return (
    <div
      {...handle}
      aria-label={`${r.anonymous ? "Anonymous" : r.name}: ${r.text.slice(0, 80)}`}
      className={`flex cursor-grab touch-none gap-2 rounded-xl border bg-white p-2 text-left select-none active:cursor-grabbing ${
        overlay ? "w-72 rotate-1 border-violet-300 shadow-2xl shadow-violet-900/25" : "border-line pb-7 shadow-sm hover:border-violet-300"
      } ${r.urgent ? "ring-1 ring-red-200" : ""}`}
    >
      <span className="shrink-0 pt-0.5">
        <CategoryDot category={r.category} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-xs leading-snug whitespace-pre-line text-ink">{compactLines(r.text)}</span>
        <span className="mt-0.5 block text-[10px] text-muted">
          {r.custom && <span className="mr-1 rounded bg-violet-100 px-1 py-px font-semibold text-violet-800">Your point</span>}
          {r.custom ? r.name && <span className="font-semibold text-ink">{r.name}</span> : <span className={r.anonymous ? "italic" : "font-semibold text-ink"}>{r.anonymous ? "Anonymous" : r.name}</span>}
          {categoryLabel(r.category) && <> · {categoryLabel(r.category)}</>}
          {r.urgent && <span className="font-semibold text-red-600"> · Urgent</span>}
        </span>
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- right: the selected slide, drawn like the PowerPoint

/** Slide inches → container width units (a 13.33in slide is 100cqw). */
const cq = (inches: number) => `${(inches * 7.5).toFixed(3)}cqw`;
/** Points → container width units. */
const pt = (size: number) => `${(size * 0.10417).toFixed(3)}cqw`;

function Editor({
  board,
  slideId,
  reqs,
  groupName,
  rangeLabel,
  startNo,
  page,
  pages,
  onTitle,
  onRename,
  onRemove,
  onAddSlide,
  onDeleteSlide,
  onNewPoints,
}: {
  board: Board;
  slideId: string;
  reqs: Record<string, DeckRequest>;
  groupName: string;
  rangeLabel: string;
  startNo: number;
  page: number;
  pages: number;
  onTitle: (t: string) => void;
  onRename: (secId: string, t: string) => void;
  onRemove: (id: string) => void;
  onAddSlide: () => void;
  onDeleteSlide: () => void;
  onNewPoints: () => void;
}) {
  const sec = sectionOf(board, slideId)!;
  const idx = sec.slideIds.indexOf(slideId);
  const rows = (board.items[slideId] ?? []).map((id) => reqs[id]).filter((r): r is DeckRequest => !!r);
  const { setNodeRef, isOver, active } = useDroppable({ id: CANVAS });
  const cap = capacityOf(board.layout);
  const fit = fitSlide(
    rows.map((r) => r.text),
    board.layout,
  );
  const incoming = isOver && !!active && String(active.id).startsWith(LIB);
  return (
    <section aria-label="Selected slide" className="flex min-h-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-48 flex-1 items-center gap-2 rounded-xl border border-line bg-white px-3 py-1.5 focus-within:border-violet-400">
          <span className="text-[10px] font-bold tracking-widest text-muted uppercase">Heading</span>
          <input aria-label="Section title" value={sec.title} maxLength={80} onChange={(e) => onRename(sec.id, e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none" />
        </label>
        <label className="flex min-w-48 flex-1 items-center gap-2 rounded-xl border border-line bg-white px-3 py-1.5 focus-within:border-violet-400">
          <span className="text-[10px] font-bold tracking-widest text-muted uppercase">Deck title</span>
          <input aria-label="Deck title" value={board.title} maxLength={100} onChange={(e) => onTitle(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${rows.length >= cap ? "bg-amber-100 text-amber-800" : "bg-violet-100 text-violet-800"}`}>
          {rows.length}/{cap} on this slide
        </span>
        <IconBtn label="New slide after this one" onClick={onAddSlide}>
          <Plus className="h-4 w-4" />
        </IconBtn>
        <IconBtn label="Delete this slide" danger onClick={onDeleteSlide}>
          <Trash2 className="h-4 w-4" />
        </IconBtn>
      </div>

      <div style={{ containerType: "inline-size" }} className="mx-auto w-full max-w-[max(36rem,calc((100dvh-var(--chrome))*16/9))] min-w-0">
        <div
          ref={setNodeRef}
          className={`relative aspect-video w-full overflow-hidden rounded-xl bg-[#F5F2FC] shadow-lg ring-2 transition-shadow ${incoming ? "ring-violet-500" : "ring-violet-100"}`}
          style={{ fontFamily: "'Segoe UI', system-ui, sans-serif" }}
        >
          <div className="absolute inset-y-0 left-0 bg-violet-600" style={{ width: cq(0.18) }} />
          {/* header */}
          <div className="absolute flex items-center" style={{ left: cq(0.45), top: cq(0.3), right: cq(0.43), height: cq(0.62), gap: cq(0.15) }}>
            <span className="flex shrink-0 items-center justify-center bg-violet-600" style={{ width: cq(0.62), height: cq(0.62), borderRadius: cq(0.12), fontSize: pt(20) }}>
              🙏
            </span>
            <span className="min-w-0 flex-1 truncate whitespace-pre">
              <b className="text-[#6B45CF]" style={{ fontSize: pt(26) }}>
                {sec.title || "Prayer Requests"}
                {sec.slideIds.length > 1 && `  ·  ${idx + 1} of ${sec.slideIds.length}`}
              </b>
              <span className="text-[#C9C2DB]" style={{ fontSize: pt(18) }}>
                {"   |   "}
              </span>
              <span className="text-[#6B6680]" style={{ fontSize: pt(15) }}>
                {rangeLabel}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-[#6B45CF] text-center font-bold text-white" style={{ width: cq(2.05), fontSize: pt(15), padding: `${cq(0.08)} 0` }}>
              {rows.length} Request{rows.length === 1 ? "" : "s"}
            </span>
          </div>
          {/* panel */}
          <div className="absolute border border-[#EBE6F5] bg-white" style={{ left: cq(0.45), top: cq(1.1), width: cq(12.45), height: cq(5.62), borderRadius: cq(0.14) }}>
            {rows.length ? (
              <SortableContext id={slideId} items={rows.map((r) => r.id)} strategy={board.layout === "list1" ? verticalListSortingStrategy : rectSortingStrategy}>
                <SlideRows rows={rows} layout={board.layout} fit={fit} startNo={startNo} onRemove={onRemove} />
              </SortableContext>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-1 text-[#6B6680]" style={{ fontSize: pt(18) }}>
                <Plus style={{ width: cq(0.5), height: cq(0.5) }} aria-hidden />
                Tap + on a request on the left, or drag it here
                <button type="button" onClick={onNewPoints} className="mt-2 rounded-full bg-violet-600 font-semibold text-white hover:bg-violet-700" style={{ fontSize: pt(14), padding: `${cq(0.1)} ${cq(0.3)}` }}>
                  Type your own prayer points
                </button>
              </div>
            )}
          </div>
          {/* footer */}
          <span className="absolute text-[#6B6680]" style={{ left: cq(0.6), top: cq(6.95), fontSize: pt(13) }}>
            {groupName}
          </span>
          <span className="absolute text-[#6B6680]" style={{ right: cq(0.43), top: cq(6.95), fontSize: pt(13) }}>
            Page {page} of {pages}
          </span>
        </div>
      </div>
      {!fit.fits && <p className="text-center text-xs font-medium text-amber-700">This slide is very full, so the text will be small. Consider moving a few requests to another slide.</p>}
    </section>
  );
}

function SlideRows({ rows, layout, fit, startNo, onRemove }: { rows: DeckRequest[]; layout: SlideLayout; fit: ReturnType<typeof fitSlide>; startNo: number; onRemove: (id: string) => void }) {
  const L = LAYOUTS[layout];
  const split = L.cols === 2 ? Math.ceil(rows.length / 2) : rows.length;
  const cols = L.cols === 2 ? [rows.slice(0, split), rows.slice(split)] : [rows];
  return (
    <div className="relative h-full" style={{ paddingTop: cq(0.16) }}>
      {L.cols === 2 && <span className="absolute border-l border-[#EBE6F5]" style={{ left: cq(6.67 - 0.45), top: cq(0.2), bottom: cq(0.2) }} />}
      {cols.map((col, ci) => (
        <div key={ci} className="absolute flex flex-col" style={{ left: cq(L.xs[ci]! - 0.45), width: cq(L.colW), top: cq(0.16) }}>
          {col.map((r, i) => (
            <SortableRow key={r.id} r={r} n={startNo + (ci ? split : 0) + i} size={fit.size} height={fit.columns[ci]?.[i] ?? 0.6} layout={layout} last={i === col.length - 1} onRemove={() => onRemove(r.id)} />
          ))}
        </div>
      ))}
    </div>
  );
}

function SortableRow({ r, n, size, height, layout, last, onRemove }: { r: DeckRequest; n: number; size: number; height: number; layout: SlideLayout; last: boolean; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: r.id });
  const L = LAYOUTS[layout];
  const st = catStyle(r.category);
  const who = r.custom ? r.name || "Prayer point" : r.anonymous ? "Anonymous" : (r.name ?? "");
  const num = String(n).padStart(2, "0");
  const barH = Math.max(0.2, Math.min(0.4, height - 0.2));
  const at = (x: number, w: number) => ({ position: "absolute" as const, left: cq(x), width: cq(w) });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-label={`${num} ${who}: ${r.text.slice(0, 80)}`}
      style={{ transform: CSS.Translate.toString(transform), transition, height: cq(height) }}
      className={`group relative flex shrink-0 cursor-grab touch-none items-center select-none hover:bg-violet-50/70 active:cursor-grabbing ${last ? "" : "border-b border-[#F0ECF8]"} ${isDragging ? "z-10 opacity-30" : ""}`}
    >
      <span className="flex items-center justify-center font-bold" style={{ ...at(0, L.badgeW), height: cq(L.badgeH), borderRadius: cq(0.08), background: `#${st.tint}`, color: `#${st.c}`, fontSize: pt(L.num) }}>
        {num}
      </span>
      <span className="rounded-full" style={{ ...at(L.barX, 0.035), height: cq(barH), background: `#${r.urgent ? "B42318" : st.c}` }} />
      <span className="line-clamp-6 leading-[1.2] whitespace-pre-line text-[#1F1B2E]" style={{ ...at(L.textX, L.textW), fontSize: pt(size) }}>
        {compactLines(r.text)}
      </span>
      <span className="leading-tight text-[#6B6680]" style={{ ...at(L.metaX, L.metaW), fontSize: pt(L.meta) }}>
        {r.urgent && <b className="block text-[#B42318]">URGENT</b>}
        <span className={r.anonymous ? "" : "font-bold text-[#1F1B2E]"}>{who}</span>
        {categoryLabel(r.category) && (L.cols === 1 ? <> · {categoryLabel(r.category)}</> : <span className="block">{categoryLabel(r.category)}</span>)}
      </span>
      {!r.custom && (
        <span className="rounded-full bg-[#F1ECFF] text-center font-bold whitespace-nowrap text-[#5B3FB8]" style={{ ...at(L.pillX, L.pillW), fontSize: pt(L.pill), padding: `${cq(0.04)} 0` }}>
          🙏 {r.prayed}
        </span>
      )}
      <button
        type="button"
        aria-label="Take off this slide"
        title="Take off this slide"
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        onClick={onRemove}
        className="absolute top-1/2 right-0 hidden -translate-y-1/2 rounded-full border border-line bg-white p-1 text-muted shadow hover:text-red-600 group-hover:block focus-visible:block [@media(hover:none)]:block"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- bottom: slide thumbnails, grouped by section

function Filmstrip({ board, current, onSelect, ops }: { board: Board; current: string | null; onSelect: (id: string) => void; ops: Ops }) {
  let n = 0;
  return (
    <div className="shrink-0 overflow-x-auto rounded-2xl border border-line bg-white/80 p-2.5">
      <div className="flex w-max items-stretch gap-3">
        {board.sections.map((sec, si) => (
          <div key={sec.id} className="flex flex-col gap-1.5 rounded-xl bg-violet-50/70 p-1.5">
            <div className="flex items-center gap-0.5 pl-1">
              <span className="max-w-44 truncate text-xs font-semibold text-violet-900" title={sec.title}>
                {sec.title || "Untitled"}
              </span>
              <span className="min-w-2 flex-1" />
              <IconBtn label={`Move section "${sec.title}" earlier`} disabled={si === 0} onClick={() => ops.moveSection(si, -1)}>
                <ArrowLeft className="h-3 w-3" />
              </IconBtn>
              <IconBtn label={`Move section "${sec.title}" later`} disabled={si === board.sections.length - 1} onClick={() => ops.moveSection(si, 1)}>
                <ArrowRight className="h-3 w-3" />
              </IconBtn>
              <IconBtn label={`Delete section "${sec.title}"`} danger onClick={() => ops.deleteSection(sec.id)}>
                <Trash2 className="h-3 w-3" />
              </IconBtn>
            </div>
            <div className="flex gap-1.5">
              {sec.slideIds.map((id, i) => (
                <Thumb
                  key={id}
                  id={id}
                  no={++n}
                  count={board.items[id]?.length ?? 0}
                  cap={capacityOf(board.layout)}
                  selected={id === current}
                  first={i === 0}
                  last={i === sec.slideIds.length - 1}
                  onSelect={() => onSelect(id)}
                  onMove={(d) => ops.moveSlide(id, d)}
                />
              ))}
              <button
                type="button"
                onClick={() => ops.addSlide(sec.id)}
                aria-label={`Add a slide to "${sec.title}"`}
                title="Add a slide"
                className="flex w-9 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-violet-200 text-violet-500 hover:border-violet-400 hover:text-violet-700"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        <button type="button" onClick={ops.addSection} className="flex shrink-0 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line px-4 text-xs font-semibold text-muted hover:border-violet-300 hover:text-violet-700">
          <Plus className="h-4 w-4" aria-hidden /> Section
        </button>
      </div>
    </div>
  );
}

function Thumb({ id, no, count, cap, selected, first, last, onSelect, onMove }: { id: string; no: number; count: number; cap: number; selected: boolean; first: boolean; last: boolean; onSelect: () => void; onMove: (d: -1 | 1) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: THUMB + id });
  const full = count >= cap;
  return (
    <div ref={setNodeRef} className="group relative">
      <button
        type="button"
        onClick={onSelect}
        aria-label={`Slide ${no}, ${count} requests`}
        aria-current={selected ? "true" : undefined}
        className={`flex h-[4.6rem] w-28 flex-col overflow-hidden rounded-lg border-2 bg-[#F5F2FC] text-left transition ${
          isOver ? (full ? "border-red-400" : "scale-105 border-violet-500 shadow-lg") : selected ? "border-violet-600 shadow-md" : "border-transparent hover:border-violet-300"
        }`}
      >
        <span className="flex items-center gap-1 px-1.5 pt-1">
          <span className="h-1.5 w-1.5 rounded-[2px] bg-violet-600" />
          <span className="h-1 w-8 rounded-full bg-violet-300" />
        </span>
        <span className="m-1 flex flex-1 flex-col justify-start gap-[3px] rounded bg-white p-1">
          {Array.from({ length: Math.min(count, 6) }, (_, i) => (
            <span key={i} className="h-[3px] rounded-full bg-[#DDD7EA]" style={{ width: `${90 - ((i * 23) % 40)}%` }} />
          ))}
          {!count && <span className="m-auto text-[9px] text-muted">empty</span>}
        </span>
      </button>
      <span className={`absolute bottom-1.5 left-1.5 rounded px-1 text-[10px] font-bold ${selected ? "bg-violet-600 text-white" : "bg-white/90 text-muted"}`}>{no}</span>
      <span className={`absolute right-1.5 bottom-1.5 rounded px-1 text-[10px] font-semibold ${full ? "bg-amber-100 text-amber-800" : "bg-white/90 text-violet-700"}`}>{count}</span>
      <div className="absolute top-0.5 right-0.5 hidden rounded-md bg-white/95 shadow group-focus-within:flex group-hover:flex">
        <button type="button" aria-label={`Move slide ${no} earlier`} disabled={first} onClick={() => onMove(-1)} className="p-0.5 text-muted hover:text-violet-700 disabled:opacity-30">
          <ArrowLeft className="h-3 w-3" />
        </button>
        <button type="button" aria-label={`Move slide ${no} later`} disabled={last} onClick={() => onMove(1)} className="p-0.5 text-muted hover:text-violet-700 disabled:opacity-30">
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
