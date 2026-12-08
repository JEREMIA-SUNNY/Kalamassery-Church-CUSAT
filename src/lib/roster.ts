import { and, asc, desc, eq, gte, isNotNull, lt, lte } from "drizzle-orm";
import { members, rotationSlots, type Member } from "@/db/schema";
import type { AnyDb } from "./ratelimit";
import { daysBetween } from "./dates";

export interface SlotView {
  date: string;
  memberId: string | null;
  memberName: string | null;
  note: string | null;
}

export async function listMembers(db: AnyDb, activeOnly = false): Promise<Member[]> {
  return db
    .select()
    .from(members)
    .where(activeOnly ? eq(members.isActive, true) : undefined)
    .orderBy(asc(members.sortOrder), asc(members.createdAt));
}

export async function getSlots(db: AnyDb, from: string, to: string): Promise<Map<string, SlotView>> {
  const rows = await db
    .select({
      date: rotationSlots.dutyDate,
      memberId: rotationSlots.memberId,
      memberName: members.name,
      note: rotationSlots.note,
    })
    .from(rotationSlots)
    .leftJoin(members, eq(rotationSlots.memberId, members.id))
    .where(and(gte(rotationSlots.dutyDate, from), lte(rotationSlots.dutyDate, to)));
  return new Map(rows.map((r) => [r.date, r]));
}

export async function getDuty(db: AnyDb, date: string): Promise<SlotView | null> {
  return (await getSlots(db, date, date)).get(date) ?? null;
}

export async function assignSlot(db: AnyDb, date: string, memberId: string | null, note?: string | null): Promise<void> {
  await db
    .insert(rotationSlots)
    .values({ dutyDate: date, memberId, note: note ?? null })
    .onConflictDoUpdate({ target: rotationSlots.dutyDate, set: { memberId, note: note ?? null } });
}

export async function clearSlot(db: AnyDb, date: string): Promise<void> {
  await db.delete(rotationSlots).where(eq(rotationSlots.dutyDate, date));
}

export async function swapSlots(db: AnyDb, a: string, b: string): Promise<void> {
  await db.transaction(async (tx) => {
    const slots = await getSlots(tx as unknown as AnyDb, a < b ? a : b, a < b ? b : a);
    const sa = slots.get(a);
    const sb = slots.get(b);
    await assignSlot(tx as unknown as AnyDb, a, sb?.memberId ?? null, sb?.note ?? null);
    await assignSlot(tx as unknown as AnyDb, b, sa?.memberId ?? null, sa?.note ?? null);
  });
}

/**
 * Pure planning step for auto-fill: cycle active members in roster order over
 * the dates, skipping dates that already have someone assigned. The cycle
 * continues from whoever had the last assigned date before the range.
 */
export function planAutofill(
  dates: string[],
  assigned: Set<string>,
  orderedMemberIds: string[],
  lastMemberId: string | null,
): { date: string; memberId: string }[] {
  if (!orderedMemberIds.length) return [];
  let idx = lastMemberId ? orderedMemberIds.indexOf(lastMemberId) : -1;
  const plan: { date: string; memberId: string }[] = [];
  for (const date of dates) {
    if (assigned.has(date)) continue;
    idx = (idx + 1) % orderedMemberIds.length;
    plan.push({ date, memberId: orderedMemberIds[idx]! });
  }
  return plan;
}

export async function autofill(db: AnyDb, from: string, to: string): Promise<number> {
  const active = await listMembers(db, true);
  const existing = await getSlots(db, from, to);
  const assigned = new Set([...existing.values()].filter((s) => s.memberId).map((s) => s.date));
  const [prev] = await db
    .select({ memberId: rotationSlots.memberId })
    .from(rotationSlots)
    .where(and(lt(rotationSlots.dutyDate, from), isNotNull(rotationSlots.memberId)))
    .orderBy(desc(rotationSlots.dutyDate))
    .limit(1);
  const plan = planAutofill(
    daysBetween(from, to),
    assigned,
    active.map((m) => m.id),
    prev?.memberId ?? null,
  );
  for (const p of plan) await assignSlot(db, p.date, p.memberId);
  return plan.length;
}
