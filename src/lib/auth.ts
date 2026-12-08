import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { settings } from "@/db/schema";
import { env } from "./env";
import {
  ADMIN_COOKIE,
  ADMIN_TTL_MS,
  MEMBER_COOKIE,
  MEMBER_TTL_MS,
  codeFingerprint,
  createToken,
  verifyToken,
  type Role,
} from "./token";
import { sourceHash } from "./ratelimit";

export class AuthError extends Error {
  constructor(message = "Not allowed") {
    super(message);
  }
}

export const getSettings = cache(async () => {
  const [row] = await getDb().select().from(settings).where(eq(settings.id, 1)).limit(1);
  return row ?? null;
});

export async function getClientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return h.get("x-real-ip")?.trim() || "unknown";
}

export async function getSourceHash(): Promise<string> {
  return sourceHash(await getClientIp(), env.rateLimitSecret);
}

/** Valid member session (signature, expiry, and issued against the current group code). */
export const isMember = cache(async (): Promise<boolean> => {
  const store = await cookies();
  const p = verifyToken(store.get(MEMBER_COOKIE)?.value, env.sessionSecret);
  if (!p || p.r !== "member") return false;
  const s = await getSettings();
  return !!s && p.v === codeFingerprint(s.groupCodeHash);
});

export const isAdmin = cache(async (): Promise<boolean> => {
  if (!(await isMember())) return false;
  const store = await cookies();
  const p = verifyToken(store.get(ADMIN_COOKIE)?.value, env.sessionSecret);
  if (!p || p.r !== "admin") return false;
  const s = await getSettings();
  return !!s && p.v === codeFingerprint(s.adminCodeHash);
});

export async function requireMember(): Promise<void> {
  if (!(await isMember())) throw new AuthError("Please enter the group code first.");
}

export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) throw new AuthError("Admin code required.");
}

export async function issueSession(role: Role, codeHash: string): Promise<void> {
  const ttl = role === "admin" ? ADMIN_TTL_MS : MEMBER_TTL_MS;
  const token = createToken({ r: role, v: codeFingerprint(codeHash), e: Date.now() + ttl }, env.sessionSecret);
  const store = await cookies();
  store.set(role === "admin" ? ADMIN_COOKIE : MEMBER_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(ttl / 1000),
  });
}

export async function clearSession(role: Role): Promise<void> {
  const store = await cookies();
  store.delete(role === "admin" ? ADMIN_COOKIE : MEMBER_COOKIE);
}
