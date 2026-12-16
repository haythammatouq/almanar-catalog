// Renders production/packaging/label.html to PNG textures for Blender.
// Usage (from al-manar-web so @playwright/test resolves): node ../production/packaging/render_labels.mjs [colourway...]
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const out = path.resolve(here, "../blender/textures");
const ways = process.argv.slice(2).length ? process.argv.slice(2) : ["orange", "forest", "blue", "terracotta", "charcoal", "stone"];

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 4096, height: 1024 }, deviceScaleFactor: 1 });
for (const c of ways) {
  await page.goto(`${pathToFileURL(path.join(here, "label.html")).href}?c=${c}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(out, `label_v7_${c}.png`) });
  console.log("label", c);
}
await browser.close();
