import type { Metadata } from "next";
import Link from "next/link";
import { asLocale } from "@/i18n/server";
import { href, routes } from "@/lib/paths";
import { collection as C } from "@/content/collection";
import { brands, categories, packCount, packLabel, packName, packScale, products } from "@/data/collection";
import { CollectionBrowser } from "@/components/collection/CollectionBrowser";
import { PackFigure } from "@/components/collection/PackFigure";
import "@/components/collection/collection.css";

export async function generateMetadata({ params }: PageProps<"/[lang]/products">): Promise<Metadata> {
  const { lang } = await params;
  const l = asLocale(lang);
  return {
    title: C.eyebrow[l],
    description: C.intro[l],
    alternates: { canonical: `/${l}/products`, languages: { ar: "/ar/products", en: "/en/products" } },
  };
}

/** The hero "size ladder": real packs from the smallest tin to the largest drum, each at relative scale. */
const LADDER = ["am-03", "am-02", "am-04", "am-05", "am-07", "am-18", "am-25", "am-24"];
function ladder() {
  return LADDER.flatMap((id) => {
    const p = products.find((x) => x.variants.some((v) => v.id === id));
    return p ? [{ p, v: p.variants.find((v) => v.id === id)! }] : [];
  });
}

export default async function ProductsPage({ params }: PageProps<"/[lang]/products">) {
  const { lang } = await params;
  const l = asLocale(lang);
  const fmt = (n: number) => new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(n);
  const stats = [
    [products.length, C.stats.products[l]],
    [packCount, C.stats.packs[l]],
    [brands.length, C.stats.brands[l]],
    [categories.length, C.stats.categories[l]],
  ] as const;

  return (
    <div className="cx">
      <header className="cx-hero">
        <div className="wrap cx-hero__in">
          <div className="cx-hero__text">
            <p className="v-label"><span aria-hidden="true">{fmt(packCount)}</span>{C.eyebrow[l]}</p>
            <h1 className="cx-hero__title">{C.title[l]}</h1>
            <p className="cx-hero__intro">{C.intro[l]}</p>
            <dl className="cx-stats">
              {stats.map(([n, k]) => (
                <div key={k}><dt>{k}</dt><dd>{fmt(n)}</dd></div>
              ))}
            </dl>
          </div>
          </div>
        <ol className="wrap cx-ladder" aria-label={C.lineup[l]}>
          {ladder().map(({ p, v }, i) => (
            <li className="cx-ladder__step" key={v.id} style={{ "--k": i, "--s": packScale(v), "--bw": v.box.w, "--bh": v.box.h } as React.CSSProperties}>
              <Link href={`${href(l, routes.products)}/${p.slug}?v=${v.id}`} className="cx-ladder__link">
                <span className="cx-ladder__fig"><PackFigure product={p} pack={v} locale={l} className="is-on" size="large" sizes="(max-width: 899px) 160px, 300px" priority /></span>
                <span className="cx-ladder__label">{packLabel(v, l)}</span>
                <span className="cx-ladder__name">{packName(p, v, l)}</span>
              </Link>
            </li>
          ))}
        </ol>
        <span className="cx-ladder__floor" aria-hidden="true" />
      </header>

      <CollectionBrowser locale={l} />

      <p className="wrap cx-notice">{C.notice[l]}</p>
    </div>
  );
}
