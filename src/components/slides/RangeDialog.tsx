"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { CalendarDays, Columns2, EyeOff, History, Layers, Rows3, Sparkles, X } from "lucide-react";
import { addDays, formatLongDate, istDate, monthRange, weekRange } from "@/lib/dates";
import { LAYOUTS, MAX_RANGE_DAYS, type ArrangeMode, type SlideLayout } from "@/lib/deck";

export interface RangeChoice {
  from: string;
  to: string;
  mode: ArrangeMode;
  layout: SlideLayout;
  /** start every group (category / day …) on its own slides */
  separate: boolean;
}

const MODES: { id: ArrangeMode; label: string; hint: string; icon: typeof Layers }[] = [
  { id: "category", label: "By category", hint: "Health, Family, Exams… with anonymous requests kept together.", icon: Layers },
  { id: "anonymous", label: "Anonymous & named", hint: "All anonymous requests together, then named ones.", icon: EyeOff },
  { id: "day", label: "By day", hint: "In the order of the days they were sent.", icon: CalendarDays },
];

export function RangeDialog({
  initial,
  draftLabel,
  loading,
  error,
  onSubmit,
  onContinueDraft,
  onClose,
}: {
  initial?: RangeChoice;
  draftLabel?: string | null;
  loading: boolean;
  error?: string | null;
  onSubmit: (c: RangeChoice) => void;
  onContinueDraft?: () => void;
  onClose?: () => void;
}) {
  const today = istDate();
  const [from, setFrom] = useState(initial?.from ?? today);
  const [to, setTo] = useState(initial?.to ?? today);
  const [mode, setMode] = useState<ArrangeMode>(initial?.mode ?? "category");
  const [layout, setLayout] = useState<SlideLayout>(initial?.layout ?? "list1");
  const [separate, setSeparate] = useState(initial?.separate ?? false);
  const span = from && to ? (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1 : 0;
  const valid = !!from && !!to && from <= to && to <= today && span <= MAX_RANGE_DAYS;

  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const quick: { label: string; from: string; to: string }[] = [
    { label: "Today", from: today, to: today },
    { label: "Yesterday", from: addDays(today, -1), to: addDays(today, -1) },
    { label: "This week", from: weekRange(today).from, to: today },
    { label: "Last 7 days", from: addDays(today, -6), to: today },
    { label: "This month", from: monthRange(today).from, to: today },
  ];

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-night/60 backdrop-blur-sm sm:items-center sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      onClick={onClose}
    >
      <motion.form
        role="dialog"
        aria-modal="true"
        aria-labelledby="range-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !loading) onSubmit({ from, to, mode, layout, separate });
        }}
        initial={{ y: 60, opacity: 0, scale: 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1, transition: { type: "spring", stiffness: 320, damping: 30 } }}
        exit={{ y: 40, opacity: 0 }}
        className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
      >
        {onClose && (
          <button type="button" aria-label="Close" onClick={onClose} className="absolute top-4 right-4 rounded-full p-1.5 text-muted hover:bg-violet-50">
            <X className="h-5 w-5" />
          </button>
        )}
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-violet-700 text-white shadow-lg shadow-violet-500/30">
          <Sparkles className="h-5 w-5" aria-hidden />
        </span>
        <h2 id="range-title" className="mt-3 font-display text-2xl italic">
          Create prayer slides
        </h2>
        <p className="mt-1 text-sm text-muted">Which days&apos; prayer requests should go into the slides?</p>

        {draftLabel && onContinueDraft && (
          <button
            type="button"
            onClick={onContinueDraft}
            className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-3 text-left transition hover:border-violet-400"
          >
            <History className="h-5 w-5 shrink-0 text-violet-600" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-violet-900">Continue your last arrangement</span>
              <span className="block truncate text-xs text-violet-700">{draftLabel}</span>
            </span>
          </button>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {quick.map((q) => {
            const on = q.from === from && q.to === to;
            return (
              <button
                key={q.label}
                type="button"
                onClick={() => (setFrom(q.from), setTo(q.to))}
                className={`relative rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${on ? "text-white" : "bg-violet-50 text-violet-800 hover:bg-violet-100"}`}
              >
                {on && <motion.span layoutId="range-quick" className="absolute inset-0 rounded-full bg-violet-600" transition={{ type: "spring", stiffness: 500, damping: 34 }} />}
                <span className="relative">{q.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="text-xs font-semibold text-muted">
            From
            <input type="date" value={from} max={to || today} onChange={(e) => setFrom(e.target.value)} className="mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />
          </label>
          <label className="text-xs font-semibold text-muted">
            To
            <input type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} className="mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />
          </label>
        </div>
        <p className="mt-2 text-xs text-muted">
          {valid ? (from === to ? formatLongDate(from) : `${formatLongDate(from)} – ${formatLongDate(to)} · ${span} days`) : span > MAX_RANGE_DAYS ? `Pick at most ${MAX_RANGE_DAYS} days.` : "Pick a valid range."}
        </p>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold">Slide design</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(["list1", "list2"] as const).map((l) => {
              const Icon = l === "list1" ? Rows3 : Columns2;
              return (
                <label key={l} className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border p-3 transition ${layout === l ? "border-violet-400 bg-violet-50/70 ring-4 ring-violet-100" : "border-line hover:border-violet-200"}`}>
                  <input type="radio" name="layout" value={l} checked={layout === l} onChange={() => setLayout(l)} className="sr-only" />
                  <Icon className={`h-5 w-5 shrink-0 ${layout === l ? "text-violet-700" : "text-muted"}`} aria-hidden />
                  <span>
                    <span className="block text-sm font-semibold">{LAYOUTS[l].label}</span>
                    <span className="block text-xs text-muted">Up to {LAYOUTS[l].cap} per slide</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold">Start by grouping</legend>
          <div className="mt-2 space-y-2">
            {MODES.map((m) => (
              <label
                key={m.id}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition ${mode === m.id ? "border-violet-400 bg-violet-50/70 ring-4 ring-violet-100" : "border-line hover:border-violet-200"}`}
              >
                <input type="radio" name="mode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} className="sr-only" />
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${mode === m.id ? "bg-violet-600 text-white" : "bg-violet-50 text-violet-600"}`}>
                  <m.icon className="h-4.5 w-4.5" aria-hidden />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{m.label}</span>
                  <span className="block text-xs text-muted">{m.hint}</span>
                </span>
              </label>
            ))}
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-2xl border border-line p-3">
            <input type="checkbox" checked={separate} onChange={(e) => setSeparate(e.target.checked)} className="h-4 w-4 accent-violet-600" />
            <span>
              <span className="block text-sm font-semibold">Start each group on a new slide</span>
              <span className="block text-xs text-muted">Off: groups follow each other, filling every slide.</span>
            </span>
          </label>
          <p className="mt-2 text-xs text-muted">Urgent requests always come first. You can drag everything around afterwards.</p>
        </fieldset>

        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <button
          type="submit"
          disabled={!valid || loading}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-violet-800 px-4 py-3 font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:brightness-110 disabled:opacity-50"
        >
          {loading ? "Loading requests…" : "Create slides"}
        </button>
      </motion.form>
    </motion.div>
  );
}
