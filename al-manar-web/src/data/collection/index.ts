import raw from "./catalog.json";
import type { Locale } from "@/i18n/config";
import { asset } from "@/lib/asset";

/**
 * The client's product collection (bundle "Catalog 34 V2", imported by scripts/import-catalog.mjs).
 * plus the products added later (additions-*.json), with the sizes the supplier and the client confirmed
 * (2026-12-17) applied on import. catalog.json is the single source of truth; this module only adds typed
 * accessors and display helpers. Internal size estimates were stripped on import.
 */
export type L10n = { ar: string; en: string };
export type Box = { x: number; y: number; w: number; h: number };
export type Pack = {
  id: string;
  assetId: number;
  filename: string;
  image: string;
  visualSize: string;
  packaging: string;
  quantity: number | null;
  unit: string | null;
  quantityStatus: "confirmed_original_label" | "confirmed_whatsapp" | "needs_supplier_confirmation" | string;
  displayLabel: L10n;
  /** The supplier's name for this pack, when it differs from the product's title. */
  name?: L10n;
  /** Colours the supplier listed for this pack. */
  colors?: L10n[];
  /** "multiple": several colours, no list given. */
  colorsNote?: "multiple";
  /** The colour in the picture, when a product's packs differ by colour rather than size. */
  shade?: L10n;
  box: Box;
};
export type CollectionProduct = {
  id: string;
  slug: string;
  brand: string;
  categoryId: string;
  categoryIds: string[];
  familyId?: string;
  name: L10n;
  description: L10n;
  howToUse: { ar: string[]; en: string[] };
  /** the full story: paragraphs, key features, where to use it, an expert tip */
  about: { ar: string[]; en: string[] };
  features: { ar: string[]; en: string[] };
  uses: { ar: string[]; en: string[] };
  tip: L10n;
  finish?: string | null;
  labelCode?: string | null;
  defaultVariantId: string;
  variants: Pack[];
};
export type CollectionCategory = { id: string; name: L10n; sortOrder: number };

const data = raw as unknown as {
  contentNotice: L10n;
  categories: CollectionCategory[];
  brands: string[];
  brandColors: Record<string, string>;
  products: CollectionProduct[];
};

export const contentNotice = data.contentNotice;
export const categories = data.categories;
export const products = data.products;

/** Brands, largest range first (then by name), each with a URL-safe id. */
export const brands = data.brands
  .map((name) => ({ name, id: brandId(name), color: data.brandColors[name] ?? "#E9A23B", count: products.filter((p) => p.brand === name).length }))
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

/** The pack that stands for a brand: its largest pack (the 25 kg pail for every current brand), so the six stand side by side at one size. */
export function brandHero(name: string) {
  return products.filter((p) => p.brand === name).flatMap((p) => p.variants.map((v) => ({ p, v })))
    .sort((a, z) => packScale(z.v) - packScale(a.v) || (z.v.quantity ?? 0) - (a.v.quantity ?? 0))[0];
}

export function brandId(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export const getProduct = (slug: string) => products.find((p) => p.slug === slug);
export const getBrand = (id: string) => brands.find((b) => b.id === id);
/** The brand's signal colour, measured from its own pack artwork on import. */
export const brandColor = (name: string) => data.brandColors[name] ?? "#E9A23B";
/** Every pack with its product, for tools that work across the whole range. */
export const allPacks = products.flatMap((p) => p.variants.map((v) => ({ p, v })));
export const findPack = (id: string) => allPacks.find((x) => x.v.id === id);
export const getCategory = (id: string) => categories.find((c) => c.id === id);
export const packCount = products.reduce((n, p) => n + p.variants.length, 0);

/** The selected pack, falling back to the product's default when the id is absent or unknown. */
export function packOf(p: CollectionProduct, id?: string | null) {
  return p.variants.find((v) => v.id === id) ?? p.variants.find((v) => v.id === p.defaultVariantId) ?? p.variants[0];
}

/** Packs ordered from the smallest to the largest, for size lineups. */
export const packsBySize = (p: CollectionProduct) => [...p.variants].sort((a, b) => packScale(a) - packScale(b));

/** Where a confirmed size comes from: printed on the pack, or given by the company. */
export function sizeSource(v: Pack): "label" | "company" | null {
  if (v.quantity == null || !v.unit) return null;
  if (v.quantityStatus === "confirmed_original_label") return "label";
  if (v.quantityStatus === "confirmed_whatsapp") return "company";
  return null;
}
export const isConfirmed = (v: Pack) => sizeSource(v) !== null;

/** The pack's own name, or the product's. */
export const packName = (p: CollectionProduct, v: Pack, l: Locale) => v.name?.[l] ?? p.name[l];

/**
 * Relative on-screen height of a pack (1 = a large drum). Confirmed quantities (on the label or from the company)
 * order the tins; otherwise the packaging class from the catalog decides. This is a visual comparison of
 * pack shapes only, never a stated capacity.
 */
export function packScale(v: Pack): number {
  if (v.packaging === "plastic_tub") return 0.58; // the low, wide 1 kg KM tubs: shown a little larger at the client's request (2026-12-29)
  if (isConfirmed(v)) {
    const q = v.unit === "mL" ? v.quantity! / 1000 : v.quantity!;
    if (q <= 0.6) return 0.56;
    if (q <= 1) return 0.64;
    if (q <= 6) return v.unit === "kg" ? 0.84 : 0.8;
    if (q <= 12) return 0.88;
    if (q <= 16) return 0.94;
    if (q <= 20) return 0.97;
    return 1;
  }
  const tin = v.packaging.includes("metal");
  switch (v.visualSize) {
    case "small": return tin ? 0.62 : 0.66;
    case "medium": return tin ? 0.8 : 0.82;
    case "metal": return 0.8;
    case "large-wide": return 0.94;
    case "large-tall": return 1;
    case "large": return tin ? 0.84 : 1;
    default: return 0.8;
  }
}

/** Size class used by the filter: small packs, gallons and tins, drums and large pails. */
export type SizeClass = "small" | "medium" | "large";
export const sizeClass = (v: Pack): SizeClass => {
  const s = packScale(v);
  return s < 0.7 ? "small" : s < 0.9 ? "medium" : "large";
};

/** The pack's label: its size, with the colour when the product's packs differ by colour. */
export const packLabel = (v: Pack, l: Locale) => (v.shade ? `${sizeLabel(v, l)} · ${v.shade[l]}` : sizeLabel(v, l));

/** The size alone: the printed quantity when confirmed, otherwise the descriptive packaging option. */
export function sizeLabel(v: Pack, l: Locale) {
  if (isConfirmed(v)) {
    const unit = { L: { ar: "لتر", en: "L" }, mL: { ar: "مل", en: "mL" }, kg: { ar: "كغم", en: "kg" } }[v.unit as "L" | "mL" | "kg"];
    if (unit) return `${new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(v.quantity!)} ${unit[l]}`;
  }
  return v.displayLabel[l];
}

/** Image URLs for a pack: WebP copies for display, the untouched PNG as the master. */
export function packImage(v: Pack) {
  const base = v.filename.replace(/\.png$/, "");
  return {
    small: asset(`/media/products/w480/${base}.webp`),
    large: asset(`/media/products/w1200/${base}.webp`),
    master: asset(`/media/${v.image}`),
  };
}

/** Text searched for a product, in both languages. */
export function searchText(p: CollectionProduct) {
  return [
    // earlier Arabic spellings of Luxses still find it
    p.name.ar, p.name.en, p.brand, p.brand === "Luxses" ? "لوكسيز لوكسيس لوكسس" : "", p.description.ar, p.description.en, ...p.features.ar, ...p.features.en, ...p.uses.ar, ...p.uses.en, p.labelCode, p.finish,
    ...p.categoryIds.flatMap((id) => { const c = getCategory(id); return c ? [c.name.ar, c.name.en] : []; }),
    ...p.variants.flatMap((v) => [
      v.displayLabel.ar, v.displayLabel.en, isConfirmed(v) ? `${v.quantity} ${v.unit}` : "",
      v.name?.ar, v.name?.en, v.shade?.ar, v.shade?.en, ...(v.colors ?? []).flatMap((c) => [c.ar, c.en]),
    ]),
  ].filter(Boolean).join(" ");
}

/** Other products of the same family first, then the same brand and primary category. */
export function relatedTo(p: CollectionProduct, n = 4) {
  const score = (x: CollectionProduct) =>
    (p.familyId && x.familyId === p.familyId ? 4 : 0) + (x.categoryId === p.categoryId ? 2 : 0) + (x.brand === p.brand ? 1 : 0);
  return products.filter((x) => x.id !== p.id).map((x) => [x, score(x)] as const).filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1]).slice(0, n).map(([x]) => x);
}
