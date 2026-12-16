import { expect, test, type Page } from "@playwright/test";

/* Catalog interactions, against `next dev`, where the badged development samples exist.
   Run with: npx playwright test -c playwright.dev.config.ts */

const go = async (page: Page) => {
  await page.addInitScript(() => sessionStorage.setItem("am-splash", "1"));
  await page.goto("/ar#products");
  await expect(page.locator(".grid .card").first()).toBeVisible();
  // Wait for hydration (the theme switch reads the store on the client) so typing reaches React.
  await expect(page.locator(".catalog[data-ready]")).toBeAttached();
};
const count = (page: Page) => page.locator(".grid .card").count();

test("samples are clearly badged", async ({ page }) => {
  await go(page);
  await expect(page.getByRole("note").filter({ hasText: "عينة للتطوير فقط" })).toBeVisible();
  expect(await page.locator(".grid .badge").count()).toBe(await count(page));
});

test("bilingual, normalised search with a live count and keyboard clear", async ({ page }) => {
  await go(page);
  const box = page.getByLabel("ابحث في المنتجات");
  await box.fill("تطوير 05");
  await expect(page.locator(".grid .card")).toHaveCount(1);
  await expect(page.locator(".tools__count")).toHaveText("منتج واحد");
  await box.fill("dev sample 07");
  await expect(page.locator(".grid .card")).toHaveCount(1);
  await box.fill("عينه تطوير"); // ta marbuta written as ha
  await expect(page.locator(".grid .card")).toHaveCount(10);
  await box.fill("المعاجين"); // category name
  await expect(page.locator(".grid .card")).toHaveCount(2);
  await box.press("Escape");
  await expect(box).toHaveValue("");
});

test("category and size filters, active chips, empty state and clear all", async ({ page, isMobile }) => {
  await go(page);
  await page.getByRole("group", { name: "الفئات" }).first().getByRole("button", { name: /الدهانات الخارجية/ }).click();
  await expect(page.locator(".grid .card")).toHaveCount(2);
  if (isMobile) await page.getByRole("button", { name: /^التصفية/ }).click(); // sizes live in the drawer
  await page.getByRole("group", { name: "الحجم" }).getByRole("button", { name: "١٨ لتر" }).click();
  if (isMobile) {
    await page.getByRole("button", { name: /اعرض النتائج/ }).click();
    await expect(page.getByRole("dialog", { name: "التصفية" })).toBeHidden();
  }
  await expect(page.locator(".grid .card")).toHaveCount(2);
  await expect(page.locator(".status__chips li")).toHaveCount(2);
  await page.getByLabel("ابحث في المنتجات").fill("zzzz");
  await expect(page.getByText("لا توجد منتجات مطابقة لبحثك.")).toBeVisible();
  await page.locator(".shop__empty").getByRole("button", { name: "إزالة كل عوامل التصفية" }).click();
  await expect(page.locator(".grid .card")).toHaveCount(10);
  await expect(page.getByLabel("ابحث في المنتجات")).toBeFocused();
});

test("overlay: history, size in WhatsApp, Escape and focus return", async ({ page }) => {
  await go(page);
  const opener = page.locator(".grid .card").nth(0).getByRole("button", { name: "عرض المنتج" });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "عينة تطوير 01" });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/\?product=dev-sample-01/);
  await dialog.getByRole("radio", { name: "١٨ لتر" }).check();
  const wa = await dialog.locator('a[href^="https://wa.me/"]').getAttribute("href");
  expect(decodeURIComponent(wa!.split("text=")[1])).toBe("مرحبًا، أرغب بالاستفسار عن منتج عينة تطوير 01 بحجم ١٨ لتر.");
  await dialog.getByRole("button", { name: "الصورة 2" }).click();
  await dialog.getByRole("button", { name: "تكبير" }).click();
  await expect(dialog.locator(".overlay__figure")).toHaveClass(/is-zoomed/);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page).not.toHaveURL(/product=/);
  await expect(opener).toBeFocused();
});

test("clicking the product image opens the product overlay", async ({ page }) => {
  await go(page);
  const img = page.locator("#products .card__img").first();
  await img.scrollIntoViewIfNeeded();
  // click where the picture is, as a visitor would (the card's stretched link layer sits over it)
  const box = (await img.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(/\?product=/);
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("browser Back closes the overlay and a shared link opens it", async ({ page }) => {
  await go(page);
  await page.locator(".grid .card").nth(2).getByRole("button", { name: "عرض المنتج" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.goto("/ar?product=dev-sample-05#products");
  await expect(page.getByRole("dialog", { name: "عينة تطوير 05" })).toBeVisible();
});
