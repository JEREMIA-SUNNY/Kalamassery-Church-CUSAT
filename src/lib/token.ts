// Signed session tokens. Pure functions (no Next imports) so both the proxy
// and server code can use them, and so they are unit-testable.
import { createHmac, createHash, timingSafeEqual } from "node:crypto";

export type Role = "member" | "admin";

export interface TokenPayload {
  r: Role;
  /** fingerprint of the code hash this token was issued against; rotating the code invalidates it */
  v: string;
  /** expiry, ms since epoch */
  e: number;
}

export const MEMBER_COOKIE = "pg_member";
export const ADMIN_COOKIE = "pg_admin";
export const MEMBER_TTL_MS = 180 * 24 * 60 * 60 * 1000; // 180 days
export const ADMIN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString("base64url");
}

function sign(data: string, secret: string): string {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

export function codeFingerprint(codeHash: string): string {
  return createHash("sha256").update(codeHash).digest("hex").slice(0, 16);
}

export function createToken(payload: TokenPayload, secret: string): string {
  const body = b64url(JSON.stringify(payload));
  return `${body}.${sign(body, secret)}`;
}

/** Signed form-render timestamp, so the 3-second minimum can't be faked by the client. */
export function signFormTime(ts: number, secret: string): string {
  return `${ts}.${sign(`form:${ts}`, secret)}`;
}

export function readFormTime(value: unknown, secret: string): number | null {
  if (typeof value !== "string") return null;
  const [tsStr, sig] = value.split(".");
  const ts = Number(tsStr);
  if (!Number.isFinite(ts) || !sig) return null;
  const expected = Buffer.from(sign(`form:${ts}`, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return ts;
}

/** Verifies signature and expiry. Does NOT check the code version (that needs the DB). */
export function verifyToken(token: string | undefined, secret: string, now = Date.now()): TokenPayload | null {
  if (!token || !secret) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as TokenPayload;
    if ((p.r !== "member" && p.r !== "admin") || typeof p.v !== "string" || typeof p.e !== "number") return null;
    if (p.e < now) return null;
    return p;
  } catch {
    return null;
  }
}
