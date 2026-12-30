import { expect, test, type Page } from "@playwright/test";
import data from "../../src/data/collection/catalog.json" with { type: "json" };

/* The catalog's tools and effects: brand walls, the inquiry pail, the size scale, the room guide,
   the warehouse and the magazine PDF, against the production build. */

const quiet = (page: Page) => page.addInitScript(() => { sessionStorage.setItem("am-splash", "1"); sessionStorage.setItem("am-paint", "1"); localStorage.removeItem("am-pail"); });
const packs = data.products.flatMap((p) => p.variants.map((v) => ({ p, v })));

test("brand wall: every brand has a page with its packs on the shelf, each linking to its product", async ({ page }) => {
  await quiet(page);
  for (const b of ["rt", "luxses"]) {
    const res = await page.goto(`/ar/products/brands/${b}`);
    expect(res?.status()).toBe(200);
    const name = data.products.find((p) => p.brand.toLowerCase() === b)!.brand;
    await expect(page.locator("h1")).toContainText(name);
    const mine = packs.filter(({ p }) => p.brand === name);
    await expect(page.locator(".bw-shelf__track > li")).toHaveCount(mine.length);
    await expect(page.locator(".bw-shelf__track a").first()).toHaveAttribute("href", /\/ar\/products\/[a-z0-9-]+/);
  }
  expect((await page.request.get("/ar/products/brands/nope")).status()).toBe(404);
});

test("inquiry pail: add from a card, change the count, and the WhatsApp text lists the pack", async ({ page }) => {
  await quiet(page);
  await page.goto("/ar/products");
  const add = page.locator(".cx-results .pk-card__add").first();
  await expect(async () => {
    await add.click();
    await expect(page.locator(".pail__count")).toHaveText("١", { timeout: 1500 });
  }).toPass();
  await page.locator(".pail__btn").click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.locator(".pail-item")).toHaveCount(1);
  await sheet.getByRole("button", { name: "زيادة" }).click();
  const href = decodeURIComponent((await sheet.locator(".pail-sheet__send").getAttribute("href"))!);
  expect(href).toMatch(/^https:\/\/wa\.me\/962799920995\?text=/);
  expect(href).toContain("العدد: 2");
  expect(href).toMatch(/رمز: am-\d+/);
  await sheet.getByRole("button", { name: "إفراغ السطل" }).click();
  await expect(sheet.locator(".pail-sheet__empty")).toBeVisible();
});

test("size scale: the heaviest stop drops exactly the packs of that size", async ({ page }) => {
  await quiet(page);
  await page.goto("/en/products");
  const range = page.locator(".sz__range input");
  await range.scrollIntoViewIfNeeded();
  await range.focus();
  await page.keyboard.press("End");
  await expect(page.locator(".sz__readout")).toHaveText("25 kg");
  const n = packs.filter(({ v }) => v.quantity === 25 && v.unit === "kg").length;
  await expect(page.locator(".sz__pack")).toHaveCount(n);
  await expect(page.locator(".sz__pack a").first()).toHaveAttribute("href", /\/en\/products\//);
});

test("paint lab: the 3D house takes the roof to waterproofing, shows the product's steps, and filters the catalog", async ({ page }) => {
  await quiet(page);
  await page.goto("/en/products");
  const lab = page.locator(".hl");
  await page.locator("#guide").scrollIntoViewIfNeeded();
  await expect(lab).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await lab.getByRole("button", { name: "The roof" }).click();
  await expect(page.locator(".rg__cat")).toHaveText("Waterproofing & Moisture Protection");
  const list = data.products.filter((p) => p.categoryIds.includes("waterproofing"));
  await expect(page.locator(".hl__products > li")).toHaveCount(list.length);
  // the first product offered is a waterproofing coat, and its own steps are listed
  const first = page.locator(".hl__product[aria-checked=true]");
  await expect(first).toContainText(/Polycoat/i);
  const chosen = list.find((p) => /polycoat/i.test(p.slug))!;
  await expect(page.locator(".hl__steps > li")).toHaveCount(chosen.howToUse.en.length);
  await expect(page.locator(".hl__caption")).toBeVisible({ timeout: 6000 });
  // outside walls take a colour, chosen from the swatches
  await lab.getByRole("button", { name: "The outside walls" }).click();
  const sw = page.locator(".hl__swatches button").nth(3);
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await lab.getByRole("button", { name: "The roof" }).click();
  await page.locator(".rg__more").click();
  await expect(page).toHaveURL(/cat=waterproofing/);
  await expect(page.locator(".cx-results .pk-card")).toHaveCount(list.length);
});

test("walk-in house: enter, paint a wall, see it in the list for WhatsApp, undo it, and leave with Back", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await quiet(page);
  await page.goto("/en/products");
  await page.locator("#guide").scrollIntoViewIfNeeded();
  await expect(page.locator(".hl")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await page.getByRole("button", { name: "Enter the house" }).click();
  const house = page.locator("dialog.wk");
  await expect(house).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  // the living room, a silk colour, the whole wall
  await house.getByRole("button", { name: "Living room" }).click();
  await house.getByRole("radiogroup", { name: "Colour" }).getByRole("radio").nth(6).click();
  await page.waitForTimeout(1500);
  // the product row has arrows, and they reach the last product
  const next = house.getByRole("button", { name: "Next: Product" }), last = house.getByRole("radiogroup", { name: "Product" }).getByRole("radio").last();
  await expect(house.getByRole("button", { name: "Previous: Product" })).toBeDisabled();
  for (let i = 0; i < 12 && (await next.isEnabled()); i++) { await next.click(); await page.waitForTimeout(600); }
  await expect(next).toBeDisabled();
  await expect(last).toBeInViewport({ ratio: 0.9 });
  // with smart painting on, a stroke stays on the wall it began on, even when the pointer sweeps all over the ceiling
  const smart = house.getByRole("button", { name: "Smart painting" });
  await expect(smart).toHaveAttribute("aria-pressed", "false");
  await smart.click();
  await expect(smart).toHaveAttribute("aria-pressed", "true");
  const { width: vw, height: vh } = page.viewportSize()!;
  await page.mouse.move(vw * 0.4, vh * 0.42);
  await page.mouse.down();
  for (let i = 0; i < 8; i++) await page.mouse.move(vw * (i % 2 ? 0.25 : 0.7), vh * (0.03 + 0.02 * (i % 3)), { steps: 6 });
  await page.mouse.up();
  await house.getByRole("button", { name: "Paint the whole wall" }).click();
  const mine = house.getByRole("button", { name: /My house/ });
  await expect(mine).toContainText("1", { timeout: 15_000 });
  await mine.click();
  const sheet = page.locator(".wk__sheet");
  await expect(sheet.locator("li")).toHaveCount(1);
  await expect(sheet.locator("li")).toContainText("Living room");
  const link = await sheet.getByRole("link", { name: /WhatsApp/ }).getAttribute("href");
  expect(link).toMatch(/^https:\/\/wa\.me\/962799920995\?text=/);
  expect(decodeURIComponent(link!)).toContain("Living room · Walls");
  await sheet.getByRole("button", { name: "Close" }).click();
  // two undos: the fill, then the stroke
  await house.getByRole("button", { name: "Undo" }).click();
  await house.getByRole("button", { name: "Undo" }).click();
  await expect(mine).not.toContainText("1");
  // Back leaves the house, and the page still shows the villa (entering centres it on the screen)
  await page.goBack();
  await expect(house).toHaveCount(0);
  await expect(page).toHaveURL(/\/en\/products/);
  await expect(page.locator(".hl__stage")).toBeInViewport({ ratio: 0.9 });
  expect(errors).toEqual([]);
});

test("room guide without WebGL: the drawn house, the roof leads to waterproofing", async ({ page }) => {
  await quiet(page);
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : (get as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof get;
  });
  await page.goto("/en/products");
  await page.locator("#guide").scrollIntoViewIfNeeded();
  await expect(page.locator(".hl")).toHaveCount(0, { timeout: 10_000 });
  // a click before the page has started is not heard: try until it is
  await expect(async () => {
    await page.getByRole("button", { name: "The roof" }).click();
    await expect(page.locator(".rg__cat")).toHaveText("Waterproofing & Moisture Protection", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  const n = data.products.filter((p) => p.categoryIds.includes("waterproofing")).length;
  await expect(page.locator(".rg__products > li")).toHaveCount(Math.min(6, n));
  await page.locator(".rg__more").click();
  await expect(page).toHaveURL(/cat=waterproofing/);
  await expect(page.locator(".cx-results .pk-card")).toHaveCount(n);
});

test("warehouse: with reduced motion there is no 3D, and the shelf list links every pack", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/ar/products/warehouse");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator(".wh")).toHaveCount(0);
  await expect(page.locator(".wh-list .bw-shelf__track > li")).toHaveCount(packs.length);
  await ctx.close();
});

test("magazine catalog: print pages, and the PDF downloads from the catalog", async ({ page }) => {
  await quiet(page);
  await page.goto("/en/products/print");
  await expect(page.locator(".mag-page")).toHaveCount(50);
  await expect(page.locator(".mag-back")).toContainText("+962 79 992 0995");
  await page.goto("/ar/products");
  const link = page.locator("a.cx-tool--book");
  await expect(link).toHaveAttribute("download", "");
  const href = (await link.getAttribute("href"))!;
  const pdf = await page.request.get(href);
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("one brand's own catalog holds that brand only; an unknown brand is a 404", async ({ page }) => {
  await quiet(page);
  await page.goto("/ar/products/print/km");
  await expect(page.locator(".mag-prod")).toHaveCount(5);
  await expect(page.locator(".mag-page")).toHaveCount(14);
  await expect(page.locator(".mag")).not.toContainText("لوكسيز");
  // the 5 kg pail is a plastic pack and clearly smaller than the 25 kg drum beside it
  const emulsion = page.locator(".mag-prod").first();
  await expect(emulsion.locator("tbody tr")).toContainText(["عبوة بلاستيكية", "درم"]);
  const heights = await emulsion.locator(".cx-ladder__fig").evaluateAll((els) => els.map((e) => (e as HTMLElement).offsetHeight).sort((x, y) => x - y));
  expect(heights).toHaveLength(2);
  expect(heights[0] / heights[1]).toBeLessThan(0.7);
  expect((await page.goto("/ar/products/print/nobody"))!.status()).toBe(404);
});

test("reduced motion: no paint curtain, titles are plain, the sitemap lists the brand walls", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/ar/products");
  await expect(page.locator("h1")).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.locator(".fx-paint")).toHaveCount(0);
  await expect(page.locator(".brush.is-armed")).toHaveCount(0);
  const sitemap = await (await page.request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/ar/products/brands/rt");
  expect(sitemap).not.toContain("/products/print");
  await ctx.close();
});
