/**
 * Imports the client's product bundle (Reference_Assets/Catalog_34_V2/catalog.json) into the site.
 *
 *   node scripts/import-catalog.mjs
 *
 * - Writes src/data/collection/catalog.json with only publishable fields. Internal market estimates,
 *   review notes and original-photo references are dropped here, so they can never reach a page or bundle.
 * - Expects the 34 PNGs, unchanged, in public/media/products/ (variant.image → /media/<image>).
 * - Writes WebP copies for display (w480 for cards, w1200 for the product stage) under the same base name.
 *   The PNG stays the master; nothing is cropped or redrawn.
 * - Measures each pack's visible (non-transparent) box, so packs can stand on one floor line.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const src = path.resolve(root, "../Reference_Assets/Catalog_34_V2/catalog.json");
const media = path.join(root, "public/media/products");
const out = path.join(root, "src/data/collection/catalog.json");

const raw = JSON.parse(fs.readFileSync(src, "utf8"));
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

/** Visible box of a transparent PNG, as fractions of the square (alpha > 24). */
async function box(file) {
  const { data, info } = await sharp(file).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[y * info.width + x] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const r = (n) => Math.round(n * 1000) / 1000;
  return { x: r(x0 / info.width), y: r(y0 / info.height), w: r((x1 - x0 + 1) / info.width), h: r((y1 - y0 + 1) / info.height) };
}

const seen = new Set();
const products = [];
for (const p of raw.products) {
  const variants = [];
  for (const v of p.variants) {
    const file = path.join(media, v.filename);
    if (!fs.existsSync(file)) throw new Error(`Missing image ${v.filename}`);
    if (seen.has(v.filename)) throw new Error(`Image used twice: ${v.filename}`);
    seen.add(v.filename);
    const base = v.filename.replace(/\.png$/, "");
    for (const w of [480, 1200]) {
      const dst = path.join(media, `w${w}`, `${base}.webp`);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      if (!fs.existsSync(dst)) await sharp(file).resize(w, w, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 84, alphaQuality: 90 }).toFile(dst);
    }
    variants.push({
      ...pick(v, ["id", "assetId", "filename", "image", "visualSize", "packaging", "quantity", "unit", "quantityStatus", "displayLabel"]),
      box: await box(file),
    });
  }
  products.push({
    ...pick(p, ["id", "slug", "brand", "categoryId", "categoryIds", "familyId", "subcategory", "name", "description", "howToUse", "finish", "labelCode", "defaultVariantId", "contentStatus", "classificationStatus"]),
    variants,
  });
}

const pngs = fs.readdirSync(media).filter((f) => f.endsWith(".png"));
const unused = pngs.filter((f) => !seen.has(f));
if (unused.length) throw new Error(`Images without a variant: ${unused.join(", ")}`);

const data = {
  schemaVersion: raw.schemaVersion,
  contentNotice: raw.contentNotice,
  categories: [...raw.categories].sort((a, b) => a.sortOrder - b.sortOrder),
  brands: raw.brands,
  products,
};
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(data, null, 1) + "\n");
console.log(`${products.length} products, ${seen.size} packs, ${data.categories.length} categories, ${data.brands.length} brands → ${path.relative(root, out)}`);
