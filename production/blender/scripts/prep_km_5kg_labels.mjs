// The 5 kg KM pails: the client has no photo of them and asked for the same wrap on a small pail (2026-12-30).
// Takes the wrap off the drum pictures (Vinyl Matt, Vinyl Silk) or the unrolled Eggshell label, and lays it at its own
// proportions on the smaller body. Nothing is redrawn: the artwork is only scaled down as a whole; the wall colour at
// its two ends carries on around the sides. Then: render_pack_shots.py -- <out> 1254 192 km-matt-5kg km-silk-5kg km-eggshell-5kg
//   node production/blender/scripts/prep_km_5kg_labels.mjs
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const sharp = createRequire(new URL("../../../al-manar-web/package.json", import.meta.url))("sharp");
const root = new URL("../../../", import.meta.url).pathname.replace(/^\/(\w:)/, "$1").replaceAll("%20", " ");
const OUT = `${root}production/blender/textures/packs-2026-12-30`;
mkdirSync(OUT, { recursive: true });

const H = 1.72, RB = 0.93;                       // the small body: label height and base radius, in top radii
const W = 3000, TH = Math.round((W * H) / (Math.PI * (1 + RB) / 2)); // texture over the front 180 degrees
// drum pictures: centre, label radius at top and bottom, height of its edges at the sides, and how far they dip in front
const PHOTO = {
  "km-matt-5kg": { file: "35-KM-Vinyl-Matt.png", cx: 625.5, rt: 438, rb: 406, yt: 307, yb: 1119, st: 21, sb: 42 },
  "km-silk-5kg": { file: "36-KM-Vinyl-Silk.png", cx: 625.5, rt: 428.5, rb: 402.5, yt: 309, yb: 1131, st: 19, sb: 49 },
};
const load = async (f) => { const { data, info } = await sharp(f).flatten({ background: "#fff" }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height }; };
function cubic(im, x, y, c) {
  const xi = Math.floor(x), yi = Math.floor(y), k = (t) => { t = Math.abs(t); return t < 1 ? 1.5 * t ** 3 - 2.5 * t * t + 1 : t < 2 ? -0.5 * t ** 3 + 2.5 * t * t - 4 * t + 2 : 0; };
  let s = 0;
  for (let j = -1; j < 3; j++) for (let i = -1; i < 3; i++) {
    const px = Math.min(im.w - 1, Math.max(0, xi + i)), py = Math.min(im.h - 1, Math.max(0, yi + j));
    s += im.d[(py * im.w + px) * 3 + c] * k(x - xi - i) * k(y - yi - j);
  }
  return Math.min(255, Math.max(0, s));
}
async function make(id, im, srcH, at, edge) {
  const out = Buffer.alloc(W * TH * 3), scale = H / srcH;
  for (let y = 0; y < TH; y++) for (let x = 0; x < W; x++) {
    const phi = Math.max(-edge, Math.min(edge, (((x + 0.5) / W - 0.5) * Math.PI) / scale)), [sx, sy] = at(phi, (y + 0.5) / TH);
    for (let c = 0; c < 3; c++) out[(y * W + x) * 3 + c] = cubic(im, sx, sy, c);
  }
  await sharp(out, { raw: { width: W, height: TH, channels: 3 } }).jpeg({ quality: 94, chromaSubsampling: "4:4:4" }).toFile(`${OUT}/${id}.jpg`);
  console.log(id, W, TH, "scale", scale.toFixed(3));
}
const rad = Math.PI / 180;
for (const [id, p] of Object.entries(PHOTO)) {
  const im = await load(`${root}al-manar-web/public/media/products/${p.file}`);
  const srcH = (p.yb + p.sb - p.yt - p.st) / p.rt / Math.cos(6 * rad);
  await make(id, im, srcH, (phi, t) => {
    const u = 0.006 + t * 0.988, r = p.rt + (p.rb - p.rt) * u; // a hair inside both edges
    return [p.cx + r * Math.sin(phi), p.yt + (p.yb - p.yt) * u + (p.st + (p.sb - p.st) * u) * Math.cos(phi)];
  }, 80 * rad);
}
const egg = await load(`${root}production/blender/textures/packs-2026-12-29/km-eggshell.jpg`);
await make("km-eggshell-5kg", egg, 1.8851, (phi, t) => [(phi / Math.PI + 0.5) * egg.w, t * egg.h], 84 * rad);
