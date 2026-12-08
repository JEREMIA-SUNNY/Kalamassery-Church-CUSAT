import { auditLog } from "@/db/schema";
import type { AnyDb } from "./ratelimit";

export type AuditAction =
  | "hide"
  | "unhide"
  | "delete"
  | "approve"
  | "roster_assign"
  | "roster_clear"
  | "roster_swap"
  | "roster_autofill"
  | "member_add"
  | "member_update"
  | "member_delete"
  | "code_rotate_group"
  | "code_rotate_admin"
  | "hold_for_review"
  | "urgent_broadcast"
  | "export"
  | "admin_login";

/** Records what happened, never who (there are no identities) and never request text. */
export async function audit(db: AnyDb, action: AuditAction, targetId?: string | null, detail?: Record<string, unknown>) {
  await db.insert(auditLog).values({ action, targetId: targetId ?? null, detail: detail ?? null });
}
