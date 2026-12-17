import type { Metadata } from "next";
import Link from "next/link";
import { asLocale } from "@/i18n/server";
import { href, routes } from "@/lib/paths";
import { collection as C } from "@/content/collection";
import { brands, categories, packCount, packLabel, packName, packScale, products } from "@/data/collection";
import { CollectionBrowser } from "@/components/collection/CollectionBrowser";
import { PackFigure } from "@/components/collection/PackFigure";
import { BrushTitle } from "@/components/collection/fx/BrushTitle";
import { PaintIntro } from "@/components/collection/fx/PaintIntro";
import { FlyLink } from "@/components/collection/fx/FlyLink";
import { SizeScale } from "@/components/collection/SizeScale";
import { RoomGuide } from "@/components/collection/RoomGuide";
import { asset } from "@/lib/asset";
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
            <BrushTitle as="h1" className="cx-hero__title" delay={300}>{C.title[l]}</BrushTitle>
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
              <FlyLink pack={v.id} href={`${href(l, routes.products)}/${p.slug}?v=${v.id}`} className="cx-ladder__link">
                <span className="cx-ladder__fig"><PackFigure product={p} pack={v} locale={l} className="is-on" size="large" sizes="(max-width: 899px) 160px, 300px" priority /></span>
                <span className="cx-ladder__label">{packLabel(v, l)}</span>
                <span className="cx-ladder__name">{packName(p, v, l)}</span>
              </FlyLink>
            </li>
          ))}
        </ol>
        <span className="cx-ladder__floor" aria-hidden="true" />
      </header>

      <nav className="wrap cx-tools" aria-labelledby="cx-tools-title">
        <h2 id="cx-tools-title" className="cx-kicker">{C.tools.kicker[l]}</h2>
        <ul role="list">
          {([
            [`${href(l, routes.products)}/warehouse`, C.tools.warehouse, C.tools.warehouseNote, "aisle"],
            ["#scale", C.tools.scale, C.tools.scaleNote, "scale"],
            ["#guide", C.tools.guide, C.tools.guideNote, "house"],
            [asset(`/catalog/al-manar-catalog-${l}.pdf`), C.tools.pdf, C.tools.pdfNote, "book"],
          ] as const).map(([to, t, n, icon], i) => {
            const inner = (
              <>
                <span className="cx-tool__n" aria-hidden="true">{fmt(i + 1).padStart(2, l === "ar" ? "٠" : "0")}</span>
                <span className="cx-tool__icon" aria-hidden="true"><i /><i /><i /></span>
                <strong>{t[l]}</strong>
                <span>{n[l]}</span>
              </>
            );
            return (
              <li key={icon}>
                {icon === "aisle" ? <Link href={to} className={`cx-tool cx-tool--${icon}`}>{inner}</Link>
                  : icon === "book" ? <a href={to} className={`cx-tool cx-tool--${icon}`} download>{inner}</a>
                  : <a href={to} className={`cx-tool cx-tool--${icon}`}>{inner}</a>}
              </li>
            );
          })}
        </ul>
      </nav>

      <SizeScale locale={l} />

      <RoomGuide locale={l} base={href(l, routes.products)} />

      <CollectionBrowser locale={l} />
      <PaintIntro label={C.eyebrow[l]} />

      <p className="wrap cx-notice">{C.notice[l]}</p>
    </div>
  );
}
