/**
 * Turns the baked irradiance (renders/v10/house_bake/*.npy, float16) into the page's light maps:
 * denoised, divided by a per-map range, sRGB-encoded, webp at full and half size, plus light.json (ranges).
 * Run: node production/blender/scripts/pack_house_light.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const ROOT = path.resolve(import.meta.dirname, "../../..");
const sharp = createRequire(path.join(ROOT, "al-manar-web/package.json"))("sharp");
const IN = path.join(ROOT, "production/blender/renders/v10/house_bake"), OUT = path.join(ROOT, "al-manar-web/public/media/house");

const half = new Float32Array(65536);
for (let i = 0; i < 65536; i++) { const s = i & 0x8000 ? -1 : 1, e = (i >> 10) & 31, f = i & 1023; half[i] = e === 0 ? s * 2 ** -14 * (f / 1024) : e === 31 ? 0 : s * 2 ** (e - 15) * (1 + f / 1024); }
function load(file) {
  const b = fs.readFileSync(file), hl = b.readUInt16LE(8), head = b.toString("latin1", 10, 10 + hl);
  const [h, w, c] = head.match(/\((\d+), (\d+), (\d+)\)/).slice(1).map(Number);
  const raw = new Uint16Array(b.buffer.slice(b.byteOffset + 10 + hl, b.byteOffset + 10 + hl + h * w * c * 2)), d = new Float32Array(raw.length);
  for (let i = 0; i < d.length; i++) d[i] = Math.max(0, half[raw[i]]);
  return { d, w, h };
}
/** Single bright grains (fireflies): a texel far above all but one of its neighbours takes their median. */
function despeckle({ d, w, h }) {
  const o = Float32Array.from(d), n = new Float32Array(8), L = (i) => d[i] + d[i + 1] + d[i + 2];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = (y * w + x) * 3, l = L(i); if (l < 0.05) continue;
    let k = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (u || v) n[k++] = L(i + (v * w + u) * 3);
    n.sort(); if (l > n[6] * 1.25 + 0.02) { const f = (n[3] + n[4]) / 2 / l; for (let c = 0; c < 3; c++) o[i + c] = d[i + c] * f; }
  }
  return { d: o, w, h };
}
/** Two edge-aware à-trous passes on log light: grain goes, shadow edges and chart borders stay. */
function denoise({ d, w, h }, k) {
  let a = d;
  for (const step of [1, 2]) {
    const o = new Float32Array(a.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3, L = Math.log(a[i] + a[i + 1] + a[i + 2] + 0.02);
      let r = 0, g = 0, b = 0, s = 0;
      for (let v = -2; v <= 2; v++) { const yy = y + v * step; if (yy < 0 || yy >= h) continue; for (let u = -2; u <= 2; u++) {
        const xx = x + u * step; if (xx < 0 || xx >= w) continue;
        const j = (yy * w + xx) * 3, D = Math.log(a[j] + a[j + 1] + a[j + 2] + 0.02) - L, t = Math.exp(-(u * u + v * v) * 0.28 - D * D * k);
        r += a[j] * t; g += a[j + 1] * t; b += a[j + 2] * t; s += t;
      } }
      o[i] = r / s; o[i + 1] = g / s; o[i + 2] = b / s;
    }
    a = o;
  }
  return { d: a, w, h };
}
const jf = path.join(OUT, "light.json");
const ranges = fs.existsSync(jf) ? JSON.parse(fs.readFileSync(jf)) : {};
const only = process.argv.slice(2);
for (const f of fs.readdirSync(IN).filter((f) => f.endsWith(".npy") && (!only.length || only.some((o) => f.startsWith(o))))) {
  const name = f.slice(0, -4), { d, w, h } = denoise(despeckle(despeckle(load(path.join(IN, f)))), name.endsWith("sun") ? 14 : 7);
  const lum = Float32Array.from({ length: d.length / 12 | 0 }, (_, i) => Math.max(d[i * 12], d[i * 12 + 1], d[i * 12 + 2])).sort();
  const range = Math.max(0.02, lum[Math.floor(lum.length * 0.9985)]);
  ranges[name] = +range.toFixed(4);
  const out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
    const v = Math.min(1, d[((h - 1 - y) * w + x) * 3 + c] / range), e = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;   // Blender's first row is the bottom
    out[(y * w + x) * 3 + c] = Math.min(255, Math.floor(e * 255 + 0.5));
  }
  const img = () => sharp(out, { raw: { width: w, height: h, channels: 3 } });
  const a = await img().webp({ quality: 86, smartSubsample: true, effort: 6 }).toFile(path.join(OUT, `lm_${name}.webp`));
  const b = await img().resize(w / 2, h / 2, { kernel: "lanczos3" }).webp({ quality: 86, smartSubsample: true, effort: 6 }).toFile(path.join(OUT, `lm_${name}_s.webp`));
  console.log(name, "range", ranges[name], "bytes", a.size, b.size);
}
fs.writeFileSync(jf, JSON.stringify(ranges));
