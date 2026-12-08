import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Clock, EyeOff } from "lucide-react";
import { getDb } from "@/db";
import { CategoryIcon } from "@/components/CategoryChip";
import { HeroArt } from "@/components/HeroArt";
import { PrayButton } from "@/components/PrayButton";
import { RequestMenu } from "@/components/RequestMenu";
import { FadeIn } from "@/components/motion";
import { Meteors, Spotlight } from "@/components/ui/aceternity";
import { isAdmin } from "@/lib/auth";
import { categoryLabel } from "@/lib/categories";
import { formatLongDate, formatTime } from "@/lib/dates";
import { getVisibleRequest } from "@/lib/requests";
import { sanitizeHtml } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function RequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [r, admin] = await Promise.all([getVisibleRequest(getDb(), id), isAdmin()]);
  if (!r) notFound();
  const who = r.isAnonymous ? null : r.submitterName;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-8 lg:py-10">
      <FadeIn>
        <Link
          href="/requests"
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-medium text-violet-700 shadow-sm transition hover:-translate-x-0.5 hover:border-violet-300"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> All requests
        </Link>
      </FadeIn>

      <FadeIn delay={0.08}>
        <article className={`mt-5 overflow-hidden rounded-[2rem] border bg-white shadow-xl shadow-violet-900/5 ${r.isUrgent ? "border-red-200" : "border-line"}`}>
          <header className="relative overflow-hidden bg-night px-6 py-7 text-white sm:px-8">
            <HeroArt className="absolute inset-0 h-full w-full opacity-80" />
            <Spotlight className="-top-32 left-0" fill="#c4b5fd" />
            <Meteors number={8} />
            <div className="relative flex items-center gap-4">
              <span className="rounded-full ring-4 ring-white/15">
                <CategoryIcon category={r.category} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold tracking-widest text-violet-200 uppercase">{formatLongDate(r.requestDate)}</p>
                <h1 className="font-display text-2xl italic sm:text-3xl">{categoryLabel(r.category) ?? "Prayer request"}</h1>
              </div>
              {r.isUrgent && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-500 px-3 py-1 text-xs font-bold shadow-lg shadow-red-900/40">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> Urgent
                </span>
              )}
            </div>
          </header>

          <div className="px-6 py-7 sm:px-8">
            <div
              className="prose-prayer text-lg leading-relaxed break-words text-ink sm:text-xl"
              // sanitised on write AND again here before render
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(r.bodyHtml) }}
            />

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-violet-700 font-semibold text-white">
                  {who ? who.trim().charAt(0).toUpperCase() : <EyeOff className="h-4.5 w-4.5" aria-hidden />}
                </span>
                <div>
                  <p className={`text-sm font-semibold ${who ? "" : "italic"}`}>{who ?? "Anonymous"}</p>
                  <p className="flex items-center gap-1 text-xs text-muted">
                    <Clock className="h-3 w-3" aria-hidden /> {formatTime(r.createdAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <PrayButton id={r.id} count={r.prayedCount} />
                <RequestMenu id={r.id} isAdmin={admin} isUrgent={r.isUrgent} text={r.bodyText} />
              </div>
            </div>
          </div>
        </article>
      </FadeIn>
    </div>
  );
}
