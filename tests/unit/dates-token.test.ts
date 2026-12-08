import { describe, expect, it } from "vitest";
import { addDays, daysBetween, istDate, isValidYmd, monthRange, roundToHour, weekRange } from "@/lib/dates";
import { codeFingerprint, createToken, readFormTime, signFormTime, verifyToken } from "@/lib/token";
import { planAutofill } from "@/lib/roster";
import { monthlySalt, sourceHash } from "@/lib/ratelimit";

describe("IST dates", () => {
  it("puts 1 a.m. IST on the IST day, not the previous UTC day", () => {
    // 2026-12-07 19:30 UTC == 2026-12-08 01:00 IST
    expect(istDate(new Date("2026-12-07T19:30:00Z"))).toBe("2026-12-08");
    expect(istDate(new Date("2026-12-07T18:29:00Z"))).toBe("2026-12-07");
  });

  it("computes Monday-based weeks and months", () => {
    expect(weekRange("2026-12-09")).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(weekRange("2026-12-13")).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(monthRange("2024-02-10")).toEqual({ from: "2024-02-01", to: "2024-02-29" });
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween("2026-12-30", "2027-01-02")).toHaveLength(4);
  });

  it("validates YYYY-MM-DD strictly", () => {
    expect(isValidYmd("2026-02-28")).toBe(true);
    expect(isValidYmd("2026-02-30")).toBe(false);
    expect(isValidYmd("2026-2-3")).toBe(false);
    expect(isValidYmd("'; drop table")).toBe(false);
  });

  it("rounds anonymous timestamps down to the IST hour", () => {
    // 10:47 IST (05:17 UTC) -> 10:00 IST (04:30 UTC)
    expect(roundToHour(new Date("2026-12-08T05:17:42.123Z")).toISOString()).toBe("2026-12-08T04:30:00.000Z");
  });
});

describe("session tokens", () => {
  const secret = "test-secret";
  it("round-trips and rejects tampering", () => {
    const t = createToken({ r: "member", v: "abc", e: Date.now() + 1000 }, secret);
    expect(verifyToken(t, secret)?.r).toBe("member");
    expect(verifyToken(t, "other")).toBeNull();
    const [body, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ r: "admin", v: "abc", e: Date.now() + 1000 })).toString("base64url");
    expect(verifyToken(`${forged}.${sig}`, secret)).toBeNull();
    expect(verifyToken(`${body}.`, secret)).toBeNull();
  });

  it("rejects expired tokens", () => {
    const t = createToken({ r: "member", v: "abc", e: Date.now() - 1 }, secret);
    expect(verifyToken(t, secret)).toBeNull();
  });

  it("fingerprints change when the code hash changes (rotation signs everyone out)", () => {
    expect(codeFingerprint("hash-a")).not.toBe(codeFingerprint("hash-b"));
  });

  it("signs form render times so the 3-second rule can't be faked", () => {
    const v = signFormTime(12345, secret);
    expect(readFormTime(v, secret)).toBe(12345);
    expect(readFormTime(v.replace("12345", "1"), secret)).toBeNull();
    expect(readFormTime("garbage", secret)).toBeNull();
  });
});

describe("rate-limit source hashing", () => {
  it("is stable within a month and changes across months", () => {
    const a = sourceHash("1.2.3.4", "s", new Date("2026-12-01"));
    expect(sourceHash("1.2.3.4", "s", new Date("2026-12-31"))).toBe(a);
    expect(sourceHash("1.2.3.4", "s", new Date("2027-01-01"))).not.toBe(a);
    expect(a).not.toContain("1.2.3.4");
    expect(monthlySalt("s", new Date("2026-12-05"))).toHaveLength(64);
  });
});

describe("planAutofill", () => {
  it("cycles members in order, skipping assigned dates, continuing from the last one", () => {
    const plan = planAutofill(["d1", "d2", "d3", "d4"], new Set(["d2"]), ["a", "b", "c"], "b");
    expect(plan).toEqual([
      { date: "d1", memberId: "c" },
      { date: "d3", memberId: "a" },
      { date: "d4", memberId: "b" },
    ]);
  });

  it("returns nothing without members", () => {
    expect(planAutofill(["d1"], new Set(), [], null)).toEqual([]);
  });
});
