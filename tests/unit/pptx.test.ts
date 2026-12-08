import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import type { ExportRow } from "@/lib/export";
import { buildDeckPptx, buildPptx, customExportRow, richTextRuns } from "@/lib/export-pptx";

let n = 0;
const row = (date: string, text: string, extra: Partial<ExportRow> = {}): ExportRow => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
  anonymous: true,
  categoryId: "health",
  date,
  time: "10:00 am",
  submittedBy: "Anonymous",
  category: "Health",
  urgent: false,
  prayed: 3,
  bodyText: text,
  bodyHtml: `<p>${text}</p>`,
  ...extra,
});

async function slidesOf(buf: Buffer) {
  const zip = await JSZip.loadAsync(buf);
  const names = Object.keys(zip.files).filter((x) => /^ppt\/slides\/slide\d+\.xml$/.test(x));
  names.sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  return Promise.all(names.map((x) => zip.file(x)!.async("string")));
}

describe("pptx export", () => {
  it("quick export lists requests as numbered rows, urgent first", async () => {
    const rows = [
      ...Array.from({ length: 8 }, (_, i) => row("2026-12-08", `Health request ${i}`)),
      row("2026-12-08", "New job", { anonymous: false, submittedBy: "Rinu", categoryId: "job_exam", category: "Job or exam", bodyHtml: "<p><strong>New</strong> job</p>" }),
      row("2026-12-07", "Urgent one", { urgent: true }),
    ];
    const slides = await slidesOf(await buildPptx(rows, "Prayer Group", "2026-12-07", "2026-12-08"));
    // title + one list slide (10 short requests fit) + closing
    expect(slides).toHaveLength(3);
    const all = slides.join("");
    expect(all).toContain("10 Requests");
    expect(all).toContain(">01<");
    expect(all).toContain(">10<");
    expect(slides[1]!.indexOf("Urgent one")).toBeLessThan(slides[1]!.indexOf("Health request 0"));
    expect(all).toContain("URGENT");
    expect(all).toContain("Rinu");
    expect(all).toMatch(/b="1"[^>]*>[\s\S]*New/); // bold run kept
  });

  it("follows a hand-made arrangement and skips ids it doesn't know", async () => {
    const a = row("2026-12-08", "Alpha");
    const b = row("2026-12-08", "Bravo");
    const deck = {
      title: "Friday meeting",
      layout: "list2" as const,
      sections: [
        { id: "1", title: "Students", slides: [{ id: "s1", ids: [b.id, a.id] }] },
        { id: "2", title: "Empty", slides: [{ id: "s2", ids: ["00000000-0000-4000-8000-999999999999"] }] },
      ],
    };
    const slides = await slidesOf(await buildDeckPptx(deck, [a, b], "G", "8 Dec"));
    // title + 1 slide + closing
    expect(slides).toHaveLength(3);
    expect(slides[0]).toContain("Friday meeting");
    expect(slides[1]).toContain("Students");
    expect(slides[1]!.indexOf("Bravo")).toBeLessThan(slides[1]!.indexOf("Alpha"));
    expect(slides.join("")).not.toContain("Empty");
  });

  it("empty range still produces a deck", async () => {
    const empty = await slidesOf(await buildPptx([], "G", "2026-12-08", "2026-12-08"));
    expect(empty.join("")).toContain("No prayer requests");
  });

  it("keeps list numbering in rich text runs", () => {
    const runs = richTextRuns("<ol><li><p>one</p></li><li><p>two</p></li></ol>", "", 24);
    expect(runs.map((r) => r.text).join("")).toBe("1. one2. two");
  });

  it("draws typed prayer points as numbered rows without a prayed count", async () => {
    const r = row("2026-12-08", "Healing for mum");
    const p1 = customExportRow({ id: "c-aaaa1", text: "For the youth camp", name: "Church" });
    const p2 = customExportRow({ id: "c-aaaa2", text: "Rain in Kerala", name: null });
    const deck = { title: "Meeting", layout: "list1" as const, sections: [{ id: "1", title: "Our points", slides: [{ id: "s", ids: [r.id, p1.id, p2.id] }] }] };
    const slides = await slidesOf(await buildDeckPptx(deck, [r, p1, p2], "Prayer Group", "8 Dec"));
    const list = slides[1]!;
    expect(list).toContain("For the youth camp");
    expect(list).toContain("Church");
    expect(list).toContain("Prayer point");
    expect(list).toContain("03");
    expect(list.match(/🙏 \d/g)).toHaveLength(1);
  });
});
