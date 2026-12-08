import "server-only";
import { env } from "./env";

/**
 * Server-side Cloudflare Turnstile verification.
 * If no secret is configured in development the check is skipped with a warning;
 * in production a missing secret fails closed.
 */
export async function verifyTurnstile(token: unknown, ip: string): Promise<boolean> {
  const secret = env.turnstileSecret;
  if (!secret) {
    if (env.isProd) return false;
    console.warn("[turnstile] TURNSTILE_SECRET_KEY not set; skipping bot check in development");
    return true;
  }
  if (typeof token !== "string" || !token) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip && ip !== "unknown") body.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      cache: "no-store",
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
