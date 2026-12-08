import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, Download, FileText, Plus, Sparkles, Users } from "lucide-react";
import { getDb } from "@/db";
import { ExportButton } from "@/components/ExportModal";
import { HeroArt } from "@/components/HeroArt";
import { RequestRow } from "@/components/RequestCard";
import { WeekRoster } from "@/components/WeekRoster";
import { CountUp, FadeIn, Stagger } from "@/components/motion";
import { GlowBorderLink, HoverGrid, Meteors, Spotlight, TextGenerate } from "@/components/ui/aceternity";
import { addDays, istDate, weekRange } from "@/lib/dates";
import { getSettings, isAdmin } from "@/lib/auth";
import { countVisible, listRequests } from "@/lib/requests";
import { getSlots, listMembers } from "@/lib/roster";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const db = getDb();
  const today = istDate();
  const week = weekRange(today);
  const [total, todayCount, weekCount, members, slots, recent, admin, settings] = await Promise.all([
    countVisible(db),
    countVisible(db, today, today),
    countVisible(db, week.from, week.to),
    listMembers(db, true),
    getSlots(db, week.from, week.to),
    listRequests(db, { from: addDays(today, -30), to: today, limit: 12 }),
    isAdmin(),
    getSettings(),
  ]);
  const groupName = settings?.groupName ?? "Prayer Group";

  const stats = [
    { label: "Total Requests", value: total, icon: FileText, cls: "bg-violet-100 text-violet-600" },
    { label: "Today", value: todayCount, icon: Sparkles, cls: "bg-amber-100 text-amber-500" },
    { label: "This Week", value: weekCount, icon: CalendarDays, cls: "bg-indigo-100 text-indigo-600" },
    { label: "Group Members", value: members.length, icon: Users, cls: "bg-emerald-100 text-emerald-600" },
  ];

  return (
    // Desktop: exactly one screen tall; the lists scroll inside their cards instead of the page.
    <div className="lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden">
      {/* Hero */}
      <section className="relative shrink-0 overflow-hidden bg-night text-white lg:rounded-br-[2.5rem]">
        <HeroArt className="absolute inset-0 h-full w-full" />
        <Spotlight className="-top-40 left-0 md:-top-24 md:left-40" fill="#c4b5fd" />
        <Meteors number={14} />
        <div className="relative px-5 pt-8 pb-10 sm:px-10 lg:py-8">
          <FadeIn>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-violet-100 backdrop-blur">
              <span aria-hidden>🙏</span> Welcome to our Prayer Group
            </span>
          </FadeIn>
          <h1 className="mt-3 max-w-2xl font-display text-4xl leading-tight italic sm:text-5xl">
            <TextGenerate text={groupName} />
          </h1>
          <FadeIn delay={0.35}>
            <p className="mt-2 max-w-lg text-white/85">
              Share your burdens and pray for one another. You don&apos;t have to share your name.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <GlowBorderLink href="/submit">
                <Plus className="h-5 w-5" aria-hidden /> Submit Prayer Request
              </GlowBorderLink>
              <Link
                href="/requests"
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-5 py-3 font-semibold backdrop-blur transition hover:border-white/60 hover:bg-white/10"
              >
                <BookOpen className="h-5 w-5" aria-hidden /> View All Requests
              </Link>
            </div>
          </FadeIn>
        </div>
      </section>

      <div className="flex flex-col gap-4 px-4 py-5 sm:px-8 lg:min-h-0 lg:flex-1 lg:py-5">
        {/* Stats */}
        <HoverGrid
          className="order-2 -m-1 grid shrink-0 grid-cols-2 lg:order-1 lg:grid-cols-4"
          items={stats.map((s) => ({
            key: s.label,
            node: (
              <div className="flex h-full items-center gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-sm">
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.cls}`}>
                  <s.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="text-2xl leading-none font-bold tabular-nums">
                    <CountUp value={s.value} />
                  </p>
                  <p className="mt-1 text-xs text-muted">{s.label}</p>
                </div>
              </div>
            ),
          }))}
        />

        {/* On phones this wrapper dissolves (display: contents) so the order is: recent, stats, roster */}
        <div className="max-lg:contents lg:order-2 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[1fr_340px] lg:gap-4 xl:grid-cols-[1fr_380px]">
          {/* Recent */}
          <section className="order-1 flex flex-col rounded-3xl border border-line bg-white p-5 shadow-sm lg:min-h-0">
            <div className="flex shrink-0 items-center justify-between">
              <h2 className="text-lg font-semibold">Recent Prayer Requests</h2>
              <Link href="/requests" className="flex items-center gap-1 text-sm font-medium text-violet-700 hover:underline">
                View All <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
            {recent.length ? (
              <Stagger as="ul" className="mt-2 -mr-2 space-y-0.5 pr-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                {recent.map((r) => (
                  <RequestRow key={r.id} r={r} isAdmin={admin} />
                ))}
              </Stagger>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                <span className="text-3xl" aria-hidden>
                  🕊️
                </span>
                <p className="mt-2 text-sm text-muted">No prayer requests yet. Be the first to share one.</p>
              </div>
            )}
          </section>

          <div className="order-3 flex flex-col lg:order-2 lg:min-h-0">
            <WeekRoster
              from={week.from}
              to={week.to}
              today={today}
              slots={slots}
              footer={
                <ExportButton
                  range={{ from: today, to: today }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-violet-800 px-4 py-2.5 font-semibold text-white shadow-lg shadow-violet-500/25 transition hover:brightness-110"
                >
                  <Download className="h-4.5 w-4.5" aria-hidden /> Export Today&apos;s List
                </ExportButton>
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
