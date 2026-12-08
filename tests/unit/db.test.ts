import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { members, prayerRequests } from "@/db/schema";
import { buildPdf, buildTxt, buildXlsx, toExportRows, parseRichText } from "@/lib/export";
import { isLimited, purgeOldHits, recordHit, type AnyDb } from "@/lib/ratelimit";
import { countVisible, insertRequest, listRequests, recordPrayer } from "@/lib/requests";
import { assignSlot, autofill, getSlots, swapSlots } from "@/lib/roster";
import { testDb } from "./helpers";
import ExcelJS from "exceljs";

let db: AnyDb;

beforeEach(async () => {
  ({ db } = await testDb());
});

const base = { bodyHtml: "<p>pray</p>", bodyText: "pray", category: null, isUrgent: false, holdForReview: false };

describe("insertRequest", () => {
  it("never stores a name on an anonymous request and rounds its time", async () => {
    const id = await insertRequest(db, { ...base, isAnonymous: true, submitterName: "Leak" }, new Date("2026-12-08T05:17:42Z"));
    const [row] = await db.select().from(prayerRequests).where(eq(prayerRequests.id, id));
    expect(row!.submitterName).toBeNull();
    expect(row!.createdAt.toISOString()).toBe("2026-12-08T04:30:00.000Z");
    expect(row!.requestDate).toBe("2026-12-08");
  });

  it("stores the name and exact time for named requests", async () => {
    const now = new Date("2026-12-08T05:17:42Z");
    const id = await insertRequest(db, { ...base, isAnonymous: false, submitterName: "Mary" }, now);
    const [row] = await db.select().from(prayerRequests).where(eq(prayerRequests.id, id));
    expect(row!.submitterName).toBe("Mary");
    expect(row!.createdAt.toISOString()).toBe(now.toISOString());
  });

  it("uses the IST date for a 1 a.m. IST submission", async () => {
    const id = await insertRequest(db, { ...base, isAnonymous: true, submitterName: null }, new Date("2026-12-07T19:30:00Z"));
    const [row] = await db.select().from(prayerRequests).where(eq(prayerRequests.id, id));
    expect(row!.requestDate).toBe("2026-12-08");
  });

  it("database rejects a named anonymous row even if code tried", async () => {
    await expect(
      db.insert(prayerRequests).values({ ...base, isAnonymous: true, submitterName: "x", requestDate: "2026-12-08" }),
    ).rejects.toThrow();
  });
});

describe("listRequests visibility and filters", () => {
  beforeEach(async () => {
    const t = new Date("2026-12-08T06:00:00Z");
    await insertRequest(db, { ...base, bodyText: "healing for mum", category: "health", isAnonymous: true, submitterName: null }, t);
    await insertRequest(db, { ...base, bodyText: "new job", category: "job_exam", isAnonymous: false, submitterName: "Rinu", isUrgent: true }, t);
    await insertRequest(db, { ...base, bodyText: "held one", isAnonymous: true, submitterName: null, holdForReview: true }, t);
    const hid = await insertRequest(db, { ...base, bodyText: "hidden one", isAnonymous: true, submitterName: null }, t);
    await db.update(prayerRequests).set({ hiddenAt: new Date() }).where(eq(prayerRequests.id, hid));
    await insertRequest(db, { ...base, bodyText: "yesterday", isAnonymous: true, submitterName: null }, new Date("2026-12-07T06:00:00Z"));
  });

  const day = { from: "2026-12-08", to: "2026-12-08" };

  it("excludes hidden and held requests", async () => {
    const rows = await listRequests(db, day);
    expect(rows.map((r) => r.bodyText).sort()).toEqual(["healing for mum", "new job"]);
    expect(await countVisible(db)).toBe(3);
  });

  it("filters by category, anonymity, urgency and search", async () => {
    expect((await listRequests(db, { ...day, categories: ["health"] })).map((r) => r.bodyText)).toEqual(["healing for mum"]);
    expect((await listRequests(db, { ...day, who: "named" })).map((r) => r.bodyText)).toEqual(["new job"]);
    expect((await listRequests(db, { ...day, urgentOnly: true })).map((r) => r.bodyText)).toEqual(["new job"]);
    expect((await listRequests(db, { ...day, q: "HEAL" })).map((r) => r.bodyText)).toEqual(["healing for mum"]);
    expect(await listRequests(db, { ...day, q: "%" })).toHaveLength(0);
  });

  it("filters by date range", async () => {
    expect(await listRequests(db, { from: "2026-12-07", to: "2026-12-08" })).toHaveLength(3);
  });
});

describe("prayed count", () => {
  it("counts one tap per device", async () => {
    const id = await insertRequest(db, { ...base, isAnonymous: true, submitterName: null });
    const dev = "3f2b8c1e-1111-4222-8333-444455556666";
    expect(await recordPrayer(db, id, dev)).toEqual({ count: 1, already: false });
    expect(await recordPrayer(db, id, dev)).toEqual({ count: 1, already: true });
    expect(await recordPrayer(db, id, "3f2b8c1e-1111-4222-8333-444455556667")).toEqual({ count: 2, already: false });
  });

  it("refuses taps on held requests", async () => {
    const id = await insertRequest(db, { ...base, isAnonymous: true, submitterName: null, holdForReview: true });
    expect(await recordPrayer(db, id, "3f2b8c1e-1111-4222-8333-444455556666")).toBeNull();
  });
});

describe("rate limiting", () => {
  it("allows 5 submissions per hour per source, then blocks", async () => {
    const now = new Date();
    for (let i = 0; i < 5; i++) {
      expect(await isLimited(db, "submit", "src-a", now)).toBe(false);
      await recordHit(db, "submit", "src-a", now);
    }
    expect(await isLimited(db, "submit", "src-a", now)).toBe(true);
    expect(await isLimited(db, "submit", "src-b", now)).toBe(false);
    expect(await isLimited(db, "submit", "src-a", new Date(now.getTime() + 61 * 60_000))).toBe(false);
  });

  it("enforces the group-wide hourly ceiling", async () => {
    const now = new Date();
    for (let i = 0; i < 30; i++) await recordHit(db, "submit", `src-${i}`, now);
    expect(await isLimited(db, "submit", "brand-new", now)).toBe(true);
  });

  it("locks admin login after 5 failures", async () => {
    for (let i = 0; i < 5; i++) await recordHit(db, "admin_fail", "x");
    expect(await isLimited(db, "admin_fail", "x")).toBe(true);
  });

  it("purges rows older than 24 hours", async () => {
    await recordHit(db, "submit", "old", new Date(Date.now() - 25 * 3600_000));
    await recordHit(db, "submit", "new", new Date());
    await purgeOldHits(db);
    expect(await isLimited(db, "admin_fail", "old")).toBe(false);
    const rows = await db.execute("select source_hash from rate_limit_hits" as never);
    expect(JSON.stringify(rows)).not.toContain("old");
  });
});

describe("roster", () => {
  it("auto-fills, skips assigned days and swaps", async () => {
    const [a, b] = await db
      .insert(members)
      .values([
        { name: "Anil", sortOrder: 1 },
        { name: "Rinu", sortOrder: 2 },
      ])
      .returning();
    await assignSlot(db, "2026-12-09", b!.id);
    const n = await autofill(db, "2026-12-08", "2026-12-11");
    expect(n).toBe(3);
    let slots = await getSlots(db, "2026-12-08", "2026-12-11");
    expect([...slots.values()].sort((x, y) => x.date.localeCompare(y.date)).map((s) => s.memberName)).toEqual(["Anil", "Rinu", "Rinu", "Anil"]);
    await swapSlots(db, "2026-12-08", "2026-12-09");
    slots = await getSlots(db, "2026-12-08", "2026-12-09");
    expect(slots.get("2026-12-08")?.memberId).toBe(b!.id);
    expect(slots.get("2026-12-09")?.memberId).toBe(a!.id);
  });
});

describe("exports", () => {
  it("builds xlsx, txt and pdf with plain-text bodies and no hidden rows", async () => {
    const t = new Date("2026-12-08T06:00:00Z");
    await insertRequest(db, { ...base, bodyHtml: "<p><strong>Heal</strong></p><ul><li><p>mum</p></li></ul>", bodyText: "Heal\n- mum", isAnonymous: true, submitterName: null }, t);
    await insertRequest(db, { ...base, bodyHtml: "<p>=HYPERLINK(1)</p>", bodyText: "=HYPERLINK(1)", isAnonymous: false, submitterName: "Sona" }, t);
    const hid = await insertRequest(db, { ...base, bodyText: "secret hidden", isAnonymous: true, submitterName: null }, t);
    await db.update(prayerRequests).set({ hiddenAt: new Date() }).where(eq(prayerRequests.id, hid));

    const rows = toExportRows(await listRequests(db, { from: "2026-12-08", to: "2026-12-08", sort: "old" }));
    expect(rows).toHaveLength(2);

    const txt = buildTxt(rows, "Prayer Group", "2026-12-08", "2026-12-08");
    expect(txt).toContain("Anonymous");
    expect(txt).toContain("- mum");
    expect(txt).not.toContain("secret hidden");
    expect(txt).not.toContain("<strong>");

    const xlsx = await buildXlsx(rows);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsx as unknown as ArrayBuffer);
    const ws = wb.worksheets[0]!;
    expect(ws.getRow(1).values).toContain("Submitted by");
    expect(ws.rowCount).toBe(3);
    const cells = [ws.getRow(2).getCell(7).value, ws.getRow(3).getCell(7).value];
    expect(cells).toContain("'=HYPERLINK(1)"); // formula injection neutralised

    const pdf = await buildPdf(rows, "Prayer Group", "2026-12-08", "2026-12-08");
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("parses rich text into styled runs for the PDF", () => {
    const blocks = parseRichText("<h3>Title</h3><p>a <strong>b</strong></p><ol><li><p>x</p></li><li><p>y</p></li></ol><blockquote><p>q</p></blockquote>");
    expect(blocks.map((b) => b.kind)).toEqual(["h3", "p", "li", "li", "quote"]);
    expect(blocks[1]!.runs[1]).toMatchObject({ text: "b", bold: true });
    expect(blocks[2]!.prefix).toBe("1. ");
    expect(blocks[3]!.prefix).toBe("2. ");
  });
});
