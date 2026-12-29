import { expect, test, type Page } from "@playwright/test";

/* On phones, words never share a place with drawings, buttons or scenes (client, 2026-12-29). */

const quiet = (page: Page) => page.addInitScript(() => { sessionStorage.setItem("am-splash", "1"); sessionStorage.setItem("am-paint", "1"); });

/** Pairs of visible boxes, one from each selector inside each `scope`, that lie on each other. */
const clashes = (page: Page, scope: string, a: string, b: string) => page.evaluate(([scope, a, b]) => {
  const boxes = (root: Element, sel: string) => [...root.querySelectorAll<HTMLElement>(sel)]
    .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => e.getBoundingClientRect());
  const out: string[] = [];
  const roots = [...document.querySelectorAll(scope)];
  roots.forEach((root, i) => {
    for (const p of boxes(root, a)) for (const q of boxes(root, b))
      if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(`${scope} ${i}: ${a} / ${b}`);
  });
  return { roots: roots.length, out };
}, [scope, a, b] as const);

for (const [w, h] of [[320, 568], [360, 620], [390, 664], [430, 800]] as const) {
  for (const lang of ["ar", "en"]) {
    test(`phone ${w}x${h} ${lang}: nothing lies on the words`, async ({ page, isMobile }) => {
      test.skip(!isMobile, "phones only");
      await page.setViewportSize({ width: w, height: h });
      await quiet(page);
      await page.goto(`/${lang}`);
      for (const [scope, a, b] of [
        [".cx-tool", ".cx-tool__icon, .cx-tool__n", "strong, span:last-child:not(i)"],
        [".cx-results .pk-card", ".pk-card__add", ".pk-chip, .pk-card__sum"],
        [".v-value", ".v-value__en", ".v-value__title, .v-value__body"],
        [".deck__famsbar", ".deck__arrow", ".deck__fams"],
      ] as const) {
        const { roots, out } = await clashes(page, scope, a, b);
        expect(roots, scope).toBeGreaterThan(0);
        expect(out).toEqual([]);
      }
      // nothing floats over the page while the pail is empty; the header carries WhatsApp
      await page.locator("#story").scrollIntoViewIfNeeded();
      await expect(page.locator(".wa-float")).toBeHidden();
      await expect(page.locator(".pail__btn")).toBeHidden();
      await expect(page.locator(".site-header .hdr-wa")).toBeVisible();
      // the pouring scene scrolls with the page, so the text never passes under it
      await expect(page.locator(".v-craft__window")).not.toHaveCSS("position", "sticky");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    });
  }
}

test("phone: with a pack in the pail, the warehouse hint stays clear of it", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await page.setViewportSize({ width: 360, height: 620 });
  await quiet(page);
  await page.goto("/ar");
  await page.locator(".cx-results .pk-card__add").first().click();
  await expect(page.locator(".pail__btn")).toBeVisible();
  const { out } = await clashes(page, "body", ".pail__btn", ".wh__hint, .wh__controls");
  expect(out).toEqual([]);
  await page.locator(".wh").evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + 200, behavior: "instant" }));
  await page.waitForTimeout(300);
  expect((await clashes(page, "body", ".pail__btn", ".wh__hint, .wh__controls")).out).toEqual([]);
});

test("phone: the popup's close button has its own bar", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await quiet(page);
  await page.goto("/ar?p=luxses-polycoat");
  const panel = page.locator(".pm__panel");
  await expect(panel.locator(".pd__title")).toBeVisible();
  for (const y of [0, 400, 900]) {
    await panel.evaluate((el, top) => el.scrollTo({ top, behavior: "instant" }), y);
    const g = await panel.evaluate((el) => {
      const x = el.querySelector(".pm__close")!.getBoundingClientRect(), bar = getComputedStyle(el, "::before");
      return { top: x.top - el.getBoundingClientRect().top, bottom: x.bottom - el.getBoundingClientRect().top, bar: parseFloat(bar.height), pos: bar.position };
    });
    expect(g.pos).toBe("sticky");
    expect(g.top).toBeGreaterThanOrEqual(0);
    expect(g.bottom).toBeLessThanOrEqual(g.bar);
  }
});

test("phone, upright and on its side: the warehouse controls stay on the screen, clear of the name and the pail", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await quiet(page);
  await page.goto("/ar");
  await page.locator(".cx-results .pk-card__add").first().click();
  await expect(page.locator(".pail__btn")).toBeVisible();
  for (const [w, h] of [[320, 568], [390, 664], [740, 340], [932, 430]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.locator(".wh").evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + 300, behavior: "instant" }));
    await page.waitForTimeout(300);
    for (const sel of [".wh__controls", ".wh__scale", ".wh__scale-v", ".wh__now"]) {
      const b = (await page.locator(sel).boundingBox())!;
      expect(b.x, `${sel} at ${w}`).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, `${sel} at ${w}`).toBeLessThanOrEqual(w);
      expect(b.y + b.height, `${sel} at ${w}`).toBeLessThanOrEqual(h);
    }
    expect((await clashes(page, "body", ".pail__btn, .wh__now", ".wh__hint, .wh__controls")).out).toEqual([]);
  }
});
