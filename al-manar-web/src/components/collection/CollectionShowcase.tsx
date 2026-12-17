import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { collection as C } from "@/content/collection";
import { brandId, brands, packCount, products } from "@/data/collection";
import { href, routes } from "@/lib/paths";
import { PackCard } from "./PackCard";
import "./collection.css";

/**
 * Homepage chapter 07: the widest range of each brand as a lit card, then the way into the full catalog.
 * Each brand name opens the catalog filtered to that brand.
 */
export function CollectionShowcase({ locale: l }: { locale: Locale }) {
  const fmt = (n: number) => new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(n);
  const picks = brands.map((b) => products.filter((p) => p.brand === b.name).sort((a, z) => z.variants.length - a.variants.length)[0]);
  return (
    <div className="cx-show">
      <ul className="cx-show__brands" role="list">
        {brands.map((b) => (
          <li key={b.id}>
            <Link href={`${href(l, routes.products)}?brand=${brandId(b.name)}`} lang="en">{b.name}</Link>
          </li>
        ))}
      </ul>
      <ul className="cx-grid cx-show__grid" role="list">
        {picks.map((p, i) => <li key={p.id}><PackCard product={p} locale={l} index={i} /></li>)}
      </ul>
      <div className="cx-show__foot">
        <p>{fmt(products.length)} {C.stats.products[l]} · {fmt(packCount)} {C.stats.packs[l]} · {fmt(brands.length)} {C.stats.brands[l]}</p>
        <Link className="btn btn--ink" href={href(l, routes.products)}>{C.showcase.cta[l]}</Link>
      </div>
    </div>
  );
}
