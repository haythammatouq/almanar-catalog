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
// Brands and products the client added after the bundle (additions-*.json, same product format), in date order.
for (const f of fs.readdirSync(path.join(root, "src/data/collection")).filter((n) => /^additions-.*\.json$/.test(n)).sort()) {
  const add = JSON.parse(fs.readFileSync(path.join(root, "src/data/collection", f), "utf8"));
  for (const c of add.categories ?? []) if (!raw.categories.some((x) => x.id === c.id)) raw.categories.push(c);
  for (const b of add.brands ?? []) if (!raw.brands.includes(b)) raw.brands.push(b);
  for (const p of add.products) {
    if (raw.products.some((x) => x.id === p.id)) throw new Error(`Addition: ${p.id} already exists`);
    raw.products.push(p);
  }
  // a new size of a product that is already in: { productId, variant }, smallest first
  for (const { productId, variant } of add.variants ?? []) {
    const p = raw.products.find((x) => x.id === productId);
    if (!p) throw new Error(`Addition: no product ${productId} for ${variant.id}`);
    p.variants.unshift(variant);
  }
}
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

/**
 * Sizes and names the supplier confirmed on WhatsApp (2026-12-17), applied on top of the untouched bundle.
 * Only the listed variant ids change; ids, files and every other pack stay as they are. Four bitumen types
 * are split into their own products as the patch's suggestedGrouping says.
 */
const patchFile = path.resolve(root, "../Reference_Assets/Catalog_34_V2/whatsapp-updates-2026-12-17.json");
const profiles = Object.assign({}, ...fs.readdirSync(path.join(root, "src/data/collection")).filter((n) => /^profiles-.*\.json$/.test(n)).sort()
  .map((n) => JSON.parse(fs.readFileSync(path.join(root, "src/data/collection", n), "utf8")).profiles));
const fixes = JSON.parse(fs.readFileSync(path.join(root, "src/data/collection/copy-fixes.json"), "utf8")).products;
if (fs.existsSync(patchFile)) applyPatch(JSON.parse(fs.readFileSync(patchFile, "utf8")));
// Later size confirmations from the client, same format, applied in date order.
for (const f of fs.readdirSync(path.join(root, "src/data/collection")).filter((n) => /^size-updates-.*\.json$/.test(n)).sort()) {
  applyPatch(JSON.parse(fs.readFileSync(path.join(root, "src/data/collection", f), "utf8")));
}
unifyNames();

/**
 * One name per product, the same on every one of its sizes:
 * - a copy fix may set the name (and categories) for a product whose sizes the supplier named differently;
 * - otherwise, when the named sizes share one name, the unnamed sizes of that product take it too;
 * - Arabic spelling follows the supplier and the labels: لوكسيز (client, 2026-12-29; not لوكسيس or لوكسس), إكشل (not إيغشل), فاينل (not فينيل).
 * Two different names left inside one product stop the import.
 */
function unifyNames() {
  const order = new Map(raw.categories.map((c) => [c.id, c.sortOrder]));
  const ar = (t) => t.replace(/لوكسي?س(?![ا-ي])/g, "لوكسيز").replace(/إيغشل/g, "إكشل").replace(/فينيل/g, "فاينل");
  for (const p of raw.products) {
    const fix = fixes[p.id];
    if (fix?.name) for (const v of p.variants) v.name = fix.name;
    if (fix?.categoryIds) {
      p.categoryIds = [...fix.categoryIds].sort((a, b) => order.get(a) - order.get(b));
      p.categoryId = p.categoryIds[0];
    }
    const names = [...new Set(p.variants.filter((v) => v.name).map((v) => JSON.stringify(v.name)))];
    if (names.length > 1) throw new Error(`Different pack names inside ${p.id}: ${names.join(" / ")}`);
    const name = names.length ? JSON.parse(names[0]) : p.name;
    p.name = { ar: ar(name.ar), en: name.en };
    for (const v of p.variants) if (names.length) v.name = p.name;
    if (p.description) p.description = { ...p.description, ar: ar(p.description.ar) };
  }
}

function applyPatch(patch) {
  const where = new Map();
  for (const p of raw.products) for (const v of p.variants) where.set(v.id, p);
  const find = (id) => { const p = where.get(id); const v = p?.variants.find((x) => x.id === id); if (!v) throw new Error(`Patch: unknown variant ${id}`); return { p, v }; };
  const recs = new Map();

  for (const u of patch.updates) {
    const { p, v } = find(u.variantId);
    if (p.id !== u.existingProductId || v.filename !== u.filename) throw new Error(`Patch: ${u.variantId} does not match ${u.existingProductId}/${u.filename}`);
    if (!["kg", "L"].includes(u.unit) || !(u.quantity > 0)) throw new Error(`Patch: bad quantity for ${u.variantId}`);
    Object.assign(v, { quantity: u.quantity, unit: u.unit, quantityStatus: u.quantityStatus, displayLabel: u.displayLabel });
    if (u.name) v.name = u.name;
    delete v.internalMarketEstimate;
    if (u.colorOptions) v.colors = u.colorOptions;
    if (u.colorAvailability === "multiple_colors_supplier_unspecified") v.colorsNote = "multiple";
    if (u.categoryRecommendation) recs.set(v.id, u.categoryRecommendation);
  }

  for (const g of patch.suggestedGrouping) {
    const from = find(g.variantIds[0]).p;
    const variants = g.variantIds.map((id) => { const { p, v } = find(id); p.variants = p.variants.filter((x) => x !== v); return v; });
    const fix = fixes[g.suggestedProductId];
    if (!fix) throw new Error(`Patch: no copy for split product ${g.suggestedProductId}`);
    raw.products.splice(raw.products.indexOf(from) + 1, 0, {
      ...from, id: g.suggestedProductId, slug: g.suggestedProductId, name: g.name, familyId: "luxses-bitumen",
      description: fix.description, howToUse: fix.howToUse, defaultVariantId: variants[0].id, variants,
      contentStatus: "whatsapp_name_and_weight_only_pending_tds_sds",
    });
    for (const v of variants) where.set(v.id, raw.products[raw.products.indexOf(from) + 1]);
    from.familyId = "luxses-bitumen";
  }
  // A pack the client places in another product (same size line); emptied products disappear.
  for (const m of patch.moveVariants ?? []) {
    const { p, v } = find(m.variantId);
    const to = raw.products.find((x) => x.id === m.toProductId);
    if (p.id !== m.fromProductId || !to) throw new Error(`Patch: cannot move ${m.variantId} to ${m.toProductId}`);
    p.variants = p.variants.filter((x) => x !== v);
    delete v.name; // it takes the name of its new product
    to.variants.push(v);
    where.set(v.id, to);
    const known = to.variants.every((x) => x.quantity && x.unit === to.variants[0].unit);
    if (known) to.variants.sort((x, y) => x.quantity - y.quantity);
  }
  raw.products = raw.products.filter((p) => p.variants.length);

  const order = new Map(raw.categories.map((c) => [c.id, c.sortOrder]));
  for (const p of raw.products) {
    if (!p.variants.some((v) => v.id === p.defaultVariantId)) p.defaultVariantId = p.variants[0].id;
    // One confirmed name for every pack of the product → it becomes the product's title.
    const names = p.variants.map((v) => v.name && `${v.name.ar}|${v.name.en}`);
    if (names.every((n) => n && n === names[0])) p.name = p.variants[0].name;
    // Category advice applies only when it covers every pack of the product.
    const r = p.variants.map((v) => recs.get(v.id));
    if (r.every(Boolean)) {
      p.categoryIds = [...new Set(r.flat())].sort((a, b) => order.get(a) - order.get(b));
      if (!p.categoryIds.includes(p.categoryId)) p.categoryId = p.categoryIds[0];
    }
    const fix = fixes[p.id];
    if (fix) Object.assign(p, pick(fix, ["description", "howToUse"]));
  }
}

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

const ids = raw.products.flatMap((p) => p.variants.map((v) => v.id));
if (new Set(ids).size !== ids.length) throw new Error("Duplicate pack id");
if (new Set(raw.products.map((p) => p.slug)).size !== raw.products.length) throw new Error("Duplicate product slug");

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
      ...pick(v, ["id", "assetId", "filename", "image", "visualSize", "packaging", "quantity", "unit", "quantityStatus", "displayLabel", "name", "colors", "colorsNote", "shade"]),
      box: await box(file),
    });
  }
  // the product's full story (profiles-*.json): its short description becomes the lede, its steps the guide
  const story = profiles[p.id];
  if (!story) throw new Error(`No profile for ${p.id}`);
  products.push({
    ...pick(p, ["id", "slug", "brand", "categoryId", "categoryIds", "familyId", "subcategory", "name", "finish", "labelCode", "defaultVariantId", "contentStatus", "classificationStatus"]),
    description: story.summary,
    about: story.about, features: story.features, uses: story.uses, howToUse: story.howToUse, tip: story.tip,
    variants,
  });
}

const pngs = fs.readdirSync(media).filter((f) => f.endsWith(".png"));
const unused = pngs.filter((f) => !seen.has(f));
if (unused.length) throw new Error(`Images without a variant: ${unused.join(", ")}`);

/**
 * Each brand's signal colour, read from its own pack artwork (never chosen by hand): the dominant hue among
 * the strongly saturated pixels of all its packs, averaged within that hue. Used only to tint light and accents.
 */
async function brandColor(files) {
  const bins = Array.from({ length: 24 }, () => ({ n: 0, r: 0, g: 0, b: 0 }));
  for (const f of files) {
    const { data } = await sharp(f).resize(72, 72, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 220) continue;
      const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx ? (mx - mn) / mx : 0;
      if (s < 0.5 || mx < 0.3) continue;
      let h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4;
      h = ((h * 60) + 360) % 360;
      const bin = bins[Math.floor(h / 15)];
      bin.n++; bin.r += data[i]; bin.g += data[i + 1]; bin.b += data[i + 2];
    }
  }
  const top = bins.reduce((a, z) => (z.n > a.n ? z : a));
  const hex = (n) => Math.round(n / top.n).toString(16).padStart(2, "0");
  return `#${hex(top.r)}${hex(top.g)}${hex(top.b)}`;
}
const brandColors = {};
for (const b of raw.brands) {
  brandColors[b] = await brandColor(raw.products.filter((p) => p.brand === b).flatMap((p) => p.variants.map((v) => path.join(media, v.filename))));
}

const data = {
  schemaVersion: raw.schemaVersion,
  brandColors,
  contentNotice: raw.contentNotice,
  categories: [...raw.categories].sort((a, b) => a.sortOrder - b.sortOrder),
  brands: raw.brands,
  products,
};
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(data, null, 1) + "\n");
console.log(`${products.length} products, ${seen.size} packs, ${data.categories.length} categories, ${data.brands.length} brands → ${path.relative(root, out)}`);
