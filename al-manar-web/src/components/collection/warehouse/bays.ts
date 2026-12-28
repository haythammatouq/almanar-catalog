import type { Locale } from "@/i18n/config";
import { allPacks, brands, isConfirmed, packImage, packLabel, packName, packScale, products, sizeLabel } from "@/data/collection";
import type { WareBay } from "./warehouseScene";

/** The warehouse bays: one per brand, every pack of the brand, smallest first. */
export function warehouseBays(l: Locale): WareBay[] {
  const base = `/${l}/products`;
  return brands.map((b) => ({
    brand: b.name,
    color: b.color,
    packs: products.filter((p) => p.brand === b.name)
      .flatMap((p) => p.variants.map((v) => ({ p, v })))
      .sort((a, z) => packScale(a.v) - packScale(z.v))
      .map(({ p, v }) => ({
        id: v.id, brand: p.brand, image: packImage(v).small, large: packImage(v).large, box: v.box, scale: packScale(v),
        label: packLabel(v, l), name: packName(p, v, l), href: `${base}/${p.slug}${v.id !== p.defaultVariantId ? `?v=${v.id}` : ""}`,
      })),
  }));
}

export type WareStop = { key: string; label: string; ids: string[] };

/** Every confirmed size, smallest first (kg and L side by side, never converted), with its packs. */
export function sizeStops(l: Locale): WareStop[] {
  const m = new Map<string, { q: number; unit: string; label: string; ids: string[] }>();
  for (const x of allPacks) {
    if (!isConfirmed(x.v)) continue;
    const key = `${x.v.quantity} ${x.v.unit}`;
    const q = x.v.unit === "mL" ? x.v.quantity! / 1000 : x.v.quantity!;
    if (!m.has(key)) m.set(key, { q, unit: x.v.unit!, label: sizeLabel(x.v, l), ids: [] });
    m.get(key)!.ids.push(x.v.id);
  }
  return [...m.entries()].sort(([, a], [, z]) => a.q - z.q || a.unit.localeCompare(z.unit)).map(([key, s]) => ({ key, label: s.label, ids: s.ids }));
}
