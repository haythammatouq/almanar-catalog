// Saves the magazine catalog (/[lang]/products/print) as A4 landscape PDFs in public/catalog/.
// Needs the site running (dev or `npm run start`); pass its address, default http://localhost:3100.
//   node scripts/build-catalog-pdf.mjs [http://localhost:3000]
//   node scripts/build-catalog-pdf.mjs --brand=km --out=../production/catalogs   one brand's own catalog
//   --lang=ar   one language only
import { chromium } from "@playwright/test";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";

const opt = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=").slice(1).join("=");
const base = (process.argv.slice(2).find((a) => a.startsWith("http")) ?? "http://localhost:3100").replace(/\/$/, "");
const brand = opt("brand"), out = path.resolve(opt("out") ?? "public/catalog");
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" }); // the installed Chrome, as the e2e tests use
try {
  for (const l of opt("lang") ? [opt("lang")] : ["ar", "en"]) {
    const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1200, height: 1000 }, deviceScaleFactor: 2.4 });
    const page = await ctx.newPage();
    const res = await page.goto(`${base}/${l}/products/print${brand ? `/${brand}` : ""}`, { waitUntil: "load", timeout: 60000 });
    if (!res?.ok()) throw new Error(`${l}: ${res?.status()}`);
    // every image decoded and every web font ready before printing
    // lazy images off screen never load by themselves: make them eager, then wait for every one
    await page.evaluate(async () => {
      await document.fonts.ready;
      const imgs = [...document.images];
      imgs.forEach((i) => { i.loading = "eager"; });
      await Promise.race([
        Promise.all(imgs.map((i) => (i.complete && i.naturalWidth ? i.decode().catch(() => {}) : new Promise((r) => { i.onload = i.onerror = r; })))),
        new Promise((r) => setTimeout(r, 30000)),
      ]);
    });
    // nothing may run off its page or under the footer
    const spill = await page.locator(".mag-page").evaluateAll((ps) => ps.flatMap((p) => {
      const box = p.querySelector(".mag-prod__body") ?? p, foot = Math.min(p.getBoundingClientRect().bottom, p.querySelector(".mag-foot")?.getBoundingClientRect().top ?? Infinity);
      const text = [...box.querySelectorAll("p, li, td, th, h2, h3, h4, table, .mag-qr")].filter((e) => !e.closest("[data-flatten], .mag-foot"));
      const low = text.filter((e) => e.getBoundingClientRect().bottom > foot + 1);
      const end = box.querySelector(".mag-prod__end"), prev = end?.previousElementSibling;
      const tight = end && prev && prev.getBoundingClientRect().bottom > end.getBoundingClientRect().top + 1;
      const wide = text.filter((e) => e.scrollWidth > e.clientWidth + 2 && e.clientWidth);
      return low.length || tight || wide.length ? [`${p.id || p.className} (${p.dataset.load ?? ""}): ${[...low, ...wide].map((e) => e.className || e.tagName + " " + e.textContent.slice(0, 30)).slice(0, 3).join(" | ")}${tight ? " tight" : ""}`] : [];
    }));
    if (spill.length) throw new Error(`${l}: text does not fit\n${spill.join("\n")}`);
    // Picture layers (light, plinths, packs, scenes) become one JPEG each: exact shadows, and a file phones can open.
    await page.locator(".mag").evaluate((m) => m.classList.add("is-flattening"));
    for (const layer of await page.locator("[data-flatten]").all()) {
      await layer.evaluate((el) => Promise.all([...el.querySelectorAll("img")].map((i) => { i.decoding = "sync"; return i.decode(); })));
      const jpg = await layer.screenshot({ type: "jpeg", quality: 88, animations: "disabled" });
      await layer.evaluate(async (el, src) => {
        const img = new Image(); img.src = src; img.alt = [...el.querySelectorAll("img")].map((i) => i.alt).join(", "); img.dataset.flat = "";
        await img.decode();
        el.replaceChildren(img); el.style.background = "none";
      }, `data:image/jpeg;base64,${jpg.toString("base64")}`);
    }
    await page.locator(".mag").evaluate((m) => m.classList.remove("is-flattening"));
    await page.emulateMedia({ media: "print" });
    const file = path.join(out, `al-manar-${brand ? `${brand}-` : ""}catalog-${l}.pdf`);
    await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
    console.log(`${file}  ${((await stat(file)).size / 1024 / 1024).toFixed(1)} MB`);
    await ctx.close();
  }
} finally {
  await browser.close();
}
