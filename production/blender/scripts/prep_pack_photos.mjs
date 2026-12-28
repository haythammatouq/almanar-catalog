// The image steps around the 2026-12-29 pack shots (needs sharp from al-manar-web). All local.
//   PY="C:/Program Files/Blender Foundation/Blender 5.3/5.3/python/bin/python.exe"; R=<empty work folder>
//   1. node prep_pack_photos.mjs photos $R            photos and two older masters -> raw RGB
//   2. $PY unwrap_pack_photos.py $R                   labels unrolled, fit.json
//   3. $PY clean_pack_labels.py $R <id>               each id; luxses-glue-1kg last (it borrows from the 4 kg)
//   4. node prep_pack_photos.mjs labels $R            -> ../textures/packs-2026-12-29/<id>.jpg
//   5. blender -b --factory-startup -P render_pack_shots.py -- <R>/final 1254 110
//   6. $PY finish_km_tubs.py $R, then node prep_pack_photos.mjs tubs $R
//   7. node prep_pack_photos.mjs masters $R           -> public/media/products/<n>-<name>.png, then import-catalog.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const sharp = createRequire(path.join(root, "al-manar-web/package.json"))("sharp");
const [, , stage, R] = process.argv;
const photo = (id) => path.join(root, "production/client-uploads/2026-12-29", `${id}.jpg`);
const media = path.join(root, "al-manar-web/public/media/products");
const textures = path.join(root, "production/blender/textures/packs-2026-12-29");
const raw = (id, ext) => path.join(R, `${id}.${ext}`);

const ROUND = ["km-eggshell", "sisar-putty", "lakers-putty", "luxses-glue-4kg", "luxses-glue-1kg", "luxses-decorative-4kg", "luxses-decorative-1kg", "sisar-fabiano", "luxses-fabiano", "sisar-decorative"];
const TUBS = ["km-antika-green", "km-antika-red", "km-antika-blue", "km-polo-tshento"];
const MASTERS = {
  "km-eggshell": "37-KM-Eggshell-Large", "km-antika-green": "38-KM-Antika-Green", "km-antika-red": "39-KM-Antika-Red", "km-antika-blue": "40-KM-Antika-Blue",
  "km-polo-tshento": "41-KM-Polo-Tshento", "luxses-glue-1kg": "42-Luxses-Wood-Glue-Small", "luxses-glue-4kg": "43-Luxses-Wood-Glue-Medium",
  "sisar-putty": "44-Sisar-Wall-Putty-Large", "lakers-putty": "45-Lakers-Wall-Putty-Large", "luxses-decorative-1kg": "46-Luxses-Polo-Tshento-Small",
  "luxses-decorative-4kg": "47-Luxses-Polo-Tshento-Medium", "sisar-decorative": "48-Sisar-Decorative", "sisar-fabiano": "49-Sisar-Fabiano", "luxses-fabiano": "50-Luxses-Fabiano",
};

const stages = {
  async photos() {
    const save = async (id, img) => fs.writeFileSync(raw(id, "rgb"), await img.removeAlpha().raw().toBuffer());
    for (const id of ROUND) await save(id, sharp(photo(id)).resize(2880, 3840, { kernel: "lanczos3" }).sharpen({ sigma: 2.2, m1: 0.6, m2: 1.6 }));
    for (const id of TUBS) await save(id, sharp(photo(id)).resize(3840, 5120, { kernel: "lanczos3" }).median(3).sharpen({ sigma: 3, m1: 0.5, m2: 2.2 }));
    await save("km-old", sharp(path.join(media, "36-KM-Vinyl-Silk.png")).flatten());
    await save("lakers-old", sharp(path.join(media, "30-Lakers-Vinyl-Matt-Large.png")).flatten({ background: "#181415" }));
  },
  async labels() {
    const fit = JSON.parse(fs.readFileSync(path.join(R, "fit.json"), "utf8"));
    fs.mkdirSync(textures, { recursive: true });
    fs.copyFileSync(path.join(R, "fit.json"), path.join(textures, "fit.json"));
    for (const [id, f] of Object.entries(fit))
      await sharp(fs.readFileSync(raw(id, "lab")), { raw: { width: f.W, height: f.TH, channels: 3 } }).jpeg({ quality: 95, chromaSubsampling: "4:4:4" }).toFile(path.join(textures, `${id}.jpg`));
  },
  async tubs() {
    fs.mkdirSync(path.join(R, "final"), { recursive: true });
    for (const id of TUBS)
      await sharp(fs.readFileSync(raw(id, "rgba")), { raw: { width: 1254, height: 1254, channels: 4 } }).sharpen({ sigma: 1.1, m1: 0.4, m2: 1.4 }).png().toFile(path.join(R, "final", `${id}.png`));
  },
  /** Centres each pack and stands it on the same line as the older pictures (0.965 of the height). */
  async masters() {
    const N = 1254;
    for (const [id, name] of Object.entries(MASTERS)) {
      const src = path.join(R, "final", `${id}.png`);
      const { data, info: { width: W, height: H } } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let [x0, x1, y0, y1] = [W, 0, H, 0];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      const input = await sharp(src).extract({ left: x0, top: y0, width: w, height: h }).png().toBuffer();
      await sharp({ create: { width: N, height: N, channels: 4, background: "#0000" } })
        .composite([{ input, left: Math.round((N - w) / 2), top: Math.min(N - h, Math.max(0, Math.round(0.965 * N) - h)) }])
        .png({ compressionLevel: 9 }).toFile(path.join(media, `${name}.png`));
    }
  },
};
if (!stages[stage] || !R) { console.error("usage: node prep_pack_photos.mjs photos|labels|tubs|masters <work folder>"); process.exit(1); }
await stages[stage]();
