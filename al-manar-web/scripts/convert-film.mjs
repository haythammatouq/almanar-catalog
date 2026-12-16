// Convert the rendered V7 film (production/blender/renders/v7_seq/v7_####.png) into the two
// web tiers the story canvas streams: desktop 1600x900 and mobile 960x540 WebP.
//   node scripts/convert-film.mjs
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SRC = "D:/Al Manar/production/blender/renders/v7_seq";
const OUT = path.resolve("public/media/v7/film");
const tiers = [["desktop", 1600, 70], ["mobile", 960, 66]];
for (const [t] of tiers) await mkdir(path.join(OUT, t), { recursive: true });

const files = (await readdir(SRC)).filter((f) => /^v7_\d{4}\.png$/.test(f)).sort();
let bytes = { desktop: 0, mobile: 0 };
for (const f of files) {
  const n = f.slice(3, 7);
  for (const [t, w, q] of tiers) {
    const info = await sharp(path.join(SRC, f)).resize(w).webp({ quality: q, effort: 5 }).toFile(path.join(OUT, t, `f_${n}.webp`));
    bytes[t] += info.size;
  }
}
console.log(`${files.length} frames; desktop ${(bytes.desktop / 1e6).toFixed(1)} MB, mobile ${(bytes.mobile / 1e6).toFixed(1)} MB`);
