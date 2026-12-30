import { expect, test, type Page } from "@playwright/test";
import data from "../../src/data/collection/catalog.json" with { type: "json" };

/* The product collection (client bundle Catalog 34 V2), against the production build. */

const skipSplash = (page: Page) => page.addInitScript(() => { sessionStorage.setItem("am-splash", "1"); sessionStorage.setItem("am-paint", "1"); });
const cardIds = (page: Page) => page.locator(".cx-results .pk-card").evaluateAll((els) => els.map((e) => e.getAttribute("aria-labelledby")));
const stageFile = (page: Page) => page.locator(".pd__stage .pk-fig.is-on").evaluate((img: HTMLImageElement) => img.currentSrc.split("/").pop());

test("catalog: 35 unique products, grouped by the 7 brands, the 8 categories in order", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/ar/products");
  await expect(page.locator(".cx-results .pk-card")).toHaveCount(35);
  const ids = await cardIds(page);
  expect(new Set(ids).size).toBe(35);
  expect(ids.map((id) => id!.slice(3)).sort()).toEqual(data.products.map((p) => p.id).sort());
  await expect(page.locator(".cx-brand h2")).toHaveCount(7);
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
  await page.locator(".cx-chip--brand", { hasText: /^RT/ }).first().click(); // the filter chip (the brand plate opens its popup)
  await expect(page).toHaveURL(/brand=rt/);
  await expect(page.locator(".cx-brand h2")).toHaveText(["RT"]);
});

test("catalog: bilingual search", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/en/products");
  const box = page.getByRole("searchbox");
  await box.fill("polycoat");
  await expect(page.locator(".cx-results .pk-card")).toHaveCount(2); // Polycoat and the white water-based Polycoat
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
    await expect(page.locator(".pd__badge-v")).toHaveText(`Metal tin, ${label}`);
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

test("every product page renders; no internal estimates or notes are published", async ({ page }) => {
  test.slow(); // 70 pages
  for (const lang of ["ar", "en"]) for (const p of data.products) {
    const res = await page.request.get(`/${lang}/products/${p.slug}`);
    expect(res.status(), `${lang}/${p.slug}`).toBe(200);
    const html = await res.text();
    expect(html).not.toMatch(/internalMarketEstimate|reviewNote|16\.2–20|3\.6–4 L/);
  }
});

test("a product in several colours names each pack by its colour, and opens that colour", async ({ page }) => {
  await page.goto("/en/products/km-antika-italian");
  await expect(page.locator(".pd__opt-label")).toHaveText(["1 kg · GreenClear plastic tub", "1 kg · RedClear plastic tub", "1 kg · BlueClear plastic tub"]);
  await page.goto("/ar/products/km-antika-italian?v=am-40");
  await expect.poll(() => stageFile(page)).toBe("40-KM-Antika-Blue.webp");
  await expect(page.locator(".pd__badge-v")).toContainText("أزرق");
  await page.goto("/en/products?cat=adhesives");
  await expect(page.locator(".cx-results .pk-card")).toHaveCount(1);
  await expect(page.locator(".cx-results")).toContainText("Luxses Wood Glue");
});

test("sizes: kg labels, no size-source wording on the site, colours", async ({ page }) => {
  await page.goto("/en/products/luxses-hardware-hot-black");
  await expect(page.locator(".pd__opt-label")).toHaveText(["15 kgWhite metal drum", "20 kgYellow metal drum"]);
  await expect(page.locator(".pd__opt-k")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/confirmed by the company|Printed on the pack/);
  await expect(async () => { // retried: a click before hydration on a cold server does nothing
    await page.getByRole("radio", { name: /^20 kg/ }).click();
    expect(await stageFile(page)).toBe("23-Luxses-Hardware-Yellow.webp");
  }).toPass();
  expect(decodeURIComponent((await page.locator(".pd__cta").getAttribute("href"))!)).toContain("Luxses Hot Black Bitumen Waterproofing (Luxses) — pack: Yellow metal drum, 20 kg. Pack ref: am-23");

  await page.goto("/ar/products/luxses-vinyl-matt-washable");
  await expect(page.locator(".pd__colors")).toContainText("أسود");
  await expect(page.locator(".pd__colors")).toContainText("أصفر");
  await expect(page.locator(".pd__steps li").first()).toBeVisible(); // general type guidance, client request 2026-12-17

  await page.goto("/en/products/luxses-super-paint-gloss?v=am-10");
  await expect(page.locator(".pd__badge-v")).toHaveText("Metal tin, 3.6 L");
  // every size of a product carries the product's one name, so no separate pack-name badge
  await expect(page.locator("h1")).toHaveText("Luxses Gloss Oil Paint");
  await expect(page.locator(".pd__badge-n")).toHaveCount(0);
  await expect(page.locator(".pd__colors")).toContainText("several colours");

  expect((await page.request.get("/en/products/luxses-hardware")).status()).toBe(404); // split into two bitumen products
});

test("one name per product on every size; client sizes, every pack sized; the printed label wins", async ({ page }) => {
  for (const p of data.products) {
    const names = new Set(p.variants.map((v) => ("name" in v && v.name ? (v.name as { en: string }).en : p.name.en)));
    expect(names.size, p.slug).toBe(1);
  }
  type V = { id: string; quantity: number | null; unit: string | null; quantityStatus: string };
  const size = (id: string) => data.products.flatMap((p) => p.variants as V[]).find((v) => v.id === id)!;
  expect([size("am-13").quantity, size("am-13").unit]).toEqual([5, "kg"]);
  expect([size("am-14").quantity, size("am-14").unit]).toEqual([0.5, "L"]);
  expect([size("am-22").quantity, size("am-22").unit]).toEqual([25, "kg"]);
  expect([size("am-12").quantity, size("am-12").unit]).toEqual([5, "kg"]);
  // every pack has a size (the last five came on 2026-12-29)
  expect(data.products.flatMap((p) => p.variants as V[]).filter((v) => !v.quantity).map((v) => v.id)).toEqual([]);
  expect(["am-35", "am-36", "am-48", "am-49", "am-50"].map((id) => `${size(id).quantity} ${size(id).unit}`)).toEqual(["25 kg", "18 kg", "1 kg", "1 kg", "1 kg"]);
  expect([size("am-15").quantity, size("am-15").unit]).toEqual([7, "kg"]);
  // the three KM drums also come in a 5 kg pail (2026-12-30), smallest first
  for (const [id, packs] of [["km-emulsion-700", "5 25"], ["km-vinyl-silk-700", "5 18"], ["km-eggshell-700", "5 20"]])
    expect(data.products.find((p) => p.id === id)!.variants.map((v) => v.quantity).join(" ")).toBe(packs);
  // Polycoat is one product in 7, 10 and 25 kg
  const poly = data.products.find((p) => p.slug === "luxses-polycoat")!;
  expect(poly.variants.map((v) => `${v.quantity} ${v.unit}`)).toEqual(["7 kg", "10 kg", "25 kg"]);
  expect(data.products.some((p) => p.slug === "luxses-polycoat-cold-petroleum")).toBe(false);
  // Luxses Polo + Tshento: the client confirmed 5 kg over the printed 4 Kg
  expect([size("am-47").quantity, size("am-47").unit]).toEqual([5, "kg"]);
  expect(JSON.stringify(data)).not.toMatch(/لوكسي?س/); // the client's spelling is لوكسيز
  // Super Bond 2000: the label's 4.5 L, not the message's 3.6 L
  expect([size("am-09").quantity, size("am-09").unit, size("am-09").quantityStatus]).toEqual([4.5, "L", "confirmed_original_label"]);
  await page.goto("/ar/products/luxses-polycoat?v=am-15");
  await expect(page.locator(".pd__badge-v")).toHaveText("عبوة بلاستيكية ٧ كغم");
});

test("linseed oil keeps its fire-safety note", async ({ page }) => {
  await page.goto("/ar/products/luxses-linseed-oil");
  await expect(page.locator(".pd__safety")).toContainText("تشتعل ذاتيًا");
});

test("cards: the add button never lies on a size chip", async ({ page }) => {
  await page.goto("/ar/products");
  await expect(page.locator(".pk-card__add").first()).toBeVisible();
  const hits = await page.locator(".pk-card").evaluateAll((cards) => cards.flatMap((c) => {
    const a = c.querySelector(".pk-card__add")!.getBoundingClientRect();
    return [...c.querySelectorAll(".pk-card__sizes > *")].filter((x) => { const b = x.getBoundingClientRect(); return b.left < a.right - 1 && b.right > a.left + 1 && b.top < a.bottom - 1 && b.bottom > a.top + 1; }).map((x) => `${c.querySelector("h3, h2")?.textContent} / ${x.textContent}`);
  }));
  expect(hits).toEqual([]);
});
