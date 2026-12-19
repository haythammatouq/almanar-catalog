/**
 * The first page's pictures: production/blender/renders/v10/banners/*.png (build_banners.py) to WebP at two widths,
 * the three space cards, and the pail positions for the product marks.  node scripts/build-banners.mjs
 */
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import sharp from "sharp";
const IN = "../production/blender/renders/v10/banners", OUT = "public/media/banners";

mkdirSync(OUT, { recursive: true });
const src = (n) => [`${IN}/${n}.png`, `${IN}/${n}_p.png`].find((f) => existsSync(f));
for (const n of ["living_sage", "living_white", "living_sand", "living_clay", "living_sky", "living_navy", "villa_day", "villa_night", "putty_raw", "putty_done", "roof", "luxses"]) {
  const f = src(n);
  if (!f) { console.log("no render yet:", n); continue; }
  for (const w of [900, 1920]) await sharp(f).resize({ width: w }).webp({ quality: w > 1000 ? 80 : 76, effort: 6, smartSubsample: true }).toFile(`${OUT}/${n}-${w}.webp`);
}
const card = async (name, f, box) => {
  if (!f) return console.log("no render yet:", name);
  const { width: W, height: H } = await sharp(f).metadata();
  const [x, y, w] = box, cw = Math.round(W * w);
  await sharp(f).extract({ left: Math.round(W * x), top: Math.round(H * y), width: cw, height: Math.round((cw * 2) / 3) }).resize(900, 600).webp({ quality: 80 }).toFile(`${OUT}/space-${name}.webp`);
};
await card("interior", src("living_clay"), [0.1, 0.1, 0.84]);
await card("exterior", src("villa_day"), [0.04, 0, 0.92]);
await card("decor", src("bedroom"), [0.04, 0, 0.92]);
copyFileSync(`${IN}/spots.json`, "src/data/banner-spots.json");
