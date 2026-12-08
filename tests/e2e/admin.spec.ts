import { ADMIN_CODE, enterGroup, expect, GROUP_CODE, submitRequest, test, unlockAdmin } from "./fixtures";

test.describe.serial("admin", () => {
  test.beforeEach(async ({ page }) => enterGroup(page));

  test("wrong admin code is refused; members cannot use admin actions", async ({ page }) => {
    await page.goto("/admin");
    await page.getByLabel("Admin code").fill("wrong-code");
    await page.getByRole("button", { name: "Unlock admin" }).click();
    await expect(page.getByText("isn't right")).toBeVisible();
    // a member sees no Hide/Delete in the overflow menu
    await submitRequest(page, { text: `Member view ${Date.now()}` });
    await page.goto("/requests");
    await page.getByRole("button", { name: "More actions" }).first().click();
    await expect(page.getByRole("menuitem", { name: "Hide" })).toHaveCount(0);
  });

  test("manage members and auto-fill the roster", async ({ page }) => {
    await unlockAdmin(page);
    await page.getByRole("tab", { name: "Members" }).click();
    await page.getByLabel("New member name").fill("Sona Mary");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("button", { name: "Sona Mary", exact: true })).toBeVisible();

    await page.getByRole("tab", { name: "Roster" }).click();
    await page.getByRole("button", { name: "Auto-fill" }).click();
    await expect(page.getByRole("status")).toContainText(/Filled \d+ day/);

    await page.goto("/");
    await expect(page.getByText("No collector today")).toHaveCount(0);
    await page.goto("/roster");
    await expect(page.locator("[data-date]").filter({ hasText: "Anil George" }).first()).toBeVisible();
  });

  test("hide removes a request from the dashboard and exports", async ({ page }) => {
    const text = `Spam to hide ${Date.now()}`;
    await submitRequest(page, { text });
    await unlockAdmin(page);
    await page.goto("/requests");
    const card = page.locator("article", { hasText: text });
    await card.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Hide" }).click();
    await page.getByRole("textbox", { name: "Reason (optional)" }).fill("spam");
    await page.getByRole("button", { name: "Hide request" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Request hidden" })).toBeVisible();
    await page.reload();
    await expect(page.locator("article", { hasText: text })).toHaveCount(0);
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const res = await page.request.get(`/api/export?format=txt&from=${today}&to=${today}`);
    expect(await res.text()).not.toContain(text);
  });

  test("hold-for-review queues new requests until approved", async ({ page }) => {
    await unlockAdmin(page);
    await page.getByRole("checkbox", { name: /Queue new requests/ }).check();
    await expect(page.getByRole("checkbox", { name: /Queue new requests/ })).toBeChecked();

    const text = `Held request ${Date.now()}`;
    await submitRequest(page, { text });
    await expect(page).toHaveURL(/held=1/);
    await page.goto("/requests");
    await expect(page.locator("article", { hasText: text })).toHaveCount(0);

    await page.goto("/admin");
    const item = page.locator("li", { hasText: text });
    await item.getByRole("button", { name: "Approve" }).click();
    await expect(page.locator("li", { hasText: text })).toHaveCount(0);
    await page.getByRole("checkbox", { name: /Queue new requests/ }).uncheck();
    await expect(page.getByRole("checkbox", { name: /Queue new requests/ })).not.toBeChecked();

    await page.goto("/requests");
    await expect(page.locator("article", { hasText: text })).toBeVisible();
  });

  test("audit log records actions without request text", async ({ page }) => {
    await unlockAdmin(page);
    await page.getByRole("tab", { name: "Audit log" }).click();
    await expect(page.getByText("hold for review").first()).toBeVisible();
    await expect(page.getByText("roster autofill").first()).toBeVisible();
    await expect(page.getByText(/Held request/)).toHaveCount(0);
  });

  test("rotating the group code signs out other devices", async ({ page, browser }) => {
    const other = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.7.7.7" } });
    const otherPage = await other.newPage();
    await enterGroup(otherPage);

    await unlockAdmin(page);
    await page.getByRole("tab", { name: "Codes" }).click();
    page.once("dialog", (d) => d.accept());
    await page.getByLabel("New code", { exact: true }).fill("new-group-code");
    await page.getByLabel("Confirm new code").fill("new-group-code");
    await page.getByRole("button", { name: "Change group code" }).click();
    await expect(page.getByRole("status")).toContainText("Code changed");

    // this device stays in, the other is sent back to the gate
    await page.goto("/requests");
    await expect(page.getByRole("heading", { name: "Prayer Requests" })).toBeVisible();
    await otherPage.goto("/requests");
    await expect(otherPage.getByLabel("Group code")).toBeVisible();

    // old code no longer works, new one does
    await otherPage.getByLabel("Group code").fill(GROUP_CODE);
    await otherPage.getByRole("button", { name: "Enter" }).click();
    await expect(otherPage.getByText("isn't right")).toBeVisible();
    await otherPage.getByLabel("Group code").fill("new-group-code");
    await otherPage.getByRole("button", { name: "Enter" }).click();
    await expect(otherPage.getByText("Welcome to our Prayer Group")).toBeVisible();

    // restore for the tests that follow
    await page.goto("/admin?tab=codes");
    page.once("dialog", (d) => d.accept());
    await page.getByLabel("New code", { exact: true }).fill(GROUP_CODE);
    await page.getByLabel("Confirm new code").fill(GROUP_CODE);
    await page.getByRole("button", { name: "Change group code" }).click();
    await expect(page.getByRole("status")).toContainText("Code changed");
    await other.close();
    void ADMIN_CODE;
  });
});
