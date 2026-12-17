import type { Metadata } from "next";
import Link from "next/link";
import { asLocale } from "@/i18n/server";
import { href, routes } from "@/lib/paths";
import { collection as C } from "@/content/collection";
import { brands, packImage, packLabel, packName, packScale, products } from "@/data/collection";
import { PackFigure } from "@/components/collection/PackFigure";
import { Shelf } from "@/components/collection/Shelf";
import { FlyLink } from "@/components/collection/fx/FlyLink";
import { BrushTitle } from "@/components/collection/fx/BrushTitle";
import { Warehouse } from "@/components/collection/warehouse/Warehouse";
import { sizeStops } from "@/components/collection/warehouse/bays";
import { wareCopy } from "@/components/collection/home/HomeCatalog";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const l = asLocale(lang);
  return {
    title: C.warehouse.kicker[l],
    description: C.warehouse.intro[l],
    alternates: { canonical: `/${l}/products/warehouse`, languages: { ar: "/ar/products/warehouse", en: "/en/products/warehouse" } },
  };
}

export default async function WarehousePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const l = asLocale(lang);
  const base = href(l, routes.products);
  const shelves = brands.map((b) => ({
    b,
    packs: products.filter((p) => p.brand === b.name).flatMap((p) => p.variants.map((v) => ({ p, v }))).sort((a, z) => packScale(a.v) - packScale(z.v)),
  }));
  const bays = shelves.map(({ b, packs }) => ({
    brand: b.name,
    color: b.color,
    packs: packs.map(({ p, v }) => ({
      id: v.id, brand: p.brand, image: packImage(v).small, large: packImage(v).large, box: v.box, scale: packScale(v),
      label: packLabel(v, l), name: packName(p, v, l), href: `${base}/${p.slug}${v.id !== p.defaultVariantId ? `?v=${v.id}` : ""}`,
    })),
  }));

  return (
    <div className="cx wh-page">
      <header className="wrap wh-head">
        <ol className="crumbs pd__crumbs" aria-label={l === "ar" ? "مسار التنقل" : "Breadcrumb"}>
          <li><Link href={base}>{C.back[l]}</Link></li>
          <li aria-current="page">{C.warehouse.kicker[l]}</li>
        </ol>
        <p className="cx-kicker">{C.warehouse.kicker[l]}</p>
        <BrushTitle as="h1" className="wh-head__title">{C.warehouse.title[l]}</BrushTitle>
        <p className="wh-head__intro">{C.warehouse.intro[l]}</p>
      </header>

      <Warehouse bays={bays} stops={sizeStops(l)} copy={wareCopy(l)} />

      <section className="wh-list" aria-labelledby="wh-list-title">
        <h2 id="wh-list-title" className="wrap cx-kicker">{C.warehouse.list[l]}</h2>
        {shelves.map(({ b, packs }) => (
          <div key={b.id} className="wh-list__bay" style={{ "--tint": b.color } as React.CSSProperties}>
            <h3 className="wrap" lang="en"><Link href={`${base}/brands/${b.id}`}>{b.name}</Link></h3>
            <Shelf>
              {packs.map(({ p, v }, i) => (
                <li key={v.id} className="bw-shelf__item" style={{ "--k": i, "--s": packScale(v), "--bw": v.box.w, "--bh": v.box.h } as React.CSSProperties}>
                  <FlyLink pack={v.id} href={`${base}/${p.slug}${v.id !== p.defaultVariantId ? `?v=${v.id}` : ""}`} className="bw-shelf__link">
                    <span className="cx-ladder__fig"><PackFigure product={p} pack={v} locale={l} className="is-on" sizes="200px" /></span>
                    <span className="cx-ladder__label">{packLabel(v, l)}</span>
                    <span className="cx-ladder__name">{packName(p, v, l)}</span>
                  </FlyLink>
                </li>
              ))}
            </Shelf>
          </div>
        ))}
      </section>
    </div>
  );
}
