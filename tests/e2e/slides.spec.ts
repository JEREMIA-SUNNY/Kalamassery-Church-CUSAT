import JSZip from "jszip";
import { readFile } from "node:fs/promises";
import type { Locator, Page } from "@playwright/test";
import { enterGroup, expect, submitRequest, test } from "./fixtures";

async function dragTo(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + 30, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + 50, a.y + a.height / 2 + 10, { steps: 5 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 20 });
  await page.mouse.up();
}

test.describe("create slides", () => {
  test("pick a range, drag a request out, download the arranged deck", async ({ page }) => {
    test.setTimeout(120_000);
    await enterGroup(page);
    const keep = `Keep me on a slide ${Date.now()}`;
    const drop = `Leave me out ${Date.now()}`;
    await submitRequest(page, { text: keep, category: "Health" });
    await submitRequest(page, { text: drop, category: "Health" });

    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/slides");
    const dialog = page.getByRole("dialog", { name: "Create prayer slides" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Today" }).click();
    await dialog.getByRole("button", { name: "Create slides" }).click();
    await expect(dialog).toBeHidden();

    const library = page.getByRole("complementary", { name: "Prayer requests" });
    const canvas = page.getByRole("region", { name: "Selected slide" });
    const libItem = library.locator("div.relative").filter({ hasText: drop });
    const row = canvas.getByLabel(new RegExp(`Anonymous: ${drop}`));

    // jump to the slide holding the request, then drag its row onto the list to take it off
    await libItem.getByRole("button", { name: /^Slide \d+$/ }).click();
    await expect(row).toBeVisible();
    await dragTo(page, row, library);
    await expect(libItem.getByText("Not on slides")).toBeVisible();
    await expect(row).toBeHidden();

    // drag it from the list back onto the slide, then take it off with the × button
    await dragTo(page, libItem, canvas.locator(".aspect-video"));
    await expect(row).toBeVisible();
    await row.hover();
    await row.getByRole("button", { name: "Take off this slide" }).click();
    await expect(row).toBeHidden();

    // arrangement survives a reload (saved on this device)
    await page.reload();
    await page.getByRole("button", { name: /Continue your last arrangement/ }).click();
    await expect(page.getByRole("complementary", { name: "Prayer requests" }).getByRole("button", { name: /Not on slides/ })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Prayer requests" }).getByText(drop)).toBeVisible();
    expect(errors.filter((e) => /Maximum update depth/.test(e))).toEqual([]);

    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PowerPoint" }).click();
    const file = await dl;
    expect(file.suggestedFilename()).toMatch(/\.pptx$/);
    const zip = await JSZip.loadAsync(await readFile((await file.path())!));
    const xml = (await Promise.all(Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).map((n) => zip.file(n)!.async("string")))).join("");
    expect(xml).toContain(keep);
    expect(xml).not.toContain(drop);
  });

  test("type your own prayer points, edit one, and download them", async ({ page }) => {
    test.setTimeout(120_000);
    await enterGroup(page);
    await submitRequest(page, { text: `Request beside my points ${Date.now()}`, category: "Health" });
    await page.goto("/slides");
    const range = page.getByRole("dialog", { name: "Create prayer slides" });
    await range.getByRole("button", { name: "Today" }).click();
    await range.getByRole("button", { name: "Create slides" }).click();
    await expect(range).toBeHidden();

    const stamp = Date.now();
    await page.getByRole("button", { name: "Add prayer points" }).click();
    const dialog = page.getByRole("dialog", { name: "Add your own prayer points" });
    await dialog.getByLabel("Prayer points").fill(`• Youth camp ${stamp}\n2. Rain in Kerala ${stamp}`);
    await dialog.getByLabel(/Name to show/).fill("Church");
    await dialog.getByLabel("Heading for the new slides").fill("Church points");
    await dialog.getByRole("button", { name: "Add 2 points" }).click();
    await expect(dialog).toBeHidden();

    // they land on a new slide, which is now shown, as rows like any request
    const canvas = page.getByRole("region", { name: "Selected slide" });
    await expect(canvas.getByLabel("Section title")).toHaveValue("Church points");
    await expect(canvas.getByLabel(new RegExp(`Church: Youth camp ${stamp}`))).toBeVisible();

    // edit one from the list on the left
    const library = page.getByRole("complementary", { name: "Prayer requests" });
    await library.locator("div.relative").filter({ hasText: `Rain in Kerala ${stamp}` }).getByRole("button", { name: "Edit this prayer point" }).click();
    const edit = page.getByRole("dialog", { name: "Edit prayer point" });
    await edit.getByLabel("Prayer point").fill(`Rain for the farmers ${stamp}`);
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(canvas.getByLabel(new RegExp(`Rain for the farmers ${stamp}`))).toBeVisible();

    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PowerPoint" }).click();
    const zip = await JSZip.loadAsync(await readFile((await (await dl).path())!));
    const xml = (await Promise.all(Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).map((n) => zip.file(n)!.async("string")))).join("");
    expect(xml).toContain(`Youth camp ${stamp}`);
    expect(xml).toContain(`Rain for the farmers ${stamp}`);
    expect(xml).not.toContain(`Rain in Kerala ${stamp}`);
    expect(xml).toContain("Church points");
  });

  test("the deck endpoint rejects cross-site and malformed requests", async ({ page }) => {
    await enterGroup(page);
    const bad = await page.request.post("/api/export/slides", { data: { from: "2026-01-01", to: "2026-01-02", deck: { sections: "nope" } } });
    expect(bad.status()).toBe(400);
    const xsite = await page.request.post("/api/export/slides", { data: {}, headers: { "sec-fetch-site": "cross-site" } });
    expect(xsite.status()).toBe(403);
  });
});
