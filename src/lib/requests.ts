import { and, asc, desc, eq, gte, ilike, inArray, isNotNull, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { prayedTaps, prayerRequests, type PrayerRequest } from "@/db/schema";
import type { AnyDb } from "./ratelimit";
import { istDate, roundToHour } from "./dates";
import { isCategory, type CategoryId } from "./categories";

export interface NewRequestInput {
  bodyHtml: string;
  bodyText: string;
  isAnonymous: boolean;
  submitterName: string | null;
  category: CategoryId | null;
  isUrgent: boolean;
  holdForReview: boolean;
}

export async function insertRequest(db: AnyDb, input: NewRequestInput, now = new Date()): Promise<string> {
  const [row] = await db
    .insert(prayerRequests)
    .values({
      bodyHtml: input.bodyHtml,
      bodyText: input.bodyText,
      isAnonymous: input.isAnonymous,
      // never written for anonymous requests
      submitterName: input.isAnonymous ? null : input.submitterName,
      category: input.category,
      isUrgent: input.isUrgent,
      requestDate: istDate(now),
      createdAt: input.isAnonymous ? roundToHour(now) : now,
      pendingReview: input.holdForReview,
    })
    .returning({ id: prayerRequests.id });
  return row!.id;
}

export type SortOrder = "new" | "old" | "prayed";

export interface RequestFilters {
  from: string;
  to: string;
  categories?: string[];
  who?: "all" | "anon" | "named";
  urgentOnly?: boolean;
  q?: string;
  sort?: SortOrder;
  limit?: number;
}

/** Only approved, non-hidden requests are ever shown to members or exported. */
export const visible = and(isNull(prayerRequests.hiddenAt), eq(prayerRequests.pendingReview, false));

function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function listRequests(db: AnyDb, f: RequestFilters): Promise<PrayerRequest[]> {
  const conds: (SQL | undefined)[] = [
    visible,
    gte(prayerRequests.requestDate, f.from),
    lte(prayerRequests.requestDate, f.to),
  ];
  const cats = (f.categories ?? []).filter(isCategory);
  if (cats.length) conds.push(inArray(prayerRequests.category, cats));
  if (f.who === "anon") conds.push(eq(prayerRequests.isAnonymous, true));
  if (f.who === "named") conds.push(eq(prayerRequests.isAnonymous, false));
  if (f.urgentOnly) conds.push(eq(prayerRequests.isUrgent, true));
  const q = f.q?.trim();
  if (q) {
    const pattern = `%${escapeLike(q.slice(0, 100))}%`;
    conds.push(or(ilike(prayerRequests.bodyText, pattern), ilike(prayerRequests.submitterName, pattern)));
  }
  const order =
    f.sort === "old"
      ? [asc(prayerRequests.createdAt)]
      : f.sort === "prayed"
        ? [desc(prayerRequests.prayedCount), desc(prayerRequests.createdAt)]
        : [desc(prayerRequests.createdAt)];
  return db
    .select()
    .from(prayerRequests)
    .where(and(...conds))
    .orderBy(f.sort === "old" ? asc(prayerRequests.requestDate) : desc(prayerRequests.requestDate), ...order)
    .limit(f.limit ?? 1000);
}

export async function getVisibleRequest(db: AnyDb, id: string): Promise<PrayerRequest | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db
    .select()
    .from(prayerRequests)
    .where(and(eq(prayerRequests.id, id), visible))
    .limit(1);
  return row ?? null;
}

/**
 * One tap per request per device. Returns the new count, or null if the request isn't visible.
 * The tap row and the denormalised counter are written in one transaction.
 */
export async function recordPrayer(db: AnyDb, requestId: string, deviceId: string): Promise<{ count: number; already: boolean } | null> {
  return db.transaction(async (tx) => {
    const [req] = await tx
      .select({ id: prayerRequests.id, prayedCount: prayerRequests.prayedCount })
      .from(prayerRequests)
      .where(and(eq(prayerRequests.id, requestId), visible))
      .limit(1);
    if (!req) return null;
    const inserted = await tx
      .insert(prayedTaps)
      .values({ requestId, deviceId })
      .onConflictDoNothing()
      .returning({ id: prayedTaps.id });
    if (!inserted.length) return { count: req.prayedCount, already: true };
    const [upd] = await tx
      .update(prayerRequests)
      .set({ prayedCount: sql`${prayerRequests.prayedCount} + 1` })
      .where(eq(prayerRequests.id, requestId))
      .returning({ n: prayerRequests.prayedCount });
    return { count: upd!.n, already: false };
  });
}

export async function tappedIds(db: AnyDb, deviceId: string, requestIds: string[]): Promise<Set<string>> {
  if (!requestIds.length || !deviceId) return new Set();
  const rows = await db
    .select({ id: prayedTaps.requestId })
    .from(prayedTaps)
    .where(and(eq(prayedTaps.deviceId, deviceId), inArray(prayedTaps.requestId, requestIds)));
  return new Set(rows.map((r) => r.id));
}

export async function countVisible(db: AnyDb, from?: string, to?: string): Promise<number> {
  const conds: (SQL | undefined)[] = [visible];
  if (from) conds.push(gte(prayerRequests.requestDate, from));
  if (to) conds.push(lte(prayerRequests.requestDate, to));
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(prayerRequests).where(and(...conds));
  return Number(row?.n ?? 0);
}

export async function listPending(db: AnyDb): Promise<PrayerRequest[]> {
  return db
    .select()
    .from(prayerRequests)
    .where(and(eq(prayerRequests.pendingReview, true), isNull(prayerRequests.hiddenAt)))
    .orderBy(asc(prayerRequests.createdAt));
}

export async function listHidden(db: AnyDb, limit = 50): Promise<PrayerRequest[]> {
  return db
    .select()
    .from(prayerRequests)
    .where(isNotNull(prayerRequests.hiddenAt))
    .orderBy(desc(prayerRequests.hiddenAt))
    .limit(limit);
}

export async function listUrgentUnsent(db: AnyDb): Promise<PrayerRequest[]> {
  return db
    .select()
    .from(prayerRequests)
    .where(and(visible, eq(prayerRequests.isUrgent, true), isNull(prayerRequests.urgentPushedAt)))
    .orderBy(desc(prayerRequests.createdAt))
    .limit(50);
}
