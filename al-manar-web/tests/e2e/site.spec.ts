import { expect, test, type Page } from "@playwright/test";

/* V10 homepage, against the production build (no development samples, no Design Studio). */

const skipSplash = async (page: Page) => {
  await page.addInitScript(() => sessionStorage.setItem("am-splash", "1"));
};

test("root redirects to Arabic RTL with the first banner", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/");
  await expect(page).toHaveURL(/\/ar$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toContainText("لون يعبّر عنك…");
  await expect(page.locator("h1")).toContainText("وجودة تدوم");
  await expect(page.locator(".hb__slide[data-on] .hb__art > img")).toHaveJSProperty("complete", true);
  await expect(page.locator(".first canvas")).toHaveCount(0);   // the first page needs no 3D
  await expect(page.locator("#am-studio, .studio__toggle")).toHaveCount(0); // design controls are never public
});

test.describe("splash", () => {
  test("dismisses by itself within 2 s, with no Skip button, and never replays", async ({ page }) => {
    // check as soon as the document arrives: on a busy machine DOMContentLoaded can come late in the 1.8 s
    await page.goto("/ar", { waitUntil: "commit" });
    const splash = page.locator(".splash");
    await expect(splash).toBeVisible();
    await expect(page.getByRole("button", { name: /تخطي|skip/i })).toHaveCount(0);
    // while it shows (once its stylesheet has applied) it never blocks the page underneath
    await expect.poll(() => splash.evaluate((el) => !document.documentElement.hasAttribute("data-splash") || getComputedStyle(el).pointerEvents === "none")).toBe(true);
    await expect(splash).toBeHidden({ timeout: 2000 });
    await page.reload();
    await expect(page.locator("html")).not.toHaveAttribute("data-splash", /.*/);
    await expect(splash).toBeHidden();
  });

  test("CSS failsafe hides it even if every timer fails", async ({ page }) => {
    await page.addInitScript(() => { window.setTimeout = (() => 0) as unknown as typeof window.setTimeout; });
    await page.goto("/ar");
    await expect(page.locator(".splash")).toHaveCSS("visibility", "hidden", { timeout: 2500 });
  });

  test("is dismissed on time under a slow network", async ({ page }) => {
    await page.route(/\/(media|_next\/static\/media)\//, async (r) => { await new Promise((res) => setTimeout(res, 4000)); await r.continue(); });
    await page.goto("/ar", { waitUntil: "commit" });
    await expect(page.locator(".splash")).toBeHidden({ timeout: 3000 });
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("there is no splash and all content is readable", async ({ page }) => {
    await page.goto("/ar");
    await expect(page.locator(".splash")).toBeHidden();
    for (const id of ["story", "craft", "values", "light", "products", "contact"]) await expect(page.locator(`#${id} h2`).first()).toBeVisible();
    await expect(page.getByText("من هنا بدأت المسيرة.")).toBeVisible();
    await expect(page.getByText("الالتزام بمعايير الجودة في مختلف مراحل التصنيع.")).toBeVisible();
    await expect(page.locator(".hb__slide--living img")).toBeVisible();
    await expect(page.locator(".first__cat")).toHaveCount(8);
    await expect(page.locator(".v-craft__frame")).toBeVisible();   // the office still stands in for the live pour
    await expect(page.locator("#light .deck__chip").first()).toBeVisible();
  });
});

test("navigation anchors reach each section", async ({ page, isMobile }) => {
  await skipSplash(page);
  await page.goto("/ar");
  for (const [name, id] of [["المنتجات", "products"], ["تواصل معنا", "contact"], ["من نحن", "story"]] as const) {
    if (isMobile) {
      await page.getByRole("button", { name: "القائمة" }).click();
      await page.getByRole("dialog", { name: "القائمة" }).getByRole("link", { name }).click();
    } else {
      await page.getByRole("navigation", { name: "التنقل الرئيسي" }).getByRole("link", { name }).click();
    }
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    // the section's own heading is on screen (the products chapter is many screens tall)
    await expect(page.locator(`#${id} :is(h2, .v-label)`).first()).toBeInViewport({ timeout: 12000 }); // a long smooth scroll on a busy machine
  }
});

test("hero CTA jumps straight to the collection, past the pinned chapters", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/ar");
  const cta = page.locator('.hb__slide[data-on] a[href="#products"]');
  await expect(cta).toHaveText("اكتشف مجموعتنا");
  await cta.click();
  await expect(page.locator("#shop-title")).toBeInViewport({ timeout: 12000 }); // a long smooth scroll on a busy machine
});

test("desktop: no horizontal overflow in Arabic or English, values track included", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop only (mobile has its own test)");
  await skipSplash(page);
  for (const l of ["ar", "en"]) {
    await page.goto(`/${l}`);
    await page.locator("#values").scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
});

test("the site opens in daylight whatever the device prefers; the switch turns it dark, persists, and applies before first paint", async ({ page }) => {
  await skipSplash(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/ar");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(243, 238, 230)");
  const sw = page.getByRole("switch", { name: "الوضع الفاتح" }).first();
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await sw.click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(sw).toHaveAttribute("aria-checked", "false");
  expect(await page.evaluate(() => localStorage.getItem("am-theme"))).toBe("dark");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(11, 10, 9)");
  await page.route("**/_next/static/**", (r) => r.abort());
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
});

test("colour library: search by code, pick a colour, the room wall and the pour follow", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/ar");
  const deck = page.locator("#light .deck");
  await deck.getByRole("searchbox").fill("#1F6F6B");
  await expect(deck.locator(".deck__chip")).toHaveCount(1);
  await deck.locator(".deck__chip").click();
  await expect(page.locator("#light")).toHaveAttribute("style", /--paint:\s*#1F6F6B/i);
  await expect(deck.locator(".deck__now")).toContainText("أزرق مخضرّ");
  await expect(deck.locator(".deck__now")).toContainText("31, 111, 107");
  // the compact picker by the pour shows the same colour, chosen once
  await expect(page.locator("#craft .deck__line")).toContainText("#1F6F6B");
  const ask = await deck.locator('a[href^="https://wa.me/"]').getAttribute("href");
  expect(ask).toMatch(/^https:\/\/wa\.me\/962799920995\?text=/);
  expect(decodeURIComponent(ask!.split("text=")[1])).toContain("(#1F6F6B)");
  await deck.getByRole("searchbox").fill("zzzz");
  await expect(deck.locator(".deck__empty")).toBeVisible();
});

test("language switch flips to English LTR", async ({ page, isMobile }) => {
  await skipSplash(page);
  await page.goto("/ar");
  if (isMobile) {
    await page.getByRole("button", { name: "القائمة" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "English" }).click();
  } else {
    await page.locator('header a[hreflang="en"]').first().click();
  }
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("h1")).toContainText("A colour that speaks for you");
});

test("the whole catalog is in the homepage: the largest pack per brand, every product, the warehouse, no link away", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/ar");
  const shop = page.locator("#products");
  await expect(shop.getByRole("heading", { name: "مجموعة المنتجات" })).toBeVisible();
  await expect(page.getByText("عينة تطوير")).toHaveCount(0);
  await expect(shop.locator(".cx-front > li")).toHaveCount(7);
  await expect(shop.locator(".cx-front__brand")).toHaveText(["Luxses", "KM", "RT", "SISAR", "Lakers", "OPTEMA PLAST", "STEEL"]);
  await expect(page.locator(".cx-we__n")).toContainText("٧");
  await expect(shop.locator(".cx-results .pk-card")).toHaveCount(35);
  await expect(shop.locator("#warehouse")).toHaveCount(1);
  await expect(shop.locator('a[href="/ar/products"], a[href$="/products/warehouse"]')).toHaveCount(0);
  const sitemap = await (await page.request.get("/sitemap.xml")).text();
  expect(sitemap).not.toMatch(/fixture|dev-sample/);
  expect(sitemap).toContain("/ar/products/rt-metal-primer");
  expect(await (await page.request.get("/robots.txt")).text()).toMatch(/Disallow: \//);
});

test("contact links are correct and encoded", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/ar");
  const hrefs = await page.locator('a[href^="https://wa.me/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
  expect(hrefs.length).toBeGreaterThan(2);
  for (const h of hrefs) {
    expect(h).toMatch(/^https:\/\/wa\.me\/962799920995\?text=/);
    expect(h).not.toMatch(/[؀-ۿ ]/);
  }
  const b2b = hrefs.map((h) => decodeURIComponent(h.split("text=")[1]));
  expect(b2b).toContain("مرحبًا، أرغب بمناقشة فرص التعاون التجاري والتوزيع مع مؤسسة المنار الدولية.");
  expect(b2b).toContain("مرحبًا، أرغب بالاستفسار عن منتجات مؤسسة المنار الدولية لصناعة الدهانات والمعاجين.");
  await expect(page.locator('#contact a[href="tel:+962799920995"]')).toHaveCount(1);
  await expect(page.locator('#contact a[href="https://www.facebook.com/profile.php?id=100075695811818"]')).toHaveCount(1);
  await expect(page.locator('footer a[href="https://www.facebook.com/profile.php?id=100075695811818"]')).toHaveCount(1);
  const maps = await page.locator('a[href*="maps"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(maps.length).toBeGreaterThanOrEqual(3);
  for (const m of maps) expect(m).toBe("https://maps.app.goo.gl/W1KRC7Ve4XWTT5L48");
  expect(await page.content()).not.toContain("google.com/maps/search");
});

test("map loads only after the visitor asks for it", async ({ page }) => {
  await skipSplash(page);
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto("/ar#contact");
  await expect(page.locator(".place iframe")).toHaveCount(0);
  expect(requests.some((u) => u.includes("google.com/maps"))).toBe(false);
  await page.route(/google\.com\/maps/, (r) => r.fulfill({ status: 200, body: "<p>map stub</p>", contentType: "text/html" }));
  await page.getByRole("button", { name: "اعرض الخريطة هنا" }).click();
  await expect(page.locator(".place iframe")).toHaveAttribute("src", /31\.8839011,35\.9728383/);
});

test("floating WhatsApp steps aside over the hero and contact", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have WhatsApp in the header instead (phone-overlap.spec.ts)");
  await skipSplash(page);
  await page.goto("/ar");
  const fab = page.locator(".wa-float");
  await expect(fab).toHaveClass(/is-hidden/);
  await page.locator("#products").evaluate((el) => el.scrollIntoView({ behavior: "instant", block: "start" }));
  await expect(fab).not.toHaveClass(/is-hidden/);
  await page.locator("#contact").scrollIntoViewIfNeeded();
  await expect(fab).toHaveClass(/is-hidden/);
});

test("unknown paths render the 404", async ({ page }) => {
  await skipSplash(page);
  const res = await page.goto("/ar/does-not-exist");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "لم نجد هذه الصفحة" })).toBeVisible();
  for (const path of ["/favicon.ico", "/xx"]) expect((await page.request.get(path)).status()).toBe(404);
});

test("mobile: menu opens and closes with Escape, and nothing overflows", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile only");
  await skipSplash(page);
  await page.goto("/ar");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  const toggle = page.getByRole("button", { name: "القائمة" });
  const box = (await toggle.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  await toggle.click();
  const dialog = page.getByRole("dialog", { name: "القائمة" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("no splash, no pinning: banners stay still and every chapter is shown at rest", async ({ page }) => {
    await page.goto("/ar");
    await expect(page.locator(".splash")).toBeHidden();
    await expect(page.locator("html")).not.toHaveAttribute("data-splash", /.*/);
    await expect(page.locator(".hb__tab em[data-run], .hb__pause")).toHaveCount(0);   // no clock, nothing to pause
    await page.getByRole("button", { name: "معاجين", exact: true }).click();
    await expect(page.locator(".hb__slide--putty")).toHaveAttribute("data-on", "true", { timeout: 1000 });
    await expect(page.locator(".hb__slide[data-on] h2")).toBeVisible();
    await page.waitForLoadState("load");
    await expect(page.locator(".pin-spacer")).toHaveCount(0);
    for (const el of await page.locator("[data-reveal]").all()) await expect(el).toHaveCSS("opacity", "1");
  });
});

test("a product opens in a popup on the homepage, with everything, and closes back to the page", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/ar");
  const card = page.locator(".cx-results .pk-card").filter({ hasText: "آر تي أساس حديد" }).first();
  await card.scrollIntoViewIfNeeded();
  await card.locator(".pk-card__name a").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/\/ar\?p=rt-metal-primer/);
  await expect(dialog.locator(".pd__title")).toHaveText("آر تي أساس حديد مضاد للصدأ");
  await expect(dialog.locator(".pd__opt")).toHaveCount(3);
  await expect(dialog.locator(".pd__cta")).toHaveAttribute("href", /^https:\/\/wa\.me\/962799920995\?text=/);
  await expect(dialog.getByRole("heading", { name: "طريقة الاستخدام" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/ar(#products)?$/);
  // a shared link opens straight into the popup
  await page.goto("/ar?p=luxses-polycoat&v=am-19");
  await expect(page.getByRole("dialog").locator(".pd__badge-v")).toHaveText("درم ٢٥ كغم");
});

test("the 3D warehouse: a brand or a size brings one shelf in front, the aisle comes back", async ({ page }) => {
  await page.goto("/ar");
  await page.locator("#warehouse").scrollIntoViewIfNeeded();
  const wh = page.locator(".wh");
  if (!(await wh.waitFor({ timeout: 8000 }).then(() => true, () => false))) test.skip(true, "no WebGL here");
  await page.locator(".wh__chip", { hasText: "RT" }).click();
  await expect(wh).toHaveClass(/is-focus/);
  await expect(page.locator(".wh__now")).toContainText("RT");
  await expect(page.locator(".wh__now-c")).toContainText("٧");
  const range = page.locator(".wh__scale input");
  await range.focus();
  await page.keyboard.press("End");
  await expect(page.locator(".wh__scale-v")).not.toHaveText("كل الأحجام");
  await page.getByRole("button", { name: "الممر كاملًا" }).click();
  await expect(wh).not.toHaveClass(/is-focus/);
});

test("a brand opens a popup with all its products; a product opens over it and Back returns to the brand", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/ar");
  await page.locator(".cx-front__step", { hasText: "RT" }).click();
  await expect(page).toHaveURL(/\?b=rt$/);
  const dlg = page.getByRole("dialog");
  await expect(dlg.locator(".pm-brand__name")).toHaveText("RT");
  await expect(dlg.locator(".pk-card")).toHaveCount(4);
  await dlg.locator(".pk-card__body a").first().click();
  await expect(page).toHaveURL(/b=rt&p=/);
  await expect(dlg.locator(".pd__opt").first()).toBeVisible();
  await page.goBack();
  await expect(page.locator(".pm-brand__name")).toHaveText("RT");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the agent invitation names the visitor's country and opens WhatsApp with it", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/ar?agent=SA");
  const card = page.getByRole("dialog", { name: /كن وكيلاً للمنار الدولية/ });
  await expect(card).toBeVisible();
  await expect(card.locator(".ag__name")).toHaveText("المملكة العربية السعودية");
  const href = decodeURIComponent((await card.locator(".ag__cta").getAttribute("href"))!);
  expect(href).toContain("wa.me/962799920995");
  expect(href).toContain("وكيلاً للمنار الدولية في المملكة العربية السعودية");
  await card.locator(".ag__change").click();
  await card.locator(".ag__pick").selectOption("EG");
  await expect(card.locator(".ag__name")).toHaveText("مصر");
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
});

test("every product carries its short description, full story, features, uses and an expert tip", async ({ page }) => {
  await skipSplash(page);
  await page.goto("/en/products/luxses-wall-putty");
  await expect(page.locator(".pd__lede")).toContainText("shrink and crack resistant");
  await expect(page.locator(".pd__about p")).toHaveCount(2);
  await expect(page.locator(".pd__feats li").first()).toBeVisible();
  await expect(page.locator(".pd__uses li").first()).toBeVisible();
  await expect(page.locator(".pd__tip-v")).toContainText("flexible filler");
});
