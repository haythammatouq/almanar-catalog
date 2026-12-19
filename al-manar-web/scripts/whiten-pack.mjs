/**
 * Pack 22 (Luxses Vinyl Matt, the 25 kg pail): the photo's plastic lid and rim came out cream. The company asked
 * for pure white (2026-12-19). Only the plastic above the label changes: its colour cast goes, its shading stays.
 * The printed label, the tick and the steel handle are left alone.
 * Run after a fresh import (import-catalog.mjs brings the original photo back):  node scripts/whiten-pack.mjs
 */
import { writeFileSync } from "node:fs";
import sharp from "sharp";
sharp.cache(false); // Windows keeps cached files locked
const dir = "public/media/products", name = "22-Luxses-Vinyl-Matt-White-700-Large";
const { data, info } = await sharp(`${dir}/${name}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
// the label starts where the middle of the pail turns navy
let top = 0, label = 0;
for (let y = 0; y < h && !label; y++) {
  const i = (y * w + (w >> 1)) * 4;
  if (!top && data[i + 3] > 200) top = y;
  if (top && data[i + 2] > data[i] + 60 && data[i] < 70) label = y;
}
const end = label + Math.round(h * 0.03); // the label's top edge curves down at the sides
// the lid's own bright level, so the brightest plastic lands on white
const lums = [];
const warm = (i) => data[i] >= data[i + 1] - 2 && data[i + 1] >= data[i + 2] - 2 && data[i] - data[i + 2] < 75 && data[i] > 60;
for (let y = top; y < label; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (data[i + 3] > 200 && warm(i)) lums.push((data[i] + data[i + 1] + data[i + 2]) / 3); }
lums.sort((a, b) => a - b);
const hi = lums[Math.floor(lums.length * 0.8)];
let n = 0;
for (let y = top; y < end; y++) for (let x = 0; x < w; x++) {
  const i = (y * w + x) * 4;
  if (!data[i + 3] || !warm(i)) continue;
  const l = (data[i] + data[i + 1] + data[i + 2]) / 3 / hi;
  const v = Math.min(255, 251 * Math.pow(Math.min(1.02, l), 0.72)); // lifts the mid shades: white plastic, not grey
  data[i] = data[i + 1] = v; data[i + 2] = Math.min(255, v + 2); n++;
}
console.log({ w, h, top, label, hi, n });
const img = () => sharp(data, { raw: { width: w, height: h, channels: 4 } });
const size = async (f) => (await sharp(f).metadata()).width;
for (const [f, q] of [["w1200", 88], ["w480", 84]]) {
  const file = `${dir}/${f}/${name}.webp`;
  writeFileSync(file, await img().resize({ width: await size(file) }).webp({ quality: q }).toBuffer());
}
writeFileSync(`${dir}/${name}.png`, await img().png({ compressionLevel: 9 }).toBuffer());
