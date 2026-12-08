import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db";
import { getSettings, getSourceHash, issueSession } from "@/lib/auth";
import { checkCode } from "@/lib/codes";
import { isLimited, recordHit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/**
 * Plain HTML form POST (no JavaScript needed), so the gate works in WhatsApp's
 * in-app browser even before hydration. Responds with a 303 redirect.
 */
export async function POST(req: NextRequest) {
  const to = (path: string) => NextResponse.redirect(new URL(path, req.url), 303);

  // Same-origin check (login CSRF defence)
  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  const sameOrigin = !origin || origin === `https://${host}` || origin === `http://${host}`;
  if ((site && site !== "same-origin" && site !== "none") || !sameOrigin) return to("/gate");

  const db = getDb();
  const source = await getSourceHash();
  if (await isLimited(db, "gate_fail", source)) return to("/gate?e=locked");

  const settings = await getSettings();
  if (!settings) return to("/gate?e=setup");

  const form = await req.formData().catch(() => null);
  const code = String(form?.get("code") ?? "");
  if (!(await checkCode(code, settings.groupCodeHash))) {
    await recordHit(db, "gate_fail", source);
    return to("/gate?e=wrong");
  }
  await issueSession("member", settings.groupCodeHash);
  return to("/");
}
