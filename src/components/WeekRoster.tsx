import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import { dayMonthShort, daysBetween, weekdayShort } from "@/lib/dates";
import type { SlotView } from "@/lib/roster";

/** This week's collectors with today highlighted; `footer` holds the export action. */
export function WeekRoster({
  from,
  to,
  today,
  slots,
  footer,
}: {
  from: string;
  to: string;
  today: string;
  slots: Map<string, SlotView>;
  footer?: React.ReactNode;
}) {
  const duty = slots.get(today)?.memberName;
  return (
    <section className="flex flex-col rounded-3xl border border-line bg-white p-4 shadow-sm lg:min-h-0">
      <div className="flex shrink-0 items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold">
          <CalendarDays className="h-5 w-5 text-violet-600" aria-hidden />
          Duty Roster
        </h2>
        <Link href="/roster" className="flex items-center gap-1 text-sm font-medium text-violet-700 hover:underline">
          View all <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <p className="mt-1 shrink-0 text-xs text-muted">
        Today:{" "}
        {duty ? <span className="font-semibold text-ink">{duty}</span> : <span className="italic">No collector today</span>}
      </p>
      <ul className="mt-2 space-y-0.5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {daysBetween(from, to).map((d) => {
          const s = slots.get(d);
          const isToday = d === today;
          return (
            <li key={d} className={`flex items-center gap-3 rounded-xl px-2 py-1 text-sm ${isToday ? "bg-violet-50 ring-1 ring-violet-200" : ""}`}>
              <span className={`w-11 rounded-md px-1.5 py-0.5 text-center text-xs font-semibold ${isToday ? "bg-violet-600 text-white" : "bg-violet-50 text-ink"}`}>
                {weekdayShort(d)}
              </span>
              <span className="w-14 text-xs text-muted">{dayMonthShort(d)}</span>
              <span className={`flex-1 truncate ${s?.memberName ? "font-medium" : "text-muted italic"}`}>{s?.memberName ?? "Unassigned"}</span>
              {isToday && <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[11px] font-semibold text-white">Today</span>}
            </li>
          );
        })}
      </ul>
      {footer && <div className="mt-3 shrink-0">{footer}</div>}
    </section>
  );
}
