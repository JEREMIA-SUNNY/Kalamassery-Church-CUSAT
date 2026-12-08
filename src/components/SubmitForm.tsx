"use client";

import { useActionState, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, EyeOff, Send, UserRound } from "lucide-react";
import { submitRequest, type SubmitState } from "@/actions/submit";
import { CATEGORIES } from "@/lib/categories";
import { RichEditor } from "./RichEditor";
import { CategoryDot } from "./CategoryChip";
import { Turnstile } from "./Turnstile";
import { Select } from "./ui/Select";

export function SubmitForm({ formTime, maxChars, turnstileSiteKey }: { formTime: string; maxChars: number; turnstileSiteKey: string }) {
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitRequest, {});
  const [html, setHtml] = useState("");
  const [len, setLen] = useState(0);
  const [anonymous, setAnonymous] = useState(true);
  const [urgent, setUrgent] = useState(false);
  const tooLong = len > maxChars;

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="ft" value={formTime} />
      <input type="hidden" name="body" value={html} />
      <input type="hidden" name="anonymous" value={anonymous ? "1" : "0"} />
      {/* Honeypot: hidden from people and assistive tech; bots fill it in */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <div>
        <p className="mb-1.5 text-sm font-semibold">
          Your Prayer Request <span className="text-red-500">*</span>
        </p>
        <RichEditor
          maxChars={maxChars}
          invalid={!!state.fieldErrors?.body}
          onChange={(h, l) => {
            setHtml(h);
            setLen(l);
          }}
        />
        {state.fieldErrors?.body && (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {state.fieldErrors.body}
          </p>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">How should it appear?</legend>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="How should it appear?">
          <button
            type="button"
            role="radio"
            aria-label="Post anonymously"
            aria-checked={anonymous}
            onClick={() => setAnonymous(true)}
            className={`relative flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${anonymous ? "border-violet-500 text-white" : "border-line bg-white hover:bg-violet-50"}`}
          >
            {anonymous && <motion.span layoutId="anon-choice" className="absolute inset-0 rounded-xl bg-violet-600 shadow" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
            <span className="relative flex items-center gap-2">
              <EyeOff className="h-4 w-4" aria-hidden /> Anonymous
            </span>
          </button>
          <button
            type="button"
            role="radio"
            aria-label="Show my name"
            aria-checked={!anonymous}
            onClick={() => setAnonymous(false)}
            className={`relative flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${!anonymous ? "border-violet-500 text-white" : "border-line bg-white hover:bg-violet-50"}`}
          >
            {!anonymous && <motion.span layoutId="anon-choice" className="absolute inset-0 rounded-xl bg-violet-600 shadow" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
            <span className="relative flex items-center gap-2">
              <UserRound className="h-4 w-4" aria-hidden /> My name
            </span>
          </button>
        </div>
        {/* The name field is removed entirely (not just disabled) while anonymous */}
        <AnimatePresence initial={false}>
        {!anonymous && (
          <motion.div
            key="name"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
          <div className="pt-3">
            <label htmlFor="name" className="text-sm font-medium">
              Your name
            </label>
            <input
              id="name"
              name="name"
              maxLength={60}
              autoComplete="name"
              className="mt-1 w-full rounded-xl border border-line bg-white px-4 py-2.5 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
            />
            {state.fieldErrors?.name && (
              <p role="alert" className="mt-1 text-sm text-red-600">
                {state.fieldErrors.name}
              </p>
            )}
          </div>
          </motion.div>
        )}
        </AnimatePresence>
      </fieldset>
      <Select
        name="category"
        label={
          <>
            Category <span className="font-normal text-muted">(optional)</span>
          </>
        }
        placeholder="No category"
        options={[{ value: "", label: "No category", icon: <CategoryDot category={null} /> }, ...CATEGORIES.map((c) => ({ value: c.id, label: c.label, icon: <CategoryDot category={c.id} /> }))]}
      />
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-line bg-white p-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${urgent ? "bg-red-500 text-white" : "bg-red-50 text-red-500"}`}>
          <AlertTriangle className="h-4.5 w-4.5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span id="urgent-label" className="block text-sm font-semibold">
            Urgent
          </span>
          <span className="block text-xs text-muted">Can&apos;t wait for tomorrow&apos;s list. An admin decides whether to notify the group.</span>
        </span>
        {urgent && <input type="hidden" name="urgent" value="1" />}
        <button
          type="button"
          role="switch"
          aria-checked={urgent}
          aria-labelledby="urgent-label"
          onClick={() => setUrgent((u) => !u)}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${urgent ? "bg-red-500" : "bg-slate-200"}`}
        >
          <motion.span
            layout
            transition={{ type: "spring", stiffness: 600, damping: 32 }}
            className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow ${urgent ? "right-1" : "left-1"}`}
          />
        </button>
      </div>

      {turnstileSiteKey && <Turnstile siteKey={turnstileSiteKey} resetKey={state} />}

      <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
        Once submitted, a request can&apos;t be edited or deleted by you{anonymous ? " — anonymous requests can't be traced back to you." : "."}
      </p>

      <AnimatePresence>
        {state.error && (
          <motion.p
            key={state.error}
            role="alert"
            initial={{ opacity: 0, x: 0 }}
            animate={{ opacity: 1, x: [0, -8, 8, -5, 5, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {state.error}
          </motion.p>
        )}
      </AnimatePresence>

      <motion.button
        type="submit"
        whileHover={!pending && len && !tooLong ? { scale: 1.01 } : undefined}
        whileTap={!pending && len && !tooLong ? { scale: 0.97 } : undefined}
        disabled={pending || !len || tooLong}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-violet-800 px-4 py-3.5 font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <motion.span animate={pending ? { x: [0, 6, 0], y: [0, -4, 0] } : { x: 0, y: 0 }} transition={pending ? { repeat: Infinity, duration: 0.8 } : undefined}>
          <Send className="h-4.5 w-4.5" aria-hidden />
        </motion.span>
        {pending ? "Submitting…" : "Submit Prayer Request"}
      </motion.button>
    </form>
  );
}
