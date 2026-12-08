import { daysBetween, monthRange, weekRange } from "@/lib/dates";
import type { SlotView } from "@/lib/roster";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Month grid (Monday first). `renderCell` lets the admin view add controls. */
export function MonthCalendar({
  anchor,
  today,
  slots,
  renderExtra,
}: {
  anchor: string;
  today: string;
  slots: Map<string, SlotView>;
  renderExtra?: (date: string, slot: SlotView | undefined) => React.ReactNode;
}) {
  const { from, to } = monthRange(anchor);
  const gridFrom = weekRange(from).from;
  const gridTo = weekRange(to).to;
  const month = from.slice(0, 7);
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="grid grid-cols-7 border-b border-line bg-violet-50/60 text-center text-xs font-semibold text-muted">
        {DOW.map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {daysBetween(gridFrom, gridTo).map((d) => {
          const inMonth = d.startsWith(month);
          const s = slots.get(d);
          const isToday = d === today;
          return (
            <div
              key={d}
              data-date={d}
              className={`min-h-20 border-r border-b border-line p-1.5 text-xs last:border-r-0 sm:min-h-24 sm:p-2 ${inMonth ? "" : "bg-gray-50/70 text-muted/60"} ${isToday ? "bg-violet-50 ring-2 ring-violet-400 ring-inset" : ""}`}
            >
              <div className={`mb-1 font-semibold ${isToday ? "text-violet-700" : ""}`}>{Number(d.slice(8))}</div>
              {inMonth && (
                <div className={`leading-tight break-words ${s?.memberName ? "font-medium text-ink" : "text-muted italic"}`}>
                  {s?.memberName ?? (s ? "No collector" : "")}
                </div>
              )}
              {inMonth && renderExtra?.(d, s)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
