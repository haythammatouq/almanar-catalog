// Saves the magazine catalog (/[lang]/products/print) as A4 PDFs in public/catalog/.
// Needs the site running (dev or `npm run start`); pass its address, default http://localhost:3100.
//   node scripts/build-catalog-pdf.mjs [http://localhost:3000]
import { chromium } from "@playwright/test";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";

const base = (process.argv[2] ?? "http://localhost:3100").replace(/\/$/, "");
const out = path.resolve("public/catalog");
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" }); // the installed Chrome, as the e2e tests use
try {
  for (const l of ["ar", "en"]) {
    const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1200, height: 1700 } });
    const page = await ctx.newPage();
    const res = await page.goto(`${base}/${l}/products/print`, { waitUntil: "load", timeout: 60000 });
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
    await page.emulateMedia({ media: "print" });
    const file = path.join(out, `al-manar-catalog-${l}.pdf`);
    await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
    console.log(`${file}  ${((await stat(file)).size / 1024 / 1024).toFixed(1)} MB`);
    await ctx.close();
  }
} finally {
  await browser.close();
}
