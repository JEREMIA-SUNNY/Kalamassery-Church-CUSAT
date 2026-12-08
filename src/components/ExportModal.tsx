"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { ArrowRight, Check, Download, FileSpreadsheet, FileText, FileType2, Presentation, Wand2, X } from "lucide-react";
import { istDate, monthRange, weekRange } from "@/lib/dates";
import { easeOut, spring } from "./motion";

type Format = "xlsx" | "txt" | "pdf" | "pptx";
interface Range {
  from: string;
  to: string;
}

const Ctx = createContext<{ open: (range?: Range) => void }>({ open: () => {} });

export function useExportModal() {
  return useContext(Ctx);
}

const FORMATS: { id: Format; label: string; hint: string; icon: typeof FileText }[] = [
  { id: "pdf", label: "PDF", hint: "keeps the formatting · prayer sheet", icon: FileType2 },
  { id: "pptx", label: "PowerPoint", hint: ".pptx · grouped by category, several per slide", icon: Presentation },
  { id: "xlsx", label: "Excel", hint: ".xlsx · one row per request", icon: FileSpreadsheet },
  { id: "txt", label: "Plain text", hint: ".txt · easy to paste into WhatsApp", icon: FileText },
];

export function ExportProvider({ children }: { children: React.ReactNode }) {
  const [range, setRange] = useState<Range | null>(null);
  const open = useCallback((r?: Range) => {
    const today = istDate();
    setRange(r ?? { from: today, to: today });
  }, []);

  useEffect(() => {
    // Evening duty reminder links to /?export=today
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state, read after hydration
    if (new URLSearchParams(window.location.search).get("export") === "today") open();
  }, [open]);

  return (
    <Ctx.Provider value={{ open }}>
      {children}
      <AnimatePresence>{range && <ExportDialog key="export" initial={range} onClose={() => setRange(null)} />}</AnimatePresence>
    </Ctx.Provider>
  );
}

function ExportDialog({ initial, onClose }: { initial: Range; onClose: () => void }) {
  const [format, setFormat] = useState<Format>("pdf");
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [started, setStarted] = useState(false);
  const today = istDate();
  const valid = !!from && !!to && from <= to;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const shortcuts: { label: string; r: Range }[] = [
    { label: "Today", r: { from: today, to: today } },
    { label: "This week", r: weekRange(today) },
    { label: "This month", r: monthRange(today) },
  ];
  const href = `/api/export?${new URLSearchParams({ format, from, to })}`;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-night/50 backdrop-blur-sm sm:items-center"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        initial={{ y: 80, opacity: 0, scale: 0.96 }}
        animate={{ y: 0, opacity: 1, scale: 1, transition: spring }}
        exit={{ y: 60, opacity: 0, scale: 0.97, transition: { duration: 0.2, ease: easeOut } }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => info.offset.y > 120 && onClose()}
      >
        <div className="mx-auto -mt-2 mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" aria-hidden />
        <div className="flex items-center justify-between">
          <h2 id="export-title" className="text-lg font-semibold">
            Export prayer list
          </h2>
          <motion.button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-muted hover:bg-violet-50"
            whileHover={{ rotate: 90 }}
            whileTap={{ scale: 0.85 }}
          >
            <X className="h-5 w-5" />
          </motion.button>
        </div>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold text-ink">Format</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {FORMATS.map((f, i) => {
              const active = format === f.id;
              return (
                <motion.label
                  key={f.id}
                  className="relative flex cursor-pointer flex-col gap-1 rounded-xl border border-line px-3 py-2.5"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: 0.05 + i * 0.04, duration: 0.3, ease: easeOut } }}
                  whileTap={{ scale: 0.97 }}
                >
                  {active && (
                    <motion.span
                      layoutId="export-format-active"
                      className="absolute inset-0 rounded-xl border-2 border-violet-400 bg-violet-50"
                      transition={spring}
                    />
                  )}
                  <input type="radio" name="format" value={f.id} checked={active} onChange={() => setFormat(f.id)} className="sr-only" />
                  <span className="relative flex items-center gap-2">
                    <f.icon className="h-5 w-5 text-violet-600" aria-hidden />
                    <span className="text-sm font-semibold">{f.label}</span>
                    <AnimatePresence>
                      {active && (
                        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="ml-auto rounded-full bg-violet-600 p-0.5 text-white">
                          <Check className="h-3 w-3" aria-hidden />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                  <span className="relative text-[11px] leading-snug text-muted">{f.hint}</span>
                </motion.label>
              );
            })}
          </div>
          <AnimatePresence initial={false}>
            {format === "pptx" && (
              <motion.div key="arrange" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <Link
                  href="/slides"
                  onClick={onClose}
                  className="mt-2 flex items-center gap-2 rounded-xl border border-violet-200 bg-gradient-to-r from-violet-50 to-amber-50 px-3 py-2.5 text-sm font-semibold text-violet-800 hover:border-violet-400"
                >
                  <Wand2 className="h-4 w-4" aria-hidden /> Arrange the slides yourself
                  <ArrowRight className="ml-auto h-4 w-4" aria-hidden />
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
        </fieldset>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold text-ink">Date range</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {shortcuts.map((s) => {
              const active = from === s.r.from && to === s.r.to;
              return (
                <motion.button
                  key={s.label}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    setFrom(s.r.from);
                    setTo(s.r.to);
                  }}
                  className={`relative rounded-full border px-3 py-1 text-xs font-medium ${active ? "border-violet-500 text-white" : "border-line text-ink hover:bg-violet-50"}`}
                >
                  {active && <motion.span layoutId="export-range-active" className="absolute inset-0 rounded-full bg-violet-500" transition={spring} />}
                  <span className="relative">{s.label}</span>
                </motion.button>
              );
            })}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="text-xs text-muted">
              From
              <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="mt-1 w-full rounded-lg border border-line px-2 py-2 text-sm text-ink" />
            </label>
            <label className="text-xs text-muted">
              To
              <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="mt-1 w-full rounded-lg border border-line px-2 py-2 text-sm text-ink" />
            </label>
          </div>
        </fieldset>

        <motion.a
          href={valid ? href : undefined}
          aria-disabled={!valid}
          whileHover={valid ? { scale: 1.02 } : undefined}
          whileTap={valid ? { scale: 0.97 } : undefined}
          onClick={(e) => {
            if (!valid) return e.preventDefault();
            setStarted(true);
            setTimeout(onClose, 700);
          }}
          className={`mt-6 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl px-4 py-3 font-semibold text-white shadow-lg ${
            valid ? "bg-gradient-to-r from-violet-600 to-violet-800 shadow-violet-500/30" : "cursor-not-allowed bg-gray-300"
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            {started ? (
              <motion.span key="done" className="flex items-center gap-2" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}>
                <Check className="h-4.5 w-4.5" aria-hidden /> Downloading…
              </motion.span>
            ) : (
              <motion.span key="go" className="flex items-center gap-2" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}>
                <Download className="h-4.5 w-4.5" aria-hidden /> Generate
              </motion.span>
            )}
          </AnimatePresence>
        </motion.a>
      </motion.div>
    </motion.div>
  );
}

export function ExportButton({
  range,
  className,
  children,
}: {
  range?: Range;
  className?: string;
  children: React.ReactNode;
}) {
  const { open } = useExportModal();
  return (
    <motion.button type="button" onClick={() => open(range)} className={className} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.96 }}>
      {children}
    </motion.button>
  );
}
