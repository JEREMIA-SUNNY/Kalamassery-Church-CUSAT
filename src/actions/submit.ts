"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { getClientIp, getSettings, getSourceHash, isMember } from "@/lib/auth";
import { isCategory } from "@/lib/categories";
import { env } from "@/lib/env";
import { MIN_FORM_FILL_MS } from "@/lib/limits";
import { isLimited, recordHit } from "@/lib/ratelimit";
import { insertRequest } from "@/lib/requests";
import { validateBody, validateName } from "@/lib/sanitize";
import { readFormTime } from "@/lib/token";
import { verifyTurnstile } from "@/lib/turnstile";

export interface SubmitState {
  error?: string;
  fieldErrors?: { body?: string; name?: string };
}

const MAX_FORM_AGE_MS = 6 * 60 * 60 * 1000;

export async function submitRequest(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  if (!(await isMember())) return { error: "Your session has expired. Please reload and enter the group code again." };

  const db = getDb();
  const source = await getSourceHash();

  // Honeypot: real people never see this field. Pretend success so scripts learn nothing.
  if (String(formData.get("website") ?? "") !== "") {
    await recordHit(db, "submit", source);
    redirect("/submit/done");
  }

  // Timing: at least 3 seconds between render and submit, using a server-signed timestamp.
  const renderedAt = readFormTime(formData.get("ft"), env.sessionSecret);
  const age = renderedAt ? Date.now() - renderedAt : -1;
  if (!renderedAt || age < MIN_FORM_FILL_MS || age > MAX_FORM_AGE_MS) {
    return { error: "That was a little quick. Please wait a moment and submit again." };
  }

  if (await isLimited(db, "submit", source)) {
    return { error: "Too many requests have been sent from here recently. Please try again later." };
  }

  if (!(await verifyTurnstile(formData.get("cf-turnstile-response"), await getClientIp()))) {
    await recordHit(db, "submit", source);
    return { error: "We couldn't verify you're not a bot. Please try again." };
  }

  const body = validateBody(formData.get("body"));
  if (!body.ok) return { fieldErrors: { body: body.error } };

  const isAnonymous = String(formData.get("anonymous") ?? "1") !== "0";
  let submitterName: string | null = null;
  if (!isAnonymous) {
    const n = validateName(formData.get("name"));
    if (!n.ok) return { fieldErrors: { name: n.error } };
    submitterName = n.name;
  }

  const rawCat = formData.get("category");
  const category = isCategory(rawCat) ? rawCat : null;
  const isUrgent = formData.get("urgent") === "on" || formData.get("urgent") === "1";
  const settings = await getSettings();

  const id = await insertRequest(db, {
    bodyHtml: body.html,
    bodyText: body.text,
    isAnonymous,
    submitterName,
    category,
    isUrgent,
    holdForReview: settings?.holdForReview ?? false,
  });
  await recordHit(db, "submit", source);
  console.info(`[submit] stored request ${id}`); // ids only, never text
  redirect(settings?.holdForReview ? "/submit/done?held=1" : "/submit/done");
}
