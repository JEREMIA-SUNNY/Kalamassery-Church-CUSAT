import PptxGenJS from "pptxgenjs";
import { formatLongDate } from "./dates";
import { arrange, catStyle, fitSlide, LAYOUTS, type CustomPoint, type Deck, type DeckRequest } from "./deck";
import { parseRichText, type ExportRow } from "./export";

// Deck for projecting at a prayer meeting: a title slide, then numbered list slides
// (01, 02 …) with a category-coloured badge, the request, name · category and the 🙏 count.

const NIGHT = "1E1638";
const VIOLET = "6B45CF";
const INK = "1F1B2E";
const MUTED = "6B6680";
const RED = "B42318";
const SERIF = "Georgia";
const SANS = "Segoe UI";


type TextRun = PptxGenJS.TextProps;

/** Converts the sanitised rich text into pptx text runs, keeping bold/italic/underline/strike. */
export function richTextRuns(html: string, fallback: string, size: number): TextRun[] {
  const blocks = parseRichText(html);
  if (!blocks.length) return [{ text: fallback, options: { fontSize: size } }];
  const out: TextRun[] = [];
  blocks.forEach((b, bi) => {
    const isLast = bi === blocks.length - 1;
    const base = {
      fontSize: size,
      color: b.kind === "quote" ? MUTED : INK,
      italic: b.kind === "quote" || undefined,
      bold: b.kind === "h3" || undefined,
    };
    const runs = b.prefix ? [{ text: b.prefix, bold: false, italic: false, underline: false, strike: false }, ...b.runs] : b.runs;
    runs.forEach((r, ri) => {
      out.push({
        text: r.text.replace(/\n/g, " "),
        options: {
          ...base,
          bold: base.bold || r.bold || undefined,
          italic: base.italic || r.italic || undefined,
          underline: r.underline ? { style: "sng" } : undefined,
          strike: r.strike ? "sngStrike" : undefined,
          breakLine: ri === runs.length - 1 && !isLast ? true : undefined,
        },
      });
    });
  });
  return out;
}

export function toDeckRequest(r: ExportRow): DeckRequest {
  return {
    id: r.id,
    text: r.bodyText,
    anonymous: r.anonymous,
    name: r.anonymous ? null : r.submittedBy,
    category: r.categoryId,
    urgent: r.urgent,
    prayed: r.prayed,
    date: r.date,
  };
}

/** A typed prayer point as an export row, so it is laid out exactly like a request. */
export function customExportRow(p: CustomPoint): ExportRow {
  return {
    id: p.id, anonymous: !p.name, categoryId: null, date: "", time: "", submittedBy: p.name ?? "", category: "",
    urgent: false, prayed: 0, bodyText: p.text, bodyHtml: "", custom: true,
  };
}

export function rangeLabelOf(from: string, to: string): string {
  return from === to ? formatLongDate(from) : `${formatLongDate(from)} – ${formatLongDate(to)}`;
}

/** Builds the deck exactly as arranged. Ids missing from `rows` (hidden/deleted since) are skipped. */
export async function buildDeckPptx(deck: Deck, rows: ExportRow[], groupName: string, rangeLabel: string): Promise<Buffer> {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const sections = deck.sections
    .map((s) => ({ title: s.title, slides: s.slides.map((sl) => sl.ids.map((i) => byId.get(i)).filter((r): r is ExportRow => !!r)).filter((sl) => sl.length) }))
    .filter((s) => s.slides.length);
  const total = sections.reduce((n, s) => n + s.slides.reduce((m, sl) => m + sl.length, 0), 0);
  const slideTotal = 2 + Math.max(1, sections.reduce((n, s) => n + s.slides.length, 0));
  const layout = deck.layout;
  const L = LAYOUTS[layout];

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE"; // 13.33 x 7.5 in
  pptx.title = `${groupName} — ${deck.title}`;
  pptx.company = groupName;
  pptx.defineSlideMaster({
    title: "LIST",
    background: { color: "F5F2FC" },
    objects: [{ rect: { x: 0, y: 0, w: 0.18, h: 7.5, fill: { color: VIOLET } } }],
  });

  // Title
  const title = pptx.addSlide();
  title.background = { color: NIGHT };
  // Sunset glow from solid layered circles (transparency renders inconsistently across viewers)
  const disc = (cx: number, cy: number, r: number, color: string) =>
    title.addShape(pptx.ShapeType.ellipse, { x: cx - r, y: cy - r, w: r * 2, h: r * 2, fill: { color }, line: { color, width: 0 } });
  disc(11.05, 5.0, 3.4, "2A1C48");
  disc(11.05, 5.0, 2.5, "3B2560");
  disc(11.05, 5.0, 1.7, "6E3A6E");
  disc(11.05, 5.0, 1.0, "C9705F");
  disc(11.05, 5.0, 0.55, "F6B66A");
  title.addShape(pptx.ShapeType.ellipse, { x: 7.4, y: 4.75, w: 7.6, h: 4.2, fill: { color: "140C22" }, line: { color: "140C22", width: 0 } });
  title.addShape(pptx.ShapeType.rect, { x: 10.95, y: 2.05, w: 0.2, h: 2.9, fill: { color: "140C22" }, line: { color: "140C22", width: 0 } });
  title.addShape(pptx.ShapeType.rect, { x: 10.45, y: 2.7, w: 1.2, h: 0.18, fill: { color: "140C22" }, line: { color: "140C22", width: 0 } });
  title.addText(groupName, { x: 0.8, y: 1.6, w: 9, h: 0.6, fontFace: SANS, fontSize: 20, color: "D9CBFD", bold: true });
  title.addText(deck.title, { x: 0.8, y: 2.25, w: 9.5, h: 1.4, fontFace: SERIF, fontSize: 54, italic: true, color: "FFFFFF", fit: "shrink" });
  title.addText(rangeLabel, { x: 0.8, y: 3.8, w: 9.5, h: 0.5, fontFace: SANS, fontSize: 20, color: "E6E0F5" });
  title.addText(`${total} request${total === 1 ? "" : "s"} · Let's carry each other in prayer`, {
    x: 0.8, y: 4.4, w: 9.5, h: 0.5, fontFace: SANS, fontSize: 16, color: "BBA3F8",
  });

  let page = 1;
  const chrome = (s: PptxGenJS.Slide, heading: string, count: number) => {
    page++;
    s.addShape(pptx.ShapeType.roundRect, { x: 0.45, y: 0.3, w: 0.62, h: 0.62, fill: { color: VIOLET }, line: { color: VIOLET, width: 0 }, rectRadius: 0.12 });
    s.addText("🙏", { x: 0.45, y: 0.3, w: 0.62, h: 0.62, fontSize: 20, align: "center", valign: "middle" });
    s.addText(
      [
        { text: heading, options: { fontSize: 26, bold: true, color: VIOLET } },
        { text: "   |   ", options: { fontSize: 18, color: "C9C2DB" } },
        { text: rangeLabel, options: { fontSize: 15, color: MUTED } },
      ],
      { x: 1.22, y: 0.3, w: 9.4, h: 0.62, fontFace: SANS, valign: "middle", fit: "shrink" },
    );
    s.addText(`${count} Request${count === 1 ? "" : "s"}`, {
      x: 10.85, y: 0.36, w: 2.05, h: 0.52, fontFace: SANS, fontSize: 15, bold: true, color: "FFFFFF", align: "center", valign: "middle",
      fill: { color: VIOLET }, shape: pptx.ShapeType.roundRect, rectRadius: 0.26,
    });
    s.addShape(pptx.ShapeType.roundRect, { x: 0.45, y: 1.1, w: 12.45, h: 5.62, fill: { color: "FFFFFF" }, line: { color: "EBE6F5", width: 1 }, rectRadius: 0.14 });
    s.addText(groupName, { x: 0.6, y: 6.9, w: 7, h: 0.4, fontFace: SANS, fontSize: 13, color: MUTED });
    s.addText(`Page ${page} of ${slideTotal}`, { x: 10.4, y: 6.9, w: 2.5, h: 0.4, fontFace: SANS, fontSize: 13, color: MUTED, align: "right" });
  };

  if (!total) {
    const s = pptx.addSlide({ masterName: "LIST" });
    chrome(s, deck.title, 0);
    s.addText("No prayer requests for this period.", { x: 0.8, y: 3.4, w: 11.7, h: 1, fontFace: SERIF, fontSize: 30, italic: true, color: MUTED, align: "center" });
  }

  let number = 0;
  for (const sec of sections) {
    sec.slides.forEach((items, si) => {
      const s = pptx.addSlide({ masterName: "LIST" });
      chrome(s, sec.slides.length > 1 ? `${sec.title}  ·  ${si + 1} of ${sec.slides.length}` : sec.title, items.length);
      const fit = fitSlide(items.map((r) => r.bodyText), layout);
      const split = L.cols === 2 ? Math.ceil(items.length / 2) : items.length;
      if (L.cols === 2) s.addShape(pptx.ShapeType.line, { x: 6.67, y: 1.3, w: 0, h: 5.22, line: { color: "EBE6F5", width: 1 } });

      items.forEach((r, i) => {
        number++;
        const col = i < split ? 0 : 1;
        const rowInCol = col ? i - split : i;
        const heights = fit.columns[col]!;
        const x0 = L.xs[col]!;
        const y = 1.26 + heights.slice(0, rowInCol).reduce((a, b) => a + b, 0);
        const h = heights[rowInCol]!;
        const cy = y + h / 2;
        const st = catStyle(r.categoryId);
        s.addText(String(number).padStart(2, "0"), {
          x: x0, y: cy - L.badgeH / 2, w: L.badgeW, h: L.badgeH, fontFace: SANS, fontSize: L.num, bold: true, color: st.c, align: "center", valign: "middle",
          fill: { color: st.tint }, shape: pptx.ShapeType.roundRect, rectRadius: 0.08, margin: 0,
        });
        const barH = Math.max(0.2, Math.min(0.4, h - 0.2));
        s.addShape(pptx.ShapeType.rect, { x: x0 + L.barX, y: cy - barH / 2, w: 0.035, h: barH, fill: { color: r.urgent ? RED : st.c }, line: { color: r.urgent ? RED : st.c, width: 0 } });
        s.addText(richTextRuns(r.bodyHtml, r.bodyText, fit.size), {
          x: x0 + L.textX, y: y + 0.04, w: L.textW, h: h - 0.08, fontFace: SANS, color: INK, valign: "middle", fit: "shrink", margin: 0,
        });
        const who = r.custom ? r.submittedBy || "Prayer point" : r.anonymous ? "Anonymous" : r.submittedBy;
        const metaRuns: TextRun[] = [];
        if (r.urgent) metaRuns.push({ text: "URGENT", options: { bold: true, color: RED, breakLine: true } });
        const plain = r.anonymous || (r.custom && !r.submittedBy);
        metaRuns.push({ text: who, options: { color: plain ? MUTED : INK, bold: !plain || undefined, breakLine: L.cols === 2 && !!r.category } });
        if (r.category) metaRuns.push({ text: L.cols === 2 ? r.category : `  ·  ${r.category}`, options: { color: MUTED } });
        s.addText(metaRuns, { x: x0 + L.metaX, y: cy - 0.32, w: L.metaW, h: 0.64, fontFace: SANS, fontSize: L.meta, valign: "middle", fit: "shrink", margin: 0 });
        if (!r.custom) s.addText(`🙏 ${r.prayed}`, {
          x: x0 + L.pillX, y: cy - 0.15, w: L.pillW, h: 0.3, fontFace: SANS, fontSize: L.pill, bold: true, color: "5B3FB8", align: "center", valign: "middle",
          fill: { color: "F1ECFF" }, shape: pptx.ShapeType.roundRect, rectRadius: 0.15, margin: 0,
        });
        const last = col === 0 ? rowInCol === split - 1 : i === items.length - 1;
        if (!last) s.addShape(pptx.ShapeType.line, { x: x0, y: y + h, w: L.colW, h: 0, line: { color: "F0ECF8", width: 0.75 } });
      });
    });
  }

  const end = pptx.addSlide();
  end.background = { color: NIGHT };
  end.addText("Let's pray together 🙏", { x: 0.8, y: 2.9, w: 11.7, h: 1.4, fontFace: SERIF, fontSize: 48, italic: true, color: "FFFFFF", align: "center" });

  const out = await pptx.write({ outputType: "nodebuffer" });
  return Buffer.from(out as Uint8Array);
}

/** Quick export: one-column numbered list, grouped by category with anonymous requests together. */
export async function buildPptx(rows: ExportRow[], groupName: string, from: string, to: string): Promise<Buffer> {
  const deck = arrange(rows.map(toDeckRequest), "category", "Prayer Requests", "list1");
  return buildDeckPptx(deck, rows, groupName, rangeLabelOf(from, to));
}
