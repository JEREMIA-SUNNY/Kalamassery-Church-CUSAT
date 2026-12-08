import { NextResponse, type NextRequest } from "next/server";
import { and, eq, gte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLog, settings } from "@/db/schema";
import { istDate } from "@/lib/dates";
import { env } from "@/lib/env";
import { sendPush } from "@/lib/push";
import { purgeOldHits } from "@/lib/ratelimit";
import { getDuty } from "@/lib/roster";

export const dynamic = "force-dynamic";

/**
 * Scheduled job (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`).
 *   ?slot=morning → duty reminder to the collector's claimed devices + purge old rate-limit rows
 *   ?slot=evening → reminder only if nobody has exported today's list yet
 */
export async function GET(req: NextRequest) {
  const secret = env.cronSecret;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  const db = getDb();
  const slot = req.nextUrl.searchParams.get("slot") === "evening" ? "evening" : "morning";
  const today = istDate();
  const duty = await getDuty(db, today);
  const result: Record<string, unknown> = { slot, today, hasDuty: !!duty?.memberId };

  if (slot === "morning") {
    await purgeOldHits(db);
    await db.update(settings).set({ saltRotatedAt: sql`date_trunc('month', now())` }).where(eq(settings.id, 1));
    if (duty?.memberId) {
      result.push = await sendPush(
        { title: "You're on prayer duty today", body: "Open the app to see today's requests.", url: "/", tag: "duty" },
        { memberId: duty.memberId },
      );
    }
  } else if (duty?.memberId) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const exports = await db
      .select({ detail: auditLog.detail })
      .from(auditLog)
      .where(and(eq(auditLog.action, "export"), gte(auditLog.createdAt, since)));
    const exportedToday = exports.some((e) => {
      const d = e.detail as { from?: string; to?: string } | null;
      return !!d?.from && !!d?.to && d.from <= today && today <= d.to;
    });
    result.exportedToday = exportedToday;
    if (!exportedToday) {
      result.push = await sendPush(
        { title: "Today's prayer list isn't shared yet", body: "Export the list in two taps.", url: "/?export=today", tag: "duty-evening" },
        { memberId: duty.memberId },
      );
    }
  }
  return NextResponse.json(result);
}
