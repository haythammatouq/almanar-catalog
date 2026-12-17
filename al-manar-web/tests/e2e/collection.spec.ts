import { expect, test, type Page } from "@playwright/test";
import data from "../../src/data/collection/catalog.json" with { type: "json" };

/* The product collection (client bundle Catalog 34 V2), against the production build. */

const skipSplash = (page: Page) => page.addInitScript(() => sessionStorage.setItem("am-splash", "1"));
const cardIds = (page: Page) => page.locator(".cx-results .pk-card").evaluateAll((els) => els.map((e) => e.getAttribute("aria-labelledby")));
const stageFile = (page: Page) => page.locator(".pd__stage .pk-fig.is-on").evaluate((img: HTMLImageElement) => img.currentSrc.split("/").pop());

test("catalog: 24 unique products, grouped by the 6 brands, the 7 categories in order", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/ar/products");
  await expect(page.locator(".cx-results .pk-card")).toHaveCount(24);
  const ids = await cardIds(page);
  expect(new Set(ids).size).toBe(24);
  expect(ids.map((id) => id!.slice(3)).sort()).toEqual(data.products.map((p) => p.id).sort());
  await expect(page.locator(".cx-brand h2")).toHaveCount(6);
  const tabs = await page.locator(".cx-tab").allTextContents();
  expect(tabs.slice(1)).toEqual(data.categories.map((c) => c.name.ar));
});

test("catalog: interior + exterior together shows no duplicate card; filters live in the URL", async ({ page, isMobile }) => {
  test.skip(isMobile, "category tabs are in the filter sheet on phones");
  await skipSplash(page);
  await page.goto("/ar/products?cat=interior-paints,exterior-paints");
  const expected = data.products.filter((p) => p.categoryIds.some((c) => c === "interior-paints" || c === "exterior-paints"));
  await expect(page.locator(".cx-results .pk-card")).toHaveCount(expected.length); // filters apply once hydrated
  const ids = await cardIds(page);
  expect(new Set(ids).size).toBe(ids.length);
  await page.getByRole("button", { name: /^RT/ }).first().click();
  await expect(page).toHaveURL(/brand=rt/);
  await expect(page.locator(".cx-brand h2")).toHaveText(["RT"]);
});

test("catalog: bilingual search", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/en/products");
  const box = page.getByRole("searchbox");
  await box.fill("polycoat");
  await expect(page.locator(".cx-results .pk-card")).toHaveCount(1);
  await box.fill("زفتة");
  await expect(page.locator(".cx-results .pk-card")).toHaveCount(4);
  await box.fill("kerb");
  await expect(page.locator(".cx-results .pk-card")).toHaveCount(1);
  await box.fill("0.9");
  await expect(page.locator(".cx-results .pk-card")).toHaveCount(1);
});

test("RT Metal Primer: each confirmed size shows its exact pack and goes into the inquiry", async ({ page }) => {
  await page.goto("/en/products/rt-metal-primer");
  const cases = [["0.5 L", "03-RT-Metal-Primer-0.5L", "am-03"], ["0.9 L", "02-RT-Metal-Primer-0.9L", "am-02"], ["3.6 L", "05-RT-Metal-Primer-3.6L", "am-05"]];
  for (const [label, file, id] of cases) {
    await page.getByRole("radio", { name: new RegExp(`^${label.replace(".", "\\.")}`) }).click();
    await expect.poll(() => stageFile(page)).toMatch(new RegExp(`^${file}\\.webp$`));
    await expect(page.locator(".pd__badge-v")).toHaveText(label);
    expect(decodeURIComponent((await page.locator(".pd__cta").getAttribute("href"))!)).toContain(`${label}. Pack ref: ${id}`);
  }
  await expect(page).toHaveURL(/\?v=am-05$/);
});

test("every pack of every product swaps in its own image file", async ({ page }) => {
  for (const p of data.products.filter((x) => x.variants.length > 1)) {
    await page.goto(`/ar/products/${p.slug}`);
    for (const v of p.variants) {
      await page.locator(".pd__opt").filter({ has: page.locator(`img[src$="/${v.filename.replace(".png", ".webp")}"]`) }).click();
      await expect.poll(() => stageFile(page)).toBe(v.filename.replace(".png", ".webp"));
    }
  }
});

test("lineup is a keyboard radio group; an unknown ?v falls back to the default pack", async ({ page }) => {
  const p = data.products.find((x) => x.id === "luxses-polycoat")!;
  const def = p.variants.find((v) => v.id === p.defaultVariantId)!;
  await page.goto("/en/products/luxses-polycoat?v=does-not-exist");
  await expect.poll(() => stageFile(page)).toBe(def.filename.replace(".png", ".webp"));
  await page.locator('.pd__opt[aria-checked="true"]').focus();
  await page.keyboard.press("End");
  await expect(page.locator('.pd__opt[aria-checked="true"]')).toBeFocused();
  await expect(page).toHaveURL(/\?v=am-/);
});

test("all 48 product pages render; no internal estimates or notes are published", async ({ page }) => {
  for (const lang of ["ar", "en"]) for (const p of data.products) {
    const res = await page.request.get(`/${lang}/products/${p.slug}`);
    expect(res.status(), `${lang}/${p.slug}`).toBe(200);
    const html = await res.text();
    expect(html).not.toMatch(/internalMarketEstimate|reviewNote|16\.2–20|3\.6–4 L/);
  }
});

test("sizes confirmed by the company: kg labels, their own status, pack names and colours", async ({ page }) => {
  await page.goto("/en/products/luxses-hardware-hot-black");
  await expect(page.locator(".pd__opt-label")).toHaveText(["15 kg", "20 kg"]);
  await expect(page.locator(".pd__opt-k").first()).toHaveText("Size confirmed by the company");
  await expect(async () => { // retried: a click before hydration on a cold server does nothing
    await page.getByRole("radio", { name: /^20 kg/ }).click();
    expect(await stageFile(page)).toBe("23-Luxses-Hardware-Yellow.webp");
  }).toPass();
  expect(decodeURIComponent((await page.locator(".pd__cta").getAttribute("href"))!)).toContain("Luxses Hot Black Bitumen Waterproofing (Luxses) — pack: 20 kg. Pack ref: am-23");

  await page.goto("/ar/products/luxses-vinyl-matt-washable");
  await expect(page.locator(".pd__colors")).toContainText("أسود");
  await expect(page.locator(".pd__colors")).toContainText("أصفر");
  await expect(page.locator(".pd__steps")).toHaveCount(0); // no invented usage steps

  await page.goto("/en/products/luxses-super-paint-gloss?v=am-10");
  await expect(page.locator(".pd__badge-v")).toHaveText("3.6 L");
  await expect(page.locator(".pd__badge-n")).toHaveText("Luxses Gloss Oil Paint");
  await expect(page.locator(".pd__colors")).toContainText("several colours");

  expect((await page.request.get("/en/products/luxses-hardware")).status()).toBe(404); // split into two bitumen products
});

test("linseed oil keeps its fire-safety note", async ({ page }) => {
  await page.goto("/ar/products/luxses-linseed-oil");
  await expect(page.locator(".pd__safety")).toContainText("تشتعل ذاتيًا");
});
