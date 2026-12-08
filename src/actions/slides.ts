"use server";

import { getDb } from "@/db";
import { isMember } from "@/lib/auth";
import { isValidYmd } from "@/lib/dates";
import { LIMITS, MAX_RANGE_DAYS, type DeckRequest } from "@/lib/deck";
import { toExportRows } from "@/lib/export";
import { toDeckRequest } from "@/lib/export-pptx";
import { listRequests } from "@/lib/requests";

/** Visible requests for the slide builder (plain text only; the PPTX is rendered from the DB). */
export async function loadDeckRequests(from: string, to: string): Promise<{ ok: true; requests: DeckRequest[] } | { ok: false; error: string }> {
  if (!(await isMember())) return { ok: false, error: "Your session has expired. Please re-enter the group code." };
  if (!isValidYmd(from) || !isValidYmd(to) || from > to) return { ok: false, error: "Pick a valid date range." };
  if ((Date.parse(to) - Date.parse(from)) / 86_400_000 + 1 > MAX_RANGE_DAYS) return { ok: false, error: `Pick a range of at most ${MAX_RANGE_DAYS} days.` };
  const rows = toExportRows(await listRequests(getDb(), { from, to, sort: "old", limit: LIMITS.requests }));
  return { ok: true, requests: rows.map(toDeckRequest) };
}
