import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getDb } from "@/db";
import { MonthCalendar } from "@/components/MonthCalendar";
import { istDate, monthRange, weekRange } from "@/lib/dates";
import { getSlots } from "@/lib/roster";

export const dynamic = "force-dynamic";

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1 + delta, 1)).toISOString().slice(0, 7);
}

export default async function RosterPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const today = istDate();
  const month = m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : today.slice(0, 7);
  const anchor = `${month}-01`;
  const { from, to } = monthRange(anchor);
  const slots = await getSlots(getDb(), weekRange(from).from, weekRange(to).to);
  const title = new Date(`${anchor}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl italic">Duty Roster</h1>
          <p className="text-sm text-muted">Who collects and shares the prayer list each day.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/roster?m=${shiftMonth(month, -1)}`} aria-label="Previous month" className="rounded-full border border-line bg-white p-1.5 hover:bg-violet-50">
            <ChevronLeft className="h-4.5 w-4.5" />
          </Link>
          <span className="min-w-36 text-center font-semibold">{title}</span>
          <Link href={`/roster?m=${shiftMonth(month, 1)}`} aria-label="Next month" className="rounded-full border border-line bg-white p-1.5 hover:bg-violet-50">
            <ChevronRight className="h-4.5 w-4.5" />
          </Link>
        </div>
      </div>
      <MonthCalendar anchor={anchor} today={today} slots={slots} />
      <p className="text-xs text-muted">Only the admin can change the roster.</p>
    </div>
  );
}
