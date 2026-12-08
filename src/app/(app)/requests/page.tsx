import { Suspense } from "react";
import { Download, User } from "lucide-react";
import { getDb } from "@/db";
import { ExportButton } from "@/components/ExportModal";
import { RequestCard } from "@/components/RequestCard";
import { RequestFilters } from "@/components/RequestFilters";
import { FadeIn, Stagger, StaggerItem } from "@/components/motion";
import { isAdmin } from "@/lib/auth";
import { addDays, formatDayLabel, formatLongDate, istDate, isValidYmd, monthRange, weekRange } from "@/lib/dates";
import { listRequests, type SortOrder } from "@/lib/requests";
import { getDuty } from "@/lib/roster";
import type { PrayerRequest } from "@/db/schema";

export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function hrefWith(sp: SP, patch: Record<string, string>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (v === undefined || k in patch) continue;
    (Array.isArray(v) ? v : [v]).forEach((x) => p.append(k, x));
  }
  for (const [k, v] of Object.entries(patch)) p.set(k, v);
  return `/requests?${p.toString()}`;
}

function shiftMonth(ymd: string, delta: number): string {
  const [y, m] = ymd.split("-").map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + delta, 1));
  return d.toISOString().slice(0, 10);
}

export default async function RequestsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = istDate();
  const viewRaw = one(sp.view);
  const view = viewRaw === "week" || viewRaw === "month" || viewRaw === "range" ? viewRaw : "day";
  const anchorRaw = one(sp.d);
  const anchor = isValidYmd(anchorRaw) && anchorRaw <= today ? anchorRaw : today;

  let from = anchor;
  let to = anchor;
  let label = formatDayLabel(anchor, today);
  let prevHref: string | undefined;
  let nextHref: string | undefined;

  if (view === "day") {
    prevHref = hrefWith(sp, { d: addDays(anchor, -1) });
    if (anchor < today) nextHref = hrefWith(sp, { d: addDays(anchor, 1) });
    if (anchor !== today && anchor !== addDays(today, -1)) label = formatLongDate(anchor);
  } else if (view === "week") {
    ({ from, to } = weekRange(anchor));
    label = from <= today && today <= to ? "This week" : `Week of ${formatDayLabel(from, today)}`;
    prevHref = hrefWith(sp, { d: addDays(from, -7) });
    if (to < today) nextHref = hrefWith(sp, { d: addDays(from, 7) });
  } else if (view === "month") {
    ({ from, to } = monthRange(anchor));
    label = new Date(`${from}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
    prevHref = hrefWith(sp, { d: shiftMonth(from, -1) });
    if (to < today) nextHref = hrefWith(sp, { d: shiftMonth(from, 1) });
  } else {
    const f = one(sp.from);
    const t = one(sp.to);
    from = isValidYmd(f) ? f : addDays(today, -6);
    to = isValidYmd(t) ? t : today;
    if (from > to) [from, to] = [to, from];
    label = `${formatLongDate(from)} – ${formatLongDate(to)}`;
  }

  const sortRaw = one(sp.sort);
  const sort: SortOrder = sortRaw === "old" || sortRaw === "prayed" ? sortRaw : "new";
  const cats = ([] as string[]).concat(sp.cat ?? []);
  const whoRaw = one(sp.who);
  const db = getDb();
  const [rows, admin, duty] = await Promise.all([
    listRequests(db, {
      from,
      to,
      categories: cats,
      who: whoRaw === "anon" || whoRaw === "named" ? whoRaw : "all",
      urgentOnly: one(sp.urgent) === "1",
      q: one(sp.q),
      sort,
    }),
    isAdmin(),
    view === "day" ? getDuty(db, anchor) : Promise.resolve(null),
  ]);

  const groups = new Map<string, PrayerRequest[]>();
  for (const r of rows) groups.set(r.requestDate, [...(groups.get(r.requestDate) ?? []), r]);

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl italic">Prayer Requests</h1>
          {view === "day" && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
              <User className="h-4 w-4" aria-hidden />
              {duty?.memberName ? (
                <>
                  Collector: <span className="font-semibold text-ink">{duty.memberName}</span>
                </>
              ) : (
                "No collector assigned"
              )}
            </p>
          )}
        </div>
        <ExportButton
          range={{ from, to }}
          className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-violet-700"
        >
          <Download className="h-4 w-4" aria-hidden /> Export
        </ExportButton>
      </div>

      <Suspense>
        <RequestFilters view={view} label={label} prevHref={prevHref} nextHref={nextHref} from={from} to={to} />
      </Suspense>

      {rows.length === 0 ? (
        <FadeIn>
          <p className="rounded-2xl border border-dashed border-line bg-white py-14 text-center text-sm text-muted">
            <span className="mb-2 block text-3xl" aria-hidden>
              🕊️
            </span>
            No prayer requests here.
          </p>
        </FadeIn>
      ) : view === "day" ? (
        <Stagger key={`${from}-${to}`} className="space-y-3">
          {rows.map((r) => (
            <StaggerItem key={r.id}>
              <RequestCard r={r} isAdmin={admin} />
            </StaggerItem>
          ))}
        </Stagger>
      ) : (
        [...groups.entries()].map(([date, items]) => (
          <section key={date} aria-label={formatLongDate(date)}>
            <h2 className="sticky top-14 z-10 -mx-1 mb-2 flex items-center justify-between bg-canvas/95 px-1 py-1.5 text-sm font-semibold backdrop-blur lg:top-0">
              {formatDayLabel(date, today)}
              <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs text-violet-800">{items.length}</span>
            </h2>
            <Stagger className="space-y-3">
              {items.map((r) => (
                <StaggerItem key={r.id}>
                  <RequestCard r={r} isAdmin={admin} />
                </StaggerItem>
              ))}
            </Stagger>
          </section>
        ))
      )}
    </div>
  );
}
