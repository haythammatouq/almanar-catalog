import { expect, test, type Page } from "@playwright/test";

/* Development-only Design Studio (V9 navy tokens): presets, per-mode tokens, undo, persistence,
   import validation. Run with: npx playwright test -c playwright.dev.config.ts */

test.use({ viewport: { width: 1366, height: 800 } });

// Since V10 the V9 studio is opt-in: run these with NEXT_PUBLIC_AM_STUDIO=1 set on the dev server.
test.skip(process.env.NEXT_PUBLIC_AM_STUDIO !== "1", "Design Studio is opt-in (NEXT_PUBLIC_AM_STUDIO=1)");

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("am-splash", "1");
    if (!sessionStorage.getItem("keep-studio")) { localStorage.removeItem("am-studio"); localStorage.removeItem("am-theme"); }
  });
});

const bg = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--c-bg").trim().toUpperCase());

test("presets and single tokens apply live per mode, undo works, saved state survives reload", async ({ page, isMobile }) => {
  test.skip(isMobile, "the studio is a desktop tool");
  await page.goto("/ar");
  await page.getByRole("button", { name: "Design Studio" }).click();
  const panel = page.locator("#am-studio");
  await expect(panel).toBeVisible();
  expect(await bg(page)).toBe("#050B16");

  await panel.getByRole("button", { name: /Graphite navy/ }).click();
  await expect.poll(() => bg(page)).toBe("#07090F");

  const hex = panel.getByLabel("Background", { exact: true });
  await hex.fill("#123456");
  await expect.poll(() => bg(page)).toBe("#123456");
  await panel.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => bg(page)).toBe("#07090F");

  await panel.getByRole("button", { name: "Platinum light" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect.poll(() => bg(page)).toBe("#F5F6F8"); // the preset's own light palette, not an inversion

  await panel.getByRole("button", { name: "Save", exact: true }).click();
  await page.evaluate(() => sessionStorage.setItem("keep-studio", "1"));
  await page.reload();
  expect(await bg(page)).toBe("#F5F6F8"); // applied by the head boot scripts, before React
});

test("import rejects invalid JSON and the URL can pick a preset", async ({ page, isMobile }) => {
  test.skip(isMobile, "the studio is a desktop tool");
  await page.goto("/ar?theme=sapphire");
  await expect.poll(() => bg(page)).toBe("#040A18");
  await page.getByRole("button", { name: "Design Studio" }).click();
  const input = page.locator('#am-studio input[type="file"]');
  await input.setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from('{"v":2,"dark":{"bg":"red"}}') });
  await expect(page.locator("#am-studio")).toContainText(/not valid/i);
  expect(await bg(page)).toBe("#040A18");
});
