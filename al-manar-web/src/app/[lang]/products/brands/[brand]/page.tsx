import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asLocale } from "@/i18n/server";
import { locales } from "@/i18n/config";
import { href, routes } from "@/lib/paths";
import { collection as C } from "@/content/collection";
import { brands, getBrand, getCategory, packImage, packLabel, packName, packOf, packScale, products } from "@/data/collection";
import { PackCard } from "@/components/collection/PackCard";
import { PackFigure } from "@/components/collection/PackFigure";
import { BrushTitle } from "@/components/collection/fx/BrushTitle";
import { FlyLink } from "@/components/collection/fx/FlyLink";
import { Shelf } from "@/components/collection/Shelf";

export function generateStaticParams() {
  return locales.flatMap((lang) => brands.map((b) => ({ lang, brand: b.id })));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; brand: string }> }): Promise<Metadata> {
  const { lang, brand } = await params;
  const l = asLocale(lang);
  const b = getBrand(brand);
  if (!b) return {};
  const first = products.find((p) => p.brand === b.name)!;
  return {
    title: `${b.name} · ${C.wall.kicker[l]}`,
    description: `${C.wall.kicker[l]}: ${b.name}. ${products.filter((p) => p.brand === b.name).map((p) => p.name[l]).join(" · ")}`,
    alternates: { canonical: `/${l}/products/brands/${b.id}`, languages: { ar: `/ar/products/brands/${b.id}`, en: `/en/products/brands/${b.id}` } },
    openGraph: { images: [{ url: packImage(packOf(first)).large, width: 1200, height: 1200 }] },
  };
}

/**
 * A brand's wall: the page takes the brand's colour (measured from its own packs), its name is written by
 * the brush, and every pack it makes stands on one long lit shelf at relative scale, smallest to largest.
 */
export default async function BrandWall({ params }: { params: Promise<{ lang: string; brand: string }> }) {
  const { lang, brand } = await params;
  const l = asLocale(lang);
  const b = getBrand(brand);
  if (!b) notFound();
  const ps = products.filter((p) => p.brand === b.name);
  const packs = ps.flatMap((p) => p.variants.map((v) => ({ p, v }))).sort((a, z) => packScale(a.v) - packScale(z.v));
  const cats = [...new Set(ps.flatMap((p) => p.categoryIds))].map(getCategory).filter((c) => !!c).sort((a, z) => a.sortOrder - z.sortOrder);
  const fmt = (n: number) => new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(n);
  const base = href(l, routes.products);

  return (
    <div className="cx bw" style={{ "--tint": b.color, "--brush-color": `color-mix(in oklab, ${b.color} 70%, white)` } as React.CSSProperties}>
      <header className="bw-hero">
        <span className="bw-hero__glow" aria-hidden="true" />
        <div className="wrap bw-hero__in">
          <ol className="crumbs pd__crumbs" aria-label={l === "ar" ? "مسار التنقل" : "Breadcrumb"}>
            <li><Link href={base}>{C.back[l]}</Link></li>
            <li aria-current="page" lang="en">{b.name}</li>
          </ol>
          <p className="cx-kicker">{C.wall.kicker[l]}</p>
          <BrushTitle as="h1" className="bw-hero__name" lang="en" delay={200}>{b.name}</BrushTitle>
          <p className="bw-hero__meta">
            {fmt(ps.length)} {C.brandProducts[l]} · {fmt(packs.length)} {C.brandPacks[l]}
          </p>
          <p className="bw-hero__cats">
            <span>{C.wall.listedIn[l]}</span>
            {cats.map((c) => <Link key={c.id} href={`${base}?brand=${b.id}&cat=${c.id}`}>{c.name[l]}</Link>)}
          </p>
        </div>
      </header>

      <section className="bw-shelf" aria-labelledby="bw-shelf-title">
        <div className="wrap bw-shelf__head">
          <h2 id="bw-shelf-title" className="cx-kicker">{C.wall.shelf[l]}</h2>
          <p className="bw-shelf__hint" aria-hidden="true">{C.wall.shelfHint[l]}</p>
        </div>
        <Shelf>
          {packs.map(({ p, v }, i) => (
            <li key={v.id} className="bw-shelf__item" style={{ "--k": i, "--s": packScale(v), "--bw": v.box.w, "--bh": v.box.h } as React.CSSProperties}>
              <FlyLink pack={v.id} href={`${base}/${p.slug}${v.id !== p.defaultVariantId ? `?v=${v.id}` : ""}`} className="bw-shelf__link">
                <span className="cx-ladder__fig"><PackFigure product={p} pack={v} locale={l} className="is-on" size="large" sizes="(max-width: 899px) 180px, 320px" /></span>
                <span className="cx-ladder__label">{packLabel(v, l)}</span>
                <span className="cx-ladder__name">{packName(p, v, l)}</span>
              </FlyLink>
            </li>
          ))}
        </Shelf>
      </section>

      <section className="wrap bw-products" aria-labelledby="bw-products-title">
        <h2 id="bw-products-title" className="cx-kicker">{C.wall.products[l]}</h2>
        <ul className="cx-grid" role="list">
          {ps.map((p, i) => <li key={p.id}><PackCard product={p} locale={l} index={i} /></li>)}
        </ul>
      </section>

      <nav className="wrap bw-others" aria-labelledby="bw-others-title">
        <h2 id="bw-others-title" className="cx-kicker">{C.wall.others[l]}</h2>
        <ul role="list">
          {brands.filter((x) => x.id !== b.id).map((x) => (
            <li key={x.id}>
              <Link href={`${base}/brands/${x.id}`} style={{ "--tint": x.color } as React.CSSProperties} lang="en">
                <span className="bw-others__dot" aria-hidden="true" />{x.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
