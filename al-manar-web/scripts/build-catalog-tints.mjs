// The wall colour behind each product in the printed catalog: the hue that covers most of its own pack.
//   node scripts/build-catalog-tints.mjs   (run again when a pack picture changes)
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const { products } = JSON.parse(readFileSync("src/data/collection/catalog.json", "utf8"));
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const oklch = (R, G, B) => {
  const [r, g, b] = [R, G, B].map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, z = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(a, z), (Math.atan2(z, a) * 180 / Math.PI + 360) % 360];
};
const out = {};
for (const p of products) {
  const v = p.variants[p.variants.length - 1];
  const { data, info } = await sharp(`public/media/products/w480/${v.filename.replace(/\.png$/, ".webp")}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const bins = new Array(36).fill(0);
  for (let i = 0; i < data.length; i += info.channels * 3) {
    if (data[i + 3] < 200) continue;
    const [L, C, h] = oklch(data[i], data[i + 1], data[i + 2]);
    if (C > 0.06 && L > 0.2) bins[Math.floor(h / 10)] += C;
  }
  const wide = bins.map((b, i) => b + 0.6 * (bins[(i + 1) % 36] + bins[(i + 35) % 36]));
  out[p.id] = { hue: wide.indexOf(Math.max(...wide)) * 10 + 5 };
}
writeFileSync("src/data/collection/print-tints.json", JSON.stringify(out, null, 1) + "\n");
console.log(products.map((p) => `${p.slug} ${out[p.id].hue}`).join("\n"));
