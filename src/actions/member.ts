"use server";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { members, pushSubscriptions } from "@/db/schema";
import { getSourceHash, isMember } from "@/lib/auth";
import { isLimited, recordHit } from "@/lib/ratelimit";
import { recordPrayer } from "@/lib/requests";

const DEVICE_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UUID_RE = /^[0-9a-f-]{36}$/i;

export async function prayFor(
  requestId: string,
  deviceId: string,
): Promise<{ ok: boolean; count?: number; already?: boolean; error?: string }> {
  if (!(await isMember())) return { ok: false, error: "Session expired" };
  if (!UUID_RE.test(requestId) || !DEVICE_RE.test(deviceId)) return { ok: false, error: "Invalid" };
  const db = getDb();
  const source = await getSourceHash();
  if (await isLimited(db, "pray", source)) return { ok: false, error: "Slow down a little" };
  await recordHit(db, "pray", source);
  const res = await recordPrayer(db, requestId, deviceId);
  if (!res) return { ok: false, error: "Not found" };
  return { ok: true, ...res };
}

export interface SubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

function validSub(s: SubscriptionInput): boolean {
  return (
    typeof s?.endpoint === "string" &&
    /^https:\/\//.test(s.endpoint) &&
    s.endpoint.length < 1000 &&
    typeof s.keys?.p256dh === "string" &&
    s.keys.p256dh.length < 200 &&
    typeof s.keys?.auth === "string" &&
    s.keys.auth.length < 100
  );
}

export async function savePushSubscription(sub: SubscriptionInput, claimedMemberId: string | null): Promise<{ ok: boolean }> {
  if (!(await isMember()) || !validSub(sub)) return { ok: false };
  const db = getDb();
  const source = await getSourceHash();
  if (await isLimited(db, "push_subscribe", source)) return { ok: false };
  await recordHit(db, "push_subscribe", source);
  let memberId: string | null = null;
  if (claimedMemberId && UUID_RE.test(claimedMemberId)) {
    const [m] = await db.select({ id: members.id }).from(members).where(eq(members.id, claimedMemberId)).limit(1);
    memberId = m?.id ?? null;
  }
  await db
    .insert(pushSubscriptions)
    .values({ endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, claimedMemberId: memberId })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { p256dh: sub.keys.p256dh, auth: sub.keys.auth, claimedMemberId: memberId },
    });
  return { ok: true };
}

export async function removePushSubscription(endpoint: string): Promise<{ ok: boolean }> {
  if (!(await isMember()) || typeof endpoint !== "string") return { ok: false };
  await getDb().delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
  return { ok: true };
}
