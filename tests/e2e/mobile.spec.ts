import { enterGroup, expect, test } from "./fixtures";

test("mobile layout: bottom tab bar with raised Submit, no sidebar", async ({ page }) => {
  await enterGroup(page);
  const nav = page.getByRole("navigation", { name: "Main" }).last();
  await expect(nav).toBeVisible();
  for (const label of ["Home", "Submit", "Requests", "Roster"]) await expect(nav.getByRole("link", { name: label })).toBeVisible();
  await nav.getByRole("link", { name: "Submit" }).click();
  await expect(page).toHaveURL(/\/submit$/);
  await expect(page.getByRole("textbox", { name: "Your prayer request" })).toBeVisible();
  // nothing scrolls sideways on a narrow phone
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/mobile-submit.png", fullPage: true });
  await page.goto("/");
  await page.screenshot({ path: "test-results/mobile-home.png", fullPage: true });
});
