import type { CSSProperties } from "react";
import type { Locale } from "@/i18n/config";
import { collection as C } from "@/content/collection";
import { brandHero, brandId, brands, categories, packCount, packScale, products } from "@/data/collection";
import { asset } from "@/lib/asset";
import { CollectionBrowser } from "../CollectionBrowser";
import { PackFigure } from "../PackFigure";
import { RoomGuide } from "../RoomGuide";
import { BrandLink } from "../BrandLink";
import { BrushTitle } from "../fx/BrushTitle";
import { Warehouse } from "../warehouse/Warehouse";
import { sizeStops, warehouseBays } from "../warehouse/bays";


/**
 * The whole catalog inside the homepage (chapter 07), in this order: our brands (their number and the
 * 25 kg pail of each), the catalog tools, the 3D warehouse with its brand filter and size scale, then the
 * search-and-filter catalog right after it, and the room guide (the 3D house) last. Every product opens in the popup on this page; nothing
 * here leads to another page except the PDF download.
 */
export function HomeCatalog({ locale: l }: { locale: Locale }) {
  const fmt = (n: number) => new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(n);
  const base = `/${l}/products`;
  // every brand by its largest pack (the 25 kg pail), side by side at one size; a click opens the brand's popup
  const front = brands.map((b) => ({ b, ...brandHero(b.name) }));
  const count = (name: string) => products.filter((p) => p.brand === name).length;

  return (
    <div className="cx cx--home">
      <div className="wrap cx-we">
        <p className="cx-we__k">{C.showcase.weHave[l]}</p>
        <p className="cx-we__n"><span>{fmt(brands.length)}</span> {C.showcase.brandsWord[l]}</p>
        <p className="cx-we__line">{fmt(products.length)} {C.stats.products[l]} · {fmt(packCount)} {C.stats.packs[l]} · {fmt(categories.length)} {C.stats.categories[l]}</p>
      </div>

      <ol className="wrap cx-front" aria-label={C.showcase.front[l]} style={{ "--n": brands.length } as CSSProperties}>
        {front.map(({ b, p, v }, i) => (
          <li className="cx-front__step" key={b.id} style={{ "--k": i, "--s": packScale(v), "--bw": v.box.w, "--bh": v.box.h, "--tint": b.color } as CSSProperties}>
            <BrandLink id={brandId(b.name)} href={`${base}/brands/${b.id}`} className="cx-ladder__link">
              <span className="cx-ladder__fig"><PackFigure product={p} pack={v} locale={l} className="is-on" size="large" sizes="(max-width: 899px) 30vw, 220px" /></span>
              <span className="cx-front__brand" lang="en">{b.name}</span>
              <span className="cx-ladder__name">{fmt(count(b.name))} {C.brandProducts[l]}</span>
            </BrandLink>
          </li>
        ))}
      </ol>

      <nav className="wrap cx-tools" aria-labelledby="cx-tools-title">
        <h2 id="cx-tools-title" className="cx-kicker">{C.tools.kicker[l]}</h2>
        <ul role="list">
          {([
            ["#warehouse", C.tools.warehouse, C.tools.warehouseNote, "aisle"],
            ["#warehouse", C.tools.scale, C.tools.scaleNote, "scale"],
            ["#guide", C.tools.guide, C.tools.guideNote, "house"],
            [asset(`/catalog/al-manar-catalog-${l}.pdf`), C.tools.pdf, C.tools.pdfNote, "book"],
          ] as const).map(([to, t, n, icon], i) => (
            <li key={icon}>
              <a href={to} className={`cx-tool cx-tool--${icon}`} {...(icon === "book" ? { download: true } : {})}>
                <span className="cx-tool__n" aria-hidden="true">{fmt(i + 1).padStart(2, l === "ar" ? "٠" : "0")}</span>
                <span className="cx-tool__icon" aria-hidden="true"><i /><i /><i /></span>
                <strong>{t[l]}</strong>
                <span>{n[l]}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <section id="warehouse" className="wh-home" aria-labelledby="wh-title">
        <header className="wrap wh-head">
          <p className="cx-kicker">{C.warehouse.kicker[l]}</p>
          <BrushTitle as="h2" id="wh-title" className="wh-head__title">{C.warehouse.title[l]}</BrushTitle>
          <p className="wh-head__intro">{C.warehouse.intro[l]}</p>
        </header>
        <Warehouse bays={warehouseBays(l)} stops={sizeStops(l)} copy={wareCopy(l)} />
      </section>

      {/* its own box, so the sticky search bar stops at the end of the catalog */}
      <div id="browse" className="cx-home-browse"><CollectionBrowser locale={l} plates={false} /></div>
      <p className="wrap cx-notice">{C.notice[l]}</p>

      <RoomGuide locale={l} base={base} />
    </div>
  );
}

export const wareCopy = (l: Locale) => ({
  hint: C.warehouse.hint[l], loading: C.warehouse.loading[l], open: C.warehouse.open[l], shelf: C.warehouse.shelf[l], of: C.warehouse.of[l],
  packs: C.brandPacks[l], locale: l, filter: C.warehouse.filter[l], all: C.warehouse.all[l], size: C.warehouse.size[l],
  allSizes: C.warehouse.allSizes[l], back: C.warehouse.back[l],
});
