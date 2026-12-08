import Link from "next/link";
import { AlertTriangle, ArrowUpRight } from "lucide-react";
import type { PrayerRequest } from "@/db/schema";
import { formatDayLabel, formatTime } from "@/lib/dates";
import { sanitizeHtml } from "@/lib/sanitize";
import { compactLines } from "@/lib/text";
import { CategoryIcon, CategoryTag } from "./CategoryChip";
import { PrayButton } from "./PrayButton";
import { RequestMenu } from "./RequestMenu";
import { StaggerItem } from "./motion";
import { SpotlightCard } from "./ui/aceternity";

export function Byline({ r, showDate }: { r: PrayerRequest; showDate: boolean }) {
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted">
      {showDate && <span>{formatDayLabel(r.requestDate)}</span>}
      {showDate && <span aria-hidden>·</span>}
      <span>{formatTime(r.createdAt)}</span>
      <span aria-hidden>·</span>
      <span className={r.isAnonymous ? "italic" : "font-medium text-ink"}>{r.isAnonymous ? "Anonymous" : r.submitterName}</span>
      <CategoryTag category={r.category} />
      {r.isUrgent && (
        <span className="inline-flex items-center gap-0.5 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-600">
          <AlertTriangle className="h-3 w-3" aria-hidden /> Urgent
        </span>
      )}
    </p>
  );
}

/** Compact row used on the home screen; the whole text links to the request. */
export function RequestRow({ r, isAdmin }: { r: PrayerRequest; isAdmin: boolean }) {
  return (
    <StaggerItem as="li" className="group/row -mx-2 flex items-start gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-violet-50/60">
      <CategoryIcon category={r.category} />
      <Link href={`/r/${r.id}`} className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[15px] leading-snug whitespace-pre-line text-ink group-hover/row:text-violet-800">{compactLines(r.bodyText)}</span>
        <Byline r={r} showDate />
      </Link>
      <PrayButton id={r.id} count={r.prayedCount} size="sm" />
      <RequestMenu id={r.id} isAdmin={isAdmin} isUrgent={r.isUrgent} text={r.bodyText} />
    </StaggerItem>
  );
}

/** Full card with the formatted body, used on the requests dashboard. */
export function RequestCard({ r, isAdmin, showDate = false }: { r: PrayerRequest; isAdmin: boolean; showDate?: boolean }) {
  return (
    <SpotlightCard className={`rounded-2xl border bg-white shadow-sm transition-shadow hover:shadow-lg hover:shadow-violet-900/5 ${r.isUrgent ? "border-red-200" : "border-line"}`}>
      <article className="relative p-4">
        <div className="flex items-start gap-3">
          <CategoryIcon category={r.category} size="sm" />
          <div className="min-w-0 flex-1">
            <div
              className="prose-prayer text-[15px] leading-relaxed break-words text-ink"
              // sanitised on write AND again here before render
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(r.bodyHtml) }}
            />
            <Byline r={r} showDate={showDate} />
          </div>
          <RequestMenu id={r.id} isAdmin={isAdmin} isUrgent={r.isUrgent} text={r.bodyText} />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <Link href={`/r/${r.id}`} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-violet-700 hover:bg-violet-50">
            Open <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
          <PrayButton id={r.id} count={r.prayedCount} />
        </div>
      </article>
    </SpotlightCard>
  );
}
