import { enterGroup, expect, fillRequest, submitRequest, test } from "./fixtures";

test.describe("submitting and reading requests", () => {
  test.beforeEach(async ({ page }) => enterGroup(page));

  test("anonymous submission is the default and shows as Anonymous", async ({ page }) => {
    await page.goto("/submit");
    await expect(page.getByRole("radio", { name: "Post anonymously" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByLabel("Your name")).toHaveCount(0);

    const text = `Healing for my mother ${Date.now()}`;
    await submitRequest(page, { text, bold: true, category: "Health" });
    await expect(page).toHaveURL(/\/submit\/done/);
    await expect(page.getByText("can't be edited or removed later")).toBeVisible();

    await page.goto("/requests");
    const card = page.locator("article", { hasText: text });
    await expect(card).toBeVisible();
    await expect(card.getByText("Anonymous")).toBeVisible();
    await expect(card.getByText("Health")).toBeVisible();
    await expect(card.locator("strong")).toContainText("Healing");
  });

  test("name field appears only with Show my name, and the name is displayed", async ({ page }) => {
    const text = `Job interview on Friday ${Date.now()}`;
    await submitRequest(page, { text, name: "Rinu", urgent: true });
    await expect(page).toHaveURL(/\/submit\/done/);
    await page.goto("/requests");
    const card = page.locator("article", { hasText: text });
    await expect(card.getByText("Rinu")).toBeVisible();
    await expect(card.getByText("Urgent")).toBeVisible();
  });

  test("rejects a submission made faster than 3 seconds", async ({ page }) => {
    await fillRequest(page, { text: "too quick" });
    await page.getByRole("button", { name: "Submit Prayer Request" }).click();
    await expect(page.getByText("a little quick")).toBeVisible();
  });

  test("rejects links in the request body", async ({ page }) => {
    await submitRequest(page, { text: "visit www.spam-site.com for prizes", expectSuccess: false });
    await expect(page.getByText("Links aren't allowed")).toBeVisible();
  });

  test("character counter and 500 cap", async ({ page }) => {
    await page.goto("/submit");
    const editor = page.getByRole("textbox", { name: "Your prayer request" });
    await editor.click();
    await page.keyboard.insertText("a".repeat(501));
    await expect(page.getByText("501 / 500")).toBeVisible();
    await expect(page.getByRole("button", { name: "Submit Prayer Request" })).toBeDisabled();
  });

  test("🙏 counts once per device", async ({ page }) => {
    const text = `Pray for exams ${Date.now()}`;
    await submitRequest(page, { text });
    await page.goto("/requests");
    const card = page.locator("article", { hasText: text });
    const btn = card.getByRole("button", { name: /prayed/ });
    await expect(btn).toHaveText(/0/);
    await btn.click();
    await expect(btn).toHaveText(/1/);
    await expect(btn).toHaveAttribute("aria-pressed", "true");
    await btn.click();
    await page.reload();
    await expect(page.locator("article", { hasText: text }).getByRole("button", { name: /prayed/ })).toHaveText(/1/);
  });

  test("dashboard grouping, search and filters", async ({ page }) => {
    const text = `Searchable thanksgiving ${Date.now()}`;
    await submitRequest(page, { text, category: "Thanksgiving" });
    await page.goto("/requests");
    for (const v of ["Week", "Month", "Range", "Day"]) {
      await page.getByRole("tab", { name: v }).click();
      await expect(page.getByRole("tab", { name: v })).toHaveAttribute("aria-selected", "true");
      await expect(page.locator("article", { hasText: text })).toBeVisible();
    }
    await page.getByPlaceholder("Search requests…").fill("searchable thanks");
    await expect(page).toHaveURL(/q=searchable/);
    await expect(page.locator("article")).toHaveCount(1);
    await page.getByRole("button", { name: /Filters/ }).click();
    await page.getByRole("checkbox", { name: "Urgent only" }).click();
    await expect(page).toHaveURL(/urgent=1/);
    await expect(page.getByText("No prayer requests here.")).toBeVisible();
  });

  test("request detail page", async ({ page }) => {
    const text = `Detail view request ${Date.now()}`;
    await submitRequest(page, { text });
    await page.goto("/requests");
    await page.locator("article", { hasText: text }).getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Open request" }).click();
    await expect(page).toHaveURL(/\/r\/[0-9a-f-]{36}/);
    await expect(page.getByText(text)).toBeVisible();
    await page.goto("/r/00000000-0000-4000-8000-000000000000");
    await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  });

  test("export in all four formats", async ({ page }) => {
    const text = `Export me ${Date.now()}`;
    await submitRequest(page, { text });
    await page.goto("/");
    const dialog = page.getByRole("dialog", { name: "Export prayer list" });
    for (const [label, ext] of [["Plain text", "txt"], ["Excel", "xlsx"], ["PDF", "pdf"], ["PowerPoint", "pptx"]] as const) {
      await page.getByRole("button", { name: "Export Today's List" }).click();
      await expect(dialog).toBeVisible();
      await dialog.getByText(label, { exact: true }).click();
      const dl = page.waitForEvent("download");
      await dialog.getByRole("link", { name: "Generate" }).click();
      const file = await dl;
      expect(file.suggestedFilename()).toMatch(new RegExp(`^prayer-requests_\\d{4}-\\d{2}-\\d{2}\\.${ext}$`));
      if (ext === "txt") {
        const body = await (await import("node:fs/promises")).readFile((await file.path())!, "utf8");
        expect(body).toContain(text);
        expect(body).not.toContain("<p>");
      }
      await expect(dialog).toBeHidden();
    }
  });
});
