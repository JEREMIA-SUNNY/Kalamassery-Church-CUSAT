import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLog } from "@/db/schema";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { getSettings, isAdmin } from "@/lib/auth";
import { daysBetween, istDate, monthRange } from "@/lib/dates";
import { pushConfigured } from "@/lib/push";
import { listHidden, listPending, listUrgentUnsent } from "@/lib/requests";
import { getSlots, listMembers } from "@/lib/roster";
import { sanitizeHtml } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ m?: string; tab?: string }> }) {
  if (!(await isAdmin())) {
    return (
      <div className="mx-auto max-w-sm px-4 py-12">
        <h1 className="font-display text-3xl italic">Admin</h1>
        <p className="mt-1 text-sm text-muted">Enter the admin code to manage the group.</p>
        <AdminLogin />
      </div>
    );
  }

  const { m, tab } = await searchParams;
  const today = istDate();
  const month = m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : today.slice(0, 7);
  const { from, to } = monthRange(`${month}-01`);
  const db = getDb();
  const [settings, members, slots, pending, hidden, urgent, audits] = await Promise.all([
    getSettings(),
    listMembers(db),
    getSlots(db, from, to),
    listPending(db),
    listHidden(db),
    listUrgentUnsent(db),
    db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(100),
  ]);

  const toView = (r: (typeof pending)[number]) => ({
    id: r.id,
    html: sanitizeHtml(r.bodyHtml),
    date: r.requestDate,
    name: r.isAnonymous ? null : r.submitterName,
    isUrgent: r.isUrgent,
    hiddenReason: r.hiddenReason,
  });

  return (
    <AdminPanel
      initialTab={tab}
      today={today}
      month={month}
      holdForReview={settings?.holdForReview ?? false}
      pushReady={pushConfigured()}
      members={members.map((x) => ({ id: x.id, name: x.name, isActive: x.isActive }))}
      days={daysBetween(from, to).map((d) => {
        const s = slots.get(d);
        return { date: d, memberId: s?.memberId ?? null, exists: !!s };
      })}
      pending={pending.map(toView)}
      hidden={hidden.map(toView)}
      urgent={urgent.map(toView)}
      audit={audits.map((a) => ({
        id: a.id,
        action: a.action,
        targetId: a.targetId,
        detail: a.detail ? JSON.stringify(a.detail) : null,
        at: a.createdAt.toISOString(),
      }))}
    />
  );
}
