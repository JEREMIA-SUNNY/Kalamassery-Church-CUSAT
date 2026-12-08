"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, ChevronLeft, ChevronRight, EyeOff, HandHeart, Search, SlidersHorizontal, UserRound, Users } from "lucide-react";
import { Select } from "./ui/Select";
import { CATEGORIES } from "@/lib/categories";

const VIEWS = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "range", label: "Range" },
] as const;

export function RequestFilters({
  view,
  label,
  prevHref,
  nextHref,
  from,
  to,
}: {
  view: string;
  label: string;
  prevHref?: string;
  nextHref?: string;
  from: string;
  to: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [showFilters, setShowFilters] = useState(false);

  const update = (patch: Record<string, string | string[] | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      next.delete(k);
      if (Array.isArray(v)) v.forEach((x) => next.append(k, x));
      else if (v !== null && v !== "") next.set(k, v);
    }
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  // debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      if ((sp.get("q") ?? "") !== q) update({ q: q || null });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const cats = sp.getAll("cat");
  const toggleCat = (id: string) => update({ cat: cats.includes(id) ? cats.filter((c) => c !== id) : [...cats, id] });
  const activeFilterCount = cats.length + (sp.get("who") ? 1 : 0) + (sp.get("urgent") ? 1 : 0);

  return (
    <div className={`space-y-3 ${pending ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Group by" className="inline-flex rounded-full bg-violet-100/70 p-1">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              role="tab"
              aria-selected={view === v.id}
              onClick={() => update({ view: v.id, d: null, ...(v.id === "range" ? { from, to } : { from: null, to: null }) })}
              className={`relative rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${view === v.id ? "text-violet-800" : "text-muted hover:text-ink"}`}
            >
              {view === v.id && (
                <motion.span layoutId="view-tab" className="absolute inset-0 rounded-full bg-white shadow" transition={{ type: "spring", stiffness: 420, damping: 32 }} />
              )}
              <span className="relative">{v.label}</span>
            </button>
          ))}
        </div>
        <Select
          size="sm"
          ariaLabel="Sort"
          className="w-44"
          value={sp.get("sort") ?? "new"}
          onChange={(v) => update({ sort: v === "new" ? null : v })}
          options={[
            { value: "new", label: "Newest first", icon: <ArrowDownWideNarrow className="h-4 w-4 text-violet-600" aria-hidden /> },
            { value: "old", label: "Oldest first", icon: <ArrowUpNarrowWide className="h-4 w-4 text-violet-600" aria-hidden /> },
            { value: "prayed", label: "Most prayed", icon: <HandHeart className="h-4 w-4 text-violet-600" aria-hidden /> },
          ]}
        />
      </div>

      {view === "range" ? (
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs text-muted">
            From
            <input type="date" value={from} max={to} onChange={(e) => e.target.value && update({ from: e.target.value })} className="mt-1 block rounded-lg border border-line bg-white px-2 py-1.5 text-sm text-ink" />
          </label>
          <label className="text-xs text-muted">
            To
            <input type="date" value={to} min={from} onChange={(e) => e.target.value && update({ to: e.target.value })} className="mt-1 block rounded-lg border border-line bg-white px-2 py-1.5 text-sm text-ink" />
          </label>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          {prevHref && (
            <Link href={prevHref} aria-label="Previous" className="rounded-full border border-line bg-white p-1.5 hover:bg-violet-50">
              <ChevronLeft className="h-4.5 w-4.5" />
            </Link>
          )}
          <span className="min-w-40 text-center font-semibold">{label}</span>
          {nextHref ? (
            <Link href={nextHref} aria-label="Next" className="rounded-full border border-line bg-white p-1.5 hover:bg-violet-50">
              <ChevronRight className="h-4.5 w-4.5" />
            </Link>
          ) : (
            <span className="w-8" />
          )}
        </div>
      )}

      <div className="flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Search requests</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search requests…"
            className="w-full rounded-full border border-line bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-violet-400"
          />
        </label>
        <button
          type="button"
          onClick={() => setShowFilters((s) => !s)}
          aria-expanded={showFilters}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 text-sm font-medium hover:bg-violet-50"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filters
          {activeFilterCount > 0 && <span className="rounded-full bg-violet-600 px-1.5 text-[11px] text-white">{activeFilterCount}</span>}
        </button>
      </div>

      <AnimatePresence initial={false}>
      {showFilters && (
        <motion.div
          key="filters"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
        <div className="space-y-3 rounded-2xl border border-line bg-white p-4">
          <div>
            <p className="text-xs font-semibold text-muted uppercase">Category</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <motion.button
                  key={c.id}
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  layout
                  aria-pressed={cats.includes(c.id)}
                  onClick={() => toggleCat(c.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${cats.includes(c.id) ? "border-violet-500 bg-violet-500 text-white" : "border-line hover:bg-violet-50"}`}
                >
                  {c.label}
                </motion.button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-xs font-semibold text-muted uppercase">Show</span>
              <Select
                size="sm"
                ariaLabel="Show"
                className="w-52"
                value={sp.get("who") ?? ""}
                onChange={(v) => update({ who: v || null })}
                options={[
                  { value: "", label: "Anonymous and named", icon: <Users className="h-4 w-4 text-violet-600" aria-hidden /> },
                  { value: "anon", label: "Anonymous only", icon: <EyeOff className="h-4 w-4 text-violet-600" aria-hidden /> },
                  { value: "named", label: "Named only", icon: <UserRound className="h-4 w-4 text-violet-600" aria-hidden /> },
                ]}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={sp.get("urgent") === "1"} onChange={(e) => update({ urgent: e.target.checked ? "1" : null })} className="h-4 w-4 accent-violet-600" />
              Urgent only
            </label>
            {activeFilterCount > 0 && (
              <button type="button" onClick={() => update({ cat: [], who: null, urgent: null })} className="text-sm text-violet-700 underline">
                Clear filters
              </button>
            )}
          </div>
        </div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
