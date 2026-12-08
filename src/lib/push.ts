import "server-only";
import * as webpush from "web-push";
import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { env } from "./env";

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export function pushConfigured(): boolean {
  return !!(env.vapidPublic && env.vapidPrivate);
}

/**
 * Sends to the given subscriptions (or all). Payloads never carry request text.
 * Subscriptions the push service reports as gone (404/410) are removed.
 */
export async function sendPush(payload: PushPayload, opts: { memberId?: string } = {}): Promise<{ sent: number; failed: number }> {
  if (!pushConfigured()) return { sent: 0, failed: 0 };
  webpush.setVapidDetails(env.vapidSubject, env.vapidPublic, env.vapidPrivate);
  const db = getDb();
  const subs = await db
    .select()
    .from(pushSubscriptions)
    .where(opts.memberId ? eq(pushSubscriptions.claimedMemberId, opts.memberId) : undefined);
  let sent = 0;
  const gone: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 12 },
        );
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) gone.push(s.id);
      }
    }),
  );
  if (gone.length) await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, gone));
  return { sent, failed: subs.length - sent };
}
