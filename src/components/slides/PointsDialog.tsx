"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ListPlus, PenLine, X } from "lucide-react";
import { CUSTOM_LIMITS, splitPoints } from "@/lib/deck";

export type PointsTarget = "new" | "current";

export interface PointsResult {
  points: string[];
  name: string | null;
  target: PointsTarget;
  heading: string;
}

/**
 * Type your own prayer points: one per line (pasted bullets or numbers are cleaned up).
 * In edit mode it changes a single point.
 */
export function PointsDialog({
  edit,
  canUseCurrent,
  onSubmit,
  onClose,
}: {
  edit?: { text: string; name: string | null };
  canUseCurrent: boolean;
  onSubmit: (r: PointsResult) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(edit?.text ?? "");
  const [name, setName] = useState(edit?.name ?? "");
  const [target, setTarget] = useState<PointsTarget>("new");
  const [heading, setHeading] = useState("Prayer points");
  const points = splitPoints(text);
  const tooMany = points.length > CUSTOM_LIMITS.points;
  const valid = edit ? points.length > 0 : points.length > 0 && !tooMany;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const field = "mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100";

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
        aria-labelledby="points-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          // editing keeps it one point, even if a line break was typed
          const out = edit ? [points.join(" ").slice(0, CUSTOM_LIMITS.textChars)] : points;
          onSubmit({ points: out, name: name.replace(/\s+/g, " ").trim().slice(0, CUSTOM_LIMITS.nameChars) || null, target, heading: heading.trim() || "Prayer points" });
        }}
        initial={{ y: 60, opacity: 0, scale: 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1, transition: { type: "spring", stiffness: 320, damping: 30 } }}
        exit={{ y: 40, opacity: 0 }}
        className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
      >
        <button type="button" aria-label="Close" onClick={onClose} className="absolute top-4 right-4 rounded-full p-1.5 text-muted hover:bg-violet-50">
          <X className="h-5 w-5" />
        </button>
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-violet-700 text-white shadow-lg shadow-violet-500/30">
          {edit ? <PenLine className="h-5 w-5" aria-hidden /> : <ListPlus className="h-5 w-5" aria-hidden />}
        </span>
        <h2 id="points-title" className="mt-3 font-display text-2xl italic">
          {edit ? "Edit prayer point" : "Add your own prayer points"}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {edit ? "Change the text, then save." : "Type one point per line. Each line becomes its own numbered row on the slides, just like a prayer request."}
        </p>

        <label className="mt-5 block text-sm font-semibold">
          {edit ? "Prayer point" : "Prayer points"}
          <textarea
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={edit ? 3 : 6}
            placeholder={edit ? "" : "For the youth camp next week\nFor rain in Kerala\nThanksgiving for Anu's recovery"}
            className={`${field} resize-y leading-relaxed`}
          />
        </label>
        {!edit && (
          <p className={`mt-1 text-xs ${tooMany ? "font-semibold text-red-600" : "text-muted"}`}>
            {points.length ? `${points.length} point${points.length === 1 ? "" : "s"}` : "Tip: you can paste a list. Bullets and numbers are removed for you."}
            {tooMany && ` · at most ${CUSTOM_LIMITS.points}`}
          </p>
        )}

        <label className="mt-4 block text-sm font-semibold">
          Name to show <span className="font-normal text-muted">(optional)</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={CUSTOM_LIMITS.nameChars} placeholder="e.g. Church, Pastor, Youth team" className={field} />
        </label>

        {!edit && (
          <fieldset className="mt-5">
            <legend className="text-sm font-semibold">Where should they go?</legend>
            <div className="mt-2 space-y-2">
              <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition ${target === "new" ? "border-violet-400 bg-violet-50/70 ring-4 ring-violet-100" : "border-line hover:border-violet-200"}`}>
                <input type="radio" name="target" checked={target === "new"} onChange={() => setTarget("new")} className="mt-1 accent-violet-600" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">On new slides at the end</span>
                  <span className="block text-xs text-muted">With their own heading:</span>
                  {target === "new" && (
                    <input aria-label="Heading for the new slides" value={heading} onChange={(e) => setHeading(e.target.value)} maxLength={80} className={field} />
                  )}
                </span>
              </label>
              <label
                className={`flex items-start gap-3 rounded-2xl border p-3 transition ${!canUseCurrent ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${target === "current" ? "border-violet-400 bg-violet-50/70 ring-4 ring-violet-100" : "border-line hover:border-violet-200"}`}
              >
                <input type="radio" name="target" disabled={!canUseCurrent} checked={target === "current"} onChange={() => setTarget("current")} className="mt-1 accent-violet-600" />
                <span>
                  <span className="block text-sm font-semibold">On the slide you are looking at</span>
                  <span className="block text-xs text-muted">If it gets full, the rest go on a new slide right after it.</span>
                </span>
              </label>
            </div>
          </fieldset>
        )}

        <button
          type="submit"
          disabled={!valid}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-violet-800 px-4 py-3 font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:brightness-110 disabled:opacity-50"
        >
          {edit ? "Save" : points.length > 1 ? `Add ${points.length} points` : "Add point"}
        </button>
      </motion.form>
    </motion.div>
  );
}
