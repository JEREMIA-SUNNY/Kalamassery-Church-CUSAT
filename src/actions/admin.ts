"use server";

import { revalidatePath } from "next/cache";
import { eq, max } from "drizzle-orm";
import { getDb } from "@/db";
import { members, prayerRequests, settings } from "@/db/schema";
import { audit } from "@/lib/audit";
import { AuthError, clearSession, getSettings, getSourceHash, isAdmin, issueSession, requireAdmin } from "@/lib/auth";
import { checkCode, hashCode, validateNewCode } from "@/lib/codes";
import { isValidYmd } from "@/lib/dates";
import { sendPush } from "@/lib/push";
import { isLimited, recordHit } from "@/lib/ratelimit";
import { assignSlot, autofill, clearSlot, swapSlots } from "@/lib/roster";

export interface ActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

const UUID_RE = /^[0-9a-f-]{36}$/i;

async function guarded(fn: () => Promise<ActionResult | void>): Promise<ActionResult> {
  try {
    await requireAdmin();
    const r = await fn();
    revalidatePath("/", "layout");
    return r ?? { ok: true };
  } catch (e) {
    if (e instanceof AuthError) return { ok: false, error: e.message };
    console.error("[admin] action failed", (e as Error).message);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

// ---------- login ----------

export async function adminLogin(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const db = getDb();
  const source = await getSourceHash();
  if (await isLimited(db, "admin_fail", source)) {
    return { ok: false, error: "Too many wrong attempts. The admin form is locked for an hour." };
  }
  const s = await getSettings();
  if (!s) return { ok: false, error: "The app hasn't been set up yet." };
  const ok = await checkCode(String(formData.get("code") ?? ""), s.adminCodeHash);
  if (!ok) {
    await recordHit(db, "admin_fail", source);
    return { ok: false, error: "That admin code isn't right." };
  }
  await issueSession("admin", s.adminCodeHash);
  await audit(db, "admin_login");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminLogout(): Promise<void> {
  await clearSession("admin");
  revalidatePath("/", "layout");
}

export async function adminStatus(): Promise<boolean> {
  return isAdmin();
}

// ---------- moderation ----------

export async function hideRequest(id: string, reason: string): Promise<ActionResult> {
  return guarded(async () => {
    if (!UUID_RE.test(id)) return { ok: false, error: "Invalid request" };
    const db = getDb();
    await db
      .update(prayerRequests)
      .set({ hiddenAt: new Date(), hiddenReason: String(reason ?? "").slice(0, 200) || null })
      .where(eq(prayerRequests.id, id));
    await audit(db, "hide", id);
  });
}

export async function unhideRequest(id: string): Promise<ActionResult> {
  return guarded(async () => {
    if (!UUID_RE.test(id)) return { ok: false, error: "Invalid request" };
    const db = getDb();
    await db.update(prayerRequests).set({ hiddenAt: null, hiddenReason: null }).where(eq(prayerRequests.id, id));
    await audit(db, "unhide", id);
  });
}

export async function deleteRequest(id: string): Promise<ActionResult> {
  return guarded(async () => {
    if (!UUID_RE.test(id)) return { ok: false, error: "Invalid request" };
    const db = getDb();
    await db.delete(prayerRequests).where(eq(prayerRequests.id, id));
    await audit(db, "delete", id);
  });
}

export async function approveRequest(id: string): Promise<ActionResult> {
  return guarded(async () => {
    if (!UUID_RE.test(id)) return { ok: false, error: "Invalid request" };
    const db = getDb();
    await db.update(prayerRequests).set({ pendingReview: false }).where(eq(prayerRequests.id, id));
    await audit(db, "approve", id);
  });
}

export async function setHoldForReview(on: boolean): Promise<ActionResult> {
  return guarded(async () => {
    const db = getDb();
    await db.update(settings).set({ holdForReview: !!on }).where(eq(settings.id, 1));
    await audit(db, "hold_for_review", null, { on: !!on });
  });
}

// ---------- urgent broadcast ----------

export async function broadcastUrgent(id: string, title: string): Promise<ActionResult> {
  return guarded(async () => {
    if (!UUID_RE.test(id)) return { ok: false, error: "Invalid request" };
    const db = getDb();
    const [req] = await db.select().from(prayerRequests).where(eq(prayerRequests.id, id)).limit(1);
    if (!req || req.hiddenAt || req.pendingReview) return { ok: false, error: "That request isn't visible." };
    const cleanTitle = String(title ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || "Urgent prayer request";
    // The push carries a short title only, never request text.
    const res = await sendPush({
      title: cleanTitle,
      body: "Tap to open the prayer request.",
      url: `/r/${id}`,
      tag: `urgent-${id}`,
    });
    await db.update(prayerRequests).set({ urgentPushedAt: new Date() }).where(eq(prayerRequests.id, id));
    await audit(db, "urgent_broadcast", id, { sent: res.sent, failed: res.failed });
    return { ok: true, message: `Sent to ${res.sent} device${res.sent === 1 ? "" : "s"}.` };
  });
}

// ---------- members ----------

export async function addMember(name: string): Promise<ActionResult> {
  return guarded(async () => {
    const clean = String(name ?? "").replace(/\s+/g, " ").trim();
    if (!clean || clean.length > 60) return { ok: false, error: "Enter a name (up to 60 characters)." };
    const db = getDb();
    const [m] = await db.select({ n: max(members.sortOrder) }).from(members);
    const [row] = await db
      .insert(members)
      .values({ name: clean, sortOrder: (m?.n ?? 0) + 1 })
      .returning({ id: members.id });
    await audit(db, "member_add", row!.id);
  });
}

export async function updateMember(id: string, patch: { name?: string; isActive?: boolean }): Promise<ActionResult> {
  return guarded(async () => {
    if (!UUID_RE.test(id)) return { ok: false, error: "Invalid member" };
    const set: { name?: string; isActive?: boolean } = {};
    if (typeof patch.name === "string") {
      const clean = patch.name.replace(/\s+/g, " ").trim();
      if (!clean || clean.length > 60) return { ok: false, error: "Enter a name (up to 60 characters)." };
      set.name = clean;
    }
    if (typeof patch.isActive === "boolean") set.isActive = patch.isActive;
    const db = getDb();
    await db.update(members).set(set).where(eq(members.id, id));
    await audit(db, "member_update", id, { fields: Object.keys(set) });
  });
}

export async function moveMember(id: string, direction: "up" | "down"): Promise<ActionResult> {
  return guarded(async () => {
    const db = getDb();
    const all = await db.select().from(members).orderBy(members.sortOrder, members.createdAt);
    const i = all.findIndex((m) => m.id === id);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= all.length) return;
    [all[i], all[j]] = [all[j]!, all[i]!];
    await db.transaction(async (tx) => {
      for (let k = 0; k < all.length; k++) await tx.update(members).set({ sortOrder: k + 1 }).where(eq(members.id, all[k]!.id));
    });
    await audit(db, "member_update", id, { moved: direction });
  });
}

export async function deleteMember(id: string): Promise<ActionResult> {
  return guarded(async () => {
    if (!UUID_RE.test(id)) return { ok: false, error: "Invalid member" };
    const db = getDb();
    await db.delete(members).where(eq(members.id, id));
    await audit(db, "member_delete", id);
  });
}

// ---------- roster ----------

export async function assignDuty(date: string, memberId: string | null): Promise<ActionResult> {
  return guarded(async () => {
    if (!isValidYmd(date)) return { ok: false, error: "Invalid date" };
    if (memberId !== null && !UUID_RE.test(memberId)) return { ok: false, error: "Invalid member" };
    const db = getDb();
    await assignSlot(db, date, memberId);
    await audit(db, "roster_assign", date, { unassigned: memberId === null });
  });
}

export async function clearDuty(date: string): Promise<ActionResult> {
  return guarded(async () => {
    if (!isValidYmd(date)) return { ok: false, error: "Invalid date" };
    const db = getDb();
    await clearSlot(db, date);
    await audit(db, "roster_clear", date);
  });
}

export async function swapDuty(a: string, b: string): Promise<ActionResult> {
  return guarded(async () => {
    if (!isValidYmd(a) || !isValidYmd(b) || a === b) return { ok: false, error: "Pick two different dates" };
    const db = getDb();
    await swapSlots(db, a, b);
    await audit(db, "roster_swap", null, { a, b });
  });
}

export async function autofillDuty(from: string, to: string): Promise<ActionResult> {
  return guarded(async () => {
    if (!isValidYmd(from) || !isValidYmd(to) || from > to) return { ok: false, error: "Pick a valid date range" };
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
    if (days > 366) return { ok: false, error: "Auto-fill at most one year at a time" };
    const db = getDb();
    const n = await autofill(db, from, to);
    await audit(db, "roster_autofill", null, { from, to, filled: n });
    return { ok: true, message: n ? `Filled ${n} day${n === 1 ? "" : "s"}.` : "No empty days (or no active members)." };
  });
}

// ---------- code rotation ----------

export async function rotateCode(kind: "group" | "admin", newCode: string, confirm: string): Promise<ActionResult> {
  return guarded(async () => {
    const err = validateNewCode(newCode);
    if (err) return { ok: false, error: err };
    if (newCode !== confirm) return { ok: false, error: "The two codes don't match." };
    const db = getDb();
    const hash = await hashCode(newCode);
    if (kind === "group") {
      await db.update(settings).set({ groupCodeHash: hash }).where(eq(settings.id, 1));
      await audit(db, "code_rotate_group");
      // keep this device signed in; every other device must re-enter the new code
      await issueSession("member", hash);
    } else {
      await db.update(settings).set({ adminCodeHash: hash }).where(eq(settings.id, 1));
      await audit(db, "code_rotate_admin");
      await issueSession("admin", hash);
    }
    return { ok: true, message: "Code changed. Every other device has been signed out." };
  });
}
