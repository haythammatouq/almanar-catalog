import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { locales } from "@/i18n/config";
import { asLocale } from "@/i18n/server";
import { collection as C } from "@/content/collection";
import { getCategory, getProduct, packImage, packLabel, packOf, products, relatedTo } from "@/data/collection";
import { ProductDetail } from "@/components/collection/ProductDetail";
import { ProductStory, ProductTip } from "@/components/collection/ProductStory";
import { PackCard } from "@/components/collection/PackCard";
import { href, routes } from "@/lib/paths";
import "@/components/collection/collection.css";

export function generateStaticParams() {
  return locales.flatMap((lang) => products.map((p) => ({ lang, slug: p.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/products/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const l = asLocale(lang);
  const p = getProduct(slug);
  if (!p) return {};
  const sizes = p.variants.map((v) => packLabel(v, l)).join(" · ");
  return {
    title: `${p.name[l]} · ${p.brand}`,
    description: `${p.description[l]} ${sizes}`,
    alternates: { canonical: `/${l}/products/${p.slug}`, languages: { ar: `/ar/products/${p.slug}`, en: `/en/products/${p.slug}` } },
    openGraph: { images: [{ url: packImage(packOf(p)).large, width: 1200, height: 1200 }] },
  };
}

export default async function ProductPage({ params }: PageProps<"/[lang]/products/[slug]">) {
  const { lang, slug } = await params;
  const l = asLocale(lang);
  const p = getProduct(slug);
  if (!p) notFound();
  const primary = getCategory(p.categoryId);
  const related = relatedTo(p);
  const linseed = p.id.startsWith("luxses-linseed-oil");

  return (
    <div className="cx cx--product">
      <div className="wrap">
        <ol className="crumbs pd__crumbs" aria-label={l === "ar" ? "مسار التنقل" : "Breadcrumb"}>
          <li><Link href={href(l, routes.products)}>{C.back[l]}</Link></li>
          {primary && <li><Link href={`${href(l, routes.products)}?cat=${primary.id}`}>{primary.name[l]}</Link></li>}
          <li aria-current="page">{p.name[l]}</li>
        </ol>

        <ProductDetail product={p} locale={l}>
          <dl className="pd__facts">
            <div><dt>{C.brand[l]}</dt><dd lang="en">{p.brand}</dd></div>
            <div>
              <dt>{C.inCategories[l]}</dt>
              <dd className="pd__cats">
                {p.categoryIds.map((id) => getCategory(id)).filter((c) => !!c).map((c) => (
                  <Link key={c.id} href={`${href(l, routes.products)}?cat=${c.id}`}>{c.name[l]}</Link>
                ))}
              </dd>
            </div>
          </dl>

          <ProductStory product={p} locale={l} idPrefix="pd" />
          <section className="pd__section" aria-labelledby="pd-use">
            <h2 className="pd__h" id="pd-use">{C.howToUse[l]}</h2>
            {p.howToUse[l].length ? (
              <>
                <ol className="pd__steps">
                  {p.howToUse[l].map((s, i) => <li key={i}>{s}</li>)}
                </ol>
                <p className="pd__fine">{C.manufacturerNote[l]}</p>
              </>
            ) : <p className="pd__fine">{C.noGuide[l]}</p>}
          </section>
          <ProductTip product={p} locale={l} />

          {linseed && (
            <aside className="pd__safety" aria-labelledby="pd-safety">
              <h2 id="pd-safety">{C.safety[l]}</h2>
              <p>{C.linseedSafety[l]}</p>
            </aside>
          )}
        </ProductDetail>
      </div>

      {related.length > 0 && (
        <section className="wrap pd__related" aria-labelledby="pd-related">
          <h2 id="pd-related" className="cx-kicker">{C.related[l]}</h2>
          <ul className="cx-grid" role="list">
            {related.map((r, i) => <li key={r.id}><PackCard product={r} locale={l} index={i} /></li>)}
          </ul>
        </section>
      )}
      <p className="wrap cx-notice">{C.notice[l]}</p>
    </div>
  );
}
