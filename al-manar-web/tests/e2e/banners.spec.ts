import { expect, test, type Page } from "@playwright/test";

/* The first page's banners: each one is its own subject with its own thing to try. */
const open = async (page: Page, path = "/ar") => {
  await page.addInitScript(() => sessionStorage.setItem("am-splash", "1"));
  await page.goto(path);
};
const tab = (page: Page, i: number) => page.locator(".hb__tab").nth(i);
const on = (page: Page, id: string) => expect(page.locator(`.hb__slide--${id}`)).toHaveAttribute("data-on", "true");
const settled = (page: Page) => expect(page.locator(".hb")).toHaveAttribute("data-phase", "idle");

test("five banners: one at a time, by name, by arrow and by itself", async ({ page, isMobile }) => {
  await open(page);
  await expect(page.locator(".hb__slide")).toHaveCount(5);
  await on(page, "living");
  await expect(page.locator(".hb__slide[data-on]")).toHaveCount(1);
  await tab(page, 3).click();
  await on(page, "roof");
  await settled(page);
  await expect(page.locator(".hb__slide--living")).toHaveAttribute("inert", "");
  if (isMobile) return;
  await page.getByRole("button", { name: "التالي" }).click();
  await on(page, "luxses");
  await settled(page);
  // its own clock: the next one comes without a touch once the pointer has left, and the pause button stops it
  await page.mouse.move(5, 5);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.locator(".hb__tab em").evaluate((el) => el.getAnimations()[0].finish());
  await on(page, "living");
  await settled(page);
  await page.getByRole("button", { name: "أوقف التنقل التلقائي" }).click();
  await expect(page.locator(".hb")).toHaveAttribute("data-hold", "true");
});

test("the room is repainted, the villa goes to night, the wall is compared", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "كحلي", exact: true }).click();
  await expect(page.locator(".hb__slide--living img")).toHaveAttribute("src", /living_navy/);
  await settled(page);
  await tab(page, 1).click();
  await on(page, "villa");
  await settled(page);
  await page.getByRole("button", { name: "ليل", exact: true }).click();
  await expect(page.locator(".hb__fade")).toHaveCSS("opacity", "1");
  await tab(page, 2).click();
  await on(page, "putty");
  await settled(page);
  const range = page.locator(".hb").getByRole("slider");
  const cut = () => page.locator(".hb__after").evaluate((el) => getComputedStyle(el).clipPath);
  const before = await cut();
  await range.focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowLeft");
  expect(await cut()).not.toBe(before);
});

test("a pail opens its product, a category opens the catalog filtered", async ({ page }) => {
  await open(page);
  await tab(page, 4).click();
  await on(page, "luxses");
  await settled(page);
  await expect(page.locator(".hb__spot")).toHaveCount(5);
  await page.locator(".hb__spot").nth(2).click();
  await expect(page.getByRole("dialog").locator(".pd__title")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.locator(".first__cat", { hasText: "العزل" }).click();
  await expect(page).toHaveURL(/cat=waterproofing/);
  await expect(page.locator(".cx-home-browse .cx-summary")).toBeInViewport({ timeout: 12000 });
});

test("the classic catalog comes right after the 3D aisle, the 3D house after it", async ({ page }) => {
  await open(page);
  const order = await page.locator("#warehouse, #browse, #guide").evaluateAll((els) => els.map((e) => e.id));
  expect(order).toEqual(["warehouse", "browse", "guide"]);
});

test("the first page holds up on every screen, in both directions", async ({ page, isMobile }) => {
  test.skip(isMobile, "sizes are set here");
  for (const [w, h] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1024, 768], [1920, 1080], [2560, 1300]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const lang of ["ar", "en"]) {
      await open(page, `/${lang}`);
      const r = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const t = box(".hb__slide[data-on] .hb__title"), links = box(".hb__slide[data-on] .hb__links"), nav = box(".hb__nav"), head = box(".site-header");
        return { over: document.documentElement.scrollWidth - innerWidth, top: t.top - head.bottom, gap: nav.top - links.bottom, left: t.left, right: innerWidth - t.right };
      });
      expect(r.over, `${lang} ${w}`).toBeLessThanOrEqual(0);
      expect(r.top, `${lang} ${w} title under the header`).toBeGreaterThanOrEqual(0);
      expect(r.gap, `${lang} ${w} names cover the buttons`).toBeGreaterThanOrEqual(0);
      expect(Math.min(r.left, r.right), `${lang} ${w}`).toBeGreaterThanOrEqual(0);
    }
  }
});
