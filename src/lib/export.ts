import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import type { PrayerRequest } from "@/db/schema";
import { categoryLabel } from "./categories";
import { formatLongDate, formatTime } from "./dates";
import { htmlToPlainText, sanitizeHtml } from "./sanitize";

export type ExportFormat = "xlsx" | "txt" | "pdf" | "pptx";

export interface ExportRow {
  id: string;
  anonymous: boolean;
  categoryId: string | null;
  date: string;
  time: string;
  submittedBy: string;
  category: string;
  urgent: boolean;
  prayed: number;
  bodyText: string;
  bodyHtml: string;
  /** A prayer point typed in the slide builder (plain text, no 🙏 count). */
  custom?: boolean;
}

export function toExportRows(rows: PrayerRequest[]): ExportRow[] {
  // oldest first within the file reads naturally as a list for the day
  return [...rows]
    .sort((a, b) => (a.requestDate === b.requestDate ? +a.createdAt - +b.createdAt : a.requestDate < b.requestDate ? -1 : 1))
    .map((r) => ({
      id: r.id,
      anonymous: r.isAnonymous,
      categoryId: r.category,
      date: r.requestDate,
      time: formatTime(r.createdAt),
      submittedBy: r.isAnonymous ? "Anonymous" : (r.submitterName ?? "Anonymous"),
      category: categoryLabel(r.category) ?? "",
      urgent: r.isUrgent,
      prayed: r.prayedCount,
      bodyText: htmlToPlainText(sanitizeHtml(r.bodyHtml)) || r.bodyText,
      bodyHtml: sanitizeHtml(r.bodyHtml),
    }));
}

function groupByDate(rows: ExportRow[]): Map<string, ExportRow[]> {
  const m = new Map<string, ExportRow[]>();
  for (const r of rows) m.set(r.date, [...(m.get(r.date) ?? []), r]);
  return m;
}

export function fileName(format: ExportFormat, from: string, to: string): string {
  const range = from === to ? from : `${from}_to_${to}`;
  return `prayer-requests_${range}.${format}`;
}

export function buildTxt(rows: ExportRow[], groupName: string, from: string, to: string): string {
  const lines: string[] = [];
  lines.push(`${groupName} — Prayer Requests`);
  lines.push(from === to ? formatLongDate(from) : `${formatLongDate(from)} – ${formatLongDate(to)}`);
  lines.push("");
  if (!rows.length) lines.push("No prayer requests for this period.");
  for (const [date, items] of groupByDate(rows)) {
    lines.push(`== ${formatLongDate(date)} (${items.length}) ==`);
    lines.push("");
    items.forEach((r, i) => {
      const meta = [r.submittedBy, r.category, r.urgent ? "URGENT" : "", `Prayed: ${r.prayed}`].filter(Boolean).join(" · ");
      lines.push(`${i + 1}. ${meta}`);
      for (const l of r.bodyText.split("\n")) lines.push(`   ${l}`);
      lines.push("");
    });
  }
  return lines.join("\r\n");
}

export async function buildXlsx(rows: ExportRow[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Prayer Group";
  const ws = wb.addWorksheet("Prayer requests");
  ws.columns = [
    { header: "Date", key: "date", width: 12 },
    { header: "Time", key: "time", width: 10 },
    { header: "Submitted by", key: "submittedBy", width: 20 },
    { header: "Category", key: "category", width: 14 },
    { header: "Urgent", key: "urgent", width: 8 },
    { header: "Prayed count", key: "prayed", width: 12 },
    { header: "Request", key: "bodyText", width: 80 },
  ];
  ws.getRow(1).font = { bold: true };
  for (const r of rows) {
    const row = ws.addRow({ ...r, urgent: r.urgent ? "Yes" : "No" });
    row.getCell("bodyText").alignment = { wrapText: true, vertical: "top" };
    row.alignment = { vertical: "top" };
    // Spreadsheet formula injection guard: never let a cell start with = + - @
    const cell = row.getCell("bodyText");
    if (typeof cell.value === "string" && /^[=+\-@]/.test(cell.value)) cell.value = `'${cell.value}`;
    const by = row.getCell("submittedBy");
    if (typeof by.value === "string" && /^[=+\-@]/.test(by.value)) by.value = `'${by.value}`;
  }
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf as ArrayBuffer);
}

// ---------- PDF: renders the sanitised rich text with formatting ----------

interface Run {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
}
interface Block {
  kind: "p" | "h3" | "quote" | "li";
  prefix?: string;
  runs: Run[];
}

const DECODE: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

/** Parses the allowlisted HTML (no attributes) into blocks of styled runs. */
export function parseRichText(html: string): Block[] {
  const blocks: Block[] = [];
  const style = { bold: 0, italic: 0, underline: 0, strike: 0 };
  const lists: { type: "ul" | "ol"; n: number }[] = [];
  let quote = 0;
  let current: Block | null = null;
  const open = (kind: Block["kind"], prefix?: string) => {
    current = { kind: quote && kind === "p" ? "quote" : kind, prefix, runs: [] };
    blocks.push(current);
  };
  const re = /<(\/?)(\w+)\s*\/?>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const [, close, tag, text] = m;
    if (text !== undefined) {
      const t = text.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (e) => DECODE[e] ?? e);
      if (!t.trim() && !current) continue;
      if (!current) open("p");
      current!.runs.push({
        text: t,
        bold: style.bold > 0,
        italic: style.italic > 0,
        underline: style.underline > 0,
        strike: style.strike > 0,
      });
      continue;
    }
    const isClose = close === "/";
    const d = isClose ? -1 : 1;
    switch (tag) {
      case "strong":
        style.bold += d;
        break;
      case "em":
        style.italic += d;
        break;
      case "u":
        style.underline += d;
        break;
      case "s":
        style.strike += d;
        break;
      case "p":
      case "h3":
        if (isClose) current = null;
        else if (!lists.length) open(tag as "p" | "h3");
        break;
      case "blockquote":
        quote += d;
        current = null;
        break;
      case "ul":
      case "ol":
        if (isClose) lists.pop();
        else lists.push({ type: tag, n: 0 });
        current = null;
        break;
      case "li":
        if (isClose) current = null;
        else {
          const l = lists[lists.length - 1];
          const indent = "   ".repeat(Math.max(0, lists.length - 1));
          const prefix = l?.type === "ol" ? `${indent}${++l.n}. ` : `${indent}• `;
          open("li", prefix);
        }
        break;
      case "br":
        if (current) (current as Block).runs.push({ text: "\n", bold: false, italic: false, underline: false, strike: false });
        break;
    }
  }
  return blocks.filter((b) => b.runs.some((r) => r.text.trim()));
}

function font(r: { bold: boolean; italic: boolean }): string {
  if (r.bold && r.italic) return "Helvetica-BoldOblique";
  if (r.bold) return "Helvetica-Bold";
  if (r.italic) return "Helvetica-Oblique";
  return "Helvetica";
}

const VIOLET = "#5b3aa8";
const MUTED = "#6b6680";

export function buildPdf(rows: ExportRow[], groupName: string, from: string, to: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50, info: { Title: `${groupName} — Prayer Requests` } });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.font("Times-Bold").fontSize(22).fillColor(VIOLET).text(`${groupName}`, { align: "center" });
    doc.font("Times-Italic").fontSize(14).fillColor("#333").text("Prayer Requests", { align: "center" });
    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor(MUTED)
      .text(from === to ? formatLongDate(from) : `${formatLongDate(from)} – ${formatLongDate(to)}`, { align: "center" });
    doc.moveDown(1.5);

    if (!rows.length) {
      doc.font("Helvetica").fontSize(12).fillColor("#333").text("No prayer requests for this period.", { align: "center" });
    }

    for (const [date, items] of groupByDate(rows)) {
      if (doc.y > 700) doc.addPage();
      doc.font("Times-Bold").fontSize(16).fillColor(VIOLET).text(formatLongDate(date));
      doc
        .moveTo(doc.page.margins.left, doc.y + 2)
        .lineTo(doc.page.width - doc.page.margins.right, doc.y + 2)
        .strokeColor("#d9cff5")
        .stroke();
      doc.moveDown(0.6);
      items.forEach((r, i) => {
        if (doc.y > 720) doc.addPage();
        const meta = [r.submittedBy, r.time, r.category, r.urgent ? "URGENT" : "", `Prayed ${r.prayed}`]
          .filter(Boolean)
          .join("  ·  ");
        doc.font("Helvetica-Bold").fontSize(11).fillColor("#222").text(`${i + 1}.  `, { continued: true });
        doc.font("Helvetica").fontSize(9).fillColor(r.urgent ? "#b42318" : MUTED).text(meta);
        doc.moveDown(0.2);
        for (const b of parseRichText(r.bodyHtml)) {
          const size = b.kind === "h3" ? 12.5 : 11;
          const indent = b.kind === "quote" ? 18 : b.kind === "li" ? 10 : 0;
          const color = b.kind === "quote" ? "#4a4560" : "#1f1b2e";
          const runs = b.prefix ? [{ text: b.prefix, bold: false, italic: false, underline: false, strike: false }, ...b.runs] : b.runs;
          runs.forEach((run, idx) => {
            doc
              .font(b.kind === "h3" ? "Helvetica-Bold" : font(run))
              .fontSize(size)
              .fillColor(color)
              .text(run.text, doc.page.margins.left + 16 + indent, undefined, {
                continued: idx < runs.length - 1,
                underline: run.underline,
                strike: run.strike,
              });
          });
          doc.moveDown(0.25);
        }
        doc.x = doc.page.margins.left;
        doc.moveDown(0.6);
      });
      doc.moveDown(0.5);
    }
    doc.end();
  });
}
