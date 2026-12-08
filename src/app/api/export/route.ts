import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db";
import { audit } from "@/lib/audit";
import { getSettings, getSourceHash, isMember } from "@/lib/auth";
import { isValidYmd } from "@/lib/dates";
import { buildPdf, buildTxt, buildXlsx, fileName, toExportRows, type ExportFormat } from "@/lib/export";
import { buildPptx } from "@/lib/export-pptx";
import { isLimited, recordHit } from "@/lib/ratelimit";
import { listRequests } from "@/lib/requests";

export const dynamic = "force-dynamic";

const TYPES: Record<ExportFormat, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain; charset=utf-8",
  pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

// Generated server-side and streamed back; nothing is ever written to storage.
export async function GET(req: NextRequest) {
  if (!(await isMember())) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") as ExportFormat;
  const from = sp.get("from") ?? "";
  const to = sp.get("to") ?? "";
  if (!Object.hasOwn(TYPES, format) || !isValidYmd(from) || !isValidYmd(to) || from > to) {
    return NextResponse.json({ error: "invalid export parameters" }, { status: 400 });
  }
  const db = getDb();
  const source = await getSourceHash();
  if (await isLimited(db, "export", source)) return NextResponse.json({ error: "too many exports" }, { status: 429 });
  await recordHit(db, "export", source);

  const settings = await getSettings();
  const group = settings?.groupName ?? "Prayer Group";
  const rows = toExportRows(await listRequests(db, { from, to, sort: "old", limit: 5000 }));

  let body: Buffer | string;
  if (format === "xlsx") body = await buildXlsx(rows);
  else if (format === "pptx") body = await buildPptx(rows, group, from, to);
  else if (format === "pdf") body = await buildPdf(rows, group, from, to);
  else body = "﻿" + buildTxt(rows, group, from, to);

  await audit(db, "export", null, { format, from, to, count: rows.length });

  return new NextResponse(typeof body === "string" ? body : new Uint8Array(body), {
    headers: {
      "Content-Type": TYPES[format],
      "Content-Disposition": `attachment; filename="${fileName(format, from, to)}"`,
      "Cache-Control": "no-store, private",
    },
  });
}
