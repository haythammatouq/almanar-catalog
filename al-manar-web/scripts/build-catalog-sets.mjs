// The printed catalog's sunlit sets (production/blender/scripts/build_catalog_sets.py) as WebP for the page:
// the white picture, and its paintable surface as a transparent mask.  node scripts/build-catalog-sets.mjs
import { copyFileSync, mkdirSync } from "node:fs";
import sharp from "sharp";

const IN = "../production/blender/renders/v10/catalog", OUT = "public/media/catalog-sets";
mkdirSync(OUT, { recursive: true });
for (const n of ["niche", "step1", "step2", "cover"]) {
  await sharp(`${IN}/${n}.png`).webp({ quality: 90, smartSubsample: true }).toFile(`${OUT}/${n}.webp`);
  const { data, info } = await sharp(`${IN}/${n}_mask.png`).greyscale().raw().toBuffer({ resolveWithObject: true });
  const rgba = Buffer.alloc(info.width * info.height * 4, 255);
  for (let i = 0; i < info.width * info.height; i++) { const v = data[i * info.channels]; rgba[i * 4 + 3] = v > 249 ? 255 : v < 6 ? 0 : v; } // drops the render's dither
  await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 60, alphaQuality: 90 }).toFile(`${OUT}/${n}-mask.webp`);
}
copyFileSync(`${IN}/sets.json`, "src/data/catalog-sets.json");
