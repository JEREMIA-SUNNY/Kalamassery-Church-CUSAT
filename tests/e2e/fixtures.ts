import { test as base, expect, type Page } from "@playwright/test";

export const GROUP_CODE = "faith-group";
export const ADMIN_CODE = "admin-secret";

let ipCounter = 10;

/** Every test gets its own client IP, so per-source rate limits don't bleed between tests. */
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    ipCounter++;
    await provide({ "x-forwarded-for": `10.0.${Math.floor(ipCounter / 250)}.${ipCounter % 250}` });
  },
});
export { expect };

export async function enterGroup(page: Page) {
  await page.goto("/");
  await page.getByLabel("Group code").fill(GROUP_CODE);
  await page.getByRole("button", { name: "Enter" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Welcome to our Prayer Group")).toBeVisible();
}

export async function unlockAdmin(page: Page) {
  await page.goto("/admin");
  await page.getByLabel("Admin code").fill(ADMIN_CODE);
  await page.getByRole("button", { name: "Unlock admin" }).click();
  await expect(page.getByRole("button", { name: "Lock admin" })).toBeVisible();
}

export interface SubmitOpts {
  text: string;
  name?: string;
  category?: string;
  urgent?: boolean;
  bold?: boolean;
  waitMs?: number;
}

export async function fillRequest(page: Page, o: SubmitOpts) {
  await page.goto("/submit");
  const editor = page.getByRole("textbox", { name: "Your prayer request" });
  await editor.click();
  if (o.bold) await page.getByRole("button", { name: "Bold", exact: true }).click();
  await editor.pressSequentially(o.text);
  if (o.name) {
    await page.getByRole("radio", { name: "Show my name" }).click();
    await page.getByLabel("Your name").fill(o.name);
  }
  if (o.category) {
    await page.getByRole("combobox", { name: /Category/ }).click();
    await page.getByRole("option", { name: o.category, exact: true }).click();
  }
  if (o.urgent) await page.getByRole("switch", { name: /Urgent/ }).click();
}

export async function submitRequest(page: Page, o: SubmitOpts & { expectSuccess?: boolean }) {
  await fillRequest(page, o);
  // Turnstile (test key) must have produced a token, and the 3-second minimum must pass
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/, { timeout: 20_000 });
  await page.waitForTimeout(o.waitMs ?? 3200);
  await page.getByRole("button", { name: "Submit Prayer Request" }).click();
  if (o.expectSuccess !== false) await expect(page).toHaveURL(/\/submit\/done/, { timeout: 15_000 });
}
