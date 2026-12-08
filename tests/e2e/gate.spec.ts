import { enterGroup, expect, test } from "./fixtures";

test.describe("group code gate", () => {
  test("shows only the gate to a visitor without the code", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByLabel("Group code")).toBeVisible();
    await expect(page.getByText("Prayer Requests")).toHaveCount(0);
    await page.goto("/requests");
    await expect(page).toHaveURL(/\/gate$/);
    await expect(page.getByLabel("Group code")).toBeVisible();
  });

  test("works without JavaScript (WhatsApp in-app browser before hydration)", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, extraHTTPHeaders: { "x-forwarded-for": "10.9.9.9" } });
    const page = await ctx.newPage();
    await page.goto("/");
    await page.getByLabel("Group code").fill("faith-group");
    await page.getByRole("button", { name: "Enter" }).click();
    await expect(page.getByText("Welcome to our Prayer Group")).toBeVisible();
    await ctx.close();
  });

  test("rejects a wrong code", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Group code").fill("nope-nope");
    await page.getByRole("button", { name: "Enter" }).click();
    await expect(page.getByText("isn't right")).toBeVisible();
  });

  test("API routes refuse requests without the cookie", async ({ request }) => {
    const res = await request.get("/api/export?format=txt&from=2026-01-01&to=2026-01-01");
    expect(res.status()).toBe(401);
  });

  test("keeps the app out of search engines", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(await robots.text()).toContain("Disallow: /");
    const res = await request.get("/");
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
    expect(await res.text()).toContain('name="robots" content="noindex, nofollow');
  });

  test("the cookie is httpOnly and the browser never gets a Supabase key", async ({ page, context }) => {
    await enterGroup(page);
    const cookie = (await context.cookies()).find((c) => c.name === "pg_member");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("Lax");
    expect(await page.evaluate(() => document.cookie)).not.toContain("pg_member");
    const html = await page.content();
    expect(html).not.toMatch(/supabase|DATABASE_URL|postgres:\/\//i);
  });

  test("cron endpoint requires the secret", async ({ request }) => {
    expect((await request.get("/api/cron/daily")).status()).toBe(401);
  });
});
