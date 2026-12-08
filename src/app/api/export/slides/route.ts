import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db";
import { audit } from "@/lib/audit";
import { getSettings, getSourceHash, isMember } from "@/lib/auth";
import { isValidYmd } from "@/lib/dates";
import { deckIds, parseDeck } from "@/lib/deck";
import { fileName, toExportRows } from "@/lib/export";
import { buildDeckPptx, customExportRow, rangeLabelOf } from "@/lib/export-pptx";
import { isLimited, recordHit } from "@/lib/ratelimit";
import { listRequests } from "@/lib/requests";

export const dynamic = "force-dynamic";

/** Builds a PowerPoint from a member-arranged deck. Request text always comes from the DB; only typed prayer points come from the client. */
export async function POST(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if ((site && site !== "same-origin") || (origin && origin !== `https://${host}` && origin !== `http://${host}`)) {
    return NextResponse.json({ error: "cross-site request" }, { status: 403 });
  }
  if (!(await isMember())) return NextResponse.json({ error: "unauthorised" }, { status: 401 });

  let body: { from?: unknown; to?: unknown; deck?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  const from = typeof body.from === "string" ? body.from : "";
  const to = typeof body.to === "string" ? body.to : "";
  const deck = parseDeck(body.deck);
  if (!deck || !isValidYmd(from) || !isValidYmd(to) || from > to) return NextResponse.json({ error: "invalid deck" }, { status: 400 });

  const db = getDb();
  const source = await getSourceHash();
  if (await isLimited(db, "export", source)) return NextResponse.json({ error: "too many exports" }, { status: 429 });
  await recordHit(db, "export", source);

  // Only visible requests inside the chosen range can appear, whatever ids the client sends.
  const wanted = new Set(deckIds(deck));
  // Typed prayer points are the only text taken from the client; they are drawn as plain text.
  const rows = [
    ...toExportRows(await listRequests(db, { from, to, sort: "old", limit: 5000 })).filter((r) => wanted.has(r.id)),
    ...(deck.custom ?? []).map(customExportRow),
  ];
  const settings = await getSettings();
  const buf = await buildDeckPptx(deck, rows, settings?.groupName ?? "Prayer Group", rangeLabelOf(from, to));
  await audit(db, "export", null, { format: "pptx-custom", from, to, count: rows.length, sections: deck.sections.length });

  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "Content-Disposition": `attachment; filename="${fileName("pptx", from, to)}"`,
      "Cache-Control": "no-store, private",
    },
  });
}
