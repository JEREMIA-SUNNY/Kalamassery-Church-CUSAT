import { createHash, createHmac } from "node:crypto";
import { and, count, eq, gte, lt } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { rateLimitHits } from "@/db/schema";
import { LIMITS, RATE_LIMIT_TTL_MS } from "./limits";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyDb = PgDatabase<any, any>;

/** Salt rotates monthly, which breaks correlation of a source across months. */
export function monthlySalt(secret: string, now = new Date()): string {
  const month = now.toISOString().slice(0, 7);
  return createHmac("sha256", secret).update(`salt:${month}`).digest("hex");
}

/** SHA-256 of IP + server-side salt. Never stored on a request row. */
export function sourceHash(ip: string, secret: string, now = new Date()): string {
  return createHash("sha256").update(`${ip}|${monthlySalt(secret, now)}`).digest("hex");
}

export async function isLimited(db: AnyDb, action: string, source: string, now = new Date()): Promise<boolean> {
  const rules = LIMITS[action] ?? [];
  for (const rule of rules) {
    const since = new Date(now.getTime() - rule.windowMs);
    const where =
      rule.scope === "global"
        ? and(eq(rateLimitHits.action, action), gte(rateLimitHits.createdAt, since))
        : and(
            eq(rateLimitHits.action, action),
            eq(rateLimitHits.sourceHash, source),
            gte(rateLimitHits.createdAt, since),
          );
    const [row] = await db.select({ n: count() }).from(rateLimitHits).where(where);
    if (Number(row?.n ?? 0) >= rule.max) return true;
  }
  return false;
}

export async function recordHit(db: AnyDb, action: string, source: string, now = new Date()): Promise<void> {
  await db.insert(rateLimitHits).values({ action, sourceHash: source, createdAt: now });
}

export async function purgeOldHits(db: AnyDb, now = new Date()): Promise<void> {
  await db.delete(rateLimitHits).where(lt(rateLimitHits.createdAt, new Date(now.getTime() - RATE_LIMIT_TTL_MS)));
}
