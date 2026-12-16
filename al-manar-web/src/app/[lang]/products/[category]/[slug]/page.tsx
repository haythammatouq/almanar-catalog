import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brand } from "@/config/brand";
import { locales } from "@/i18n/config";
import { asLocale } from "@/i18n/server";
import { ui } from "@/content/ui";
import { getCategoryById, getProduct, getProducts, getRelated } from "@/data/repository";
import { ProductCard } from "@/components/catalog/ProductCard";
import { ProductGallery } from "@/components/catalog/ProductGallery";
import { VariantInquiry } from "@/components/catalog/VariantInquiry";
import { href, routes } from "@/lib/paths";

export function generateStaticParams() {
  const ps = getProducts();
  const rows = ps.length
    ? ps.map((p) => ({ category: getCategoryById(p.categoryId)?.slug ?? "all", slug: p.slug }))
    : [{ category: "_", slug: "_" }];
  return locales.flatMap((lang) => rows.map((r) => ({ lang, ...r })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/products/[category]/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const p = getProduct(slug);
  const l = asLocale(lang);
  if (!p) return {};
  return {
    title: p.seo?.title?.[l] ?? p.name[l],
    description: p.seo?.description?.[l] ?? p.short?.[l],
    robots: p.status === "published" ? undefined : { index: false, follow: false },
  };
}

export default async function ProductPage({ params }: PageProps<"/[lang]/products/[category]/[slug]">) {
  const { lang, slug, category } = await params;
  const l = asLocale(lang);
  const p = getProduct(slug);
  if (!p) notFound();
  const c = getCategoryById(p.categoryId);
  if (c && c.slug !== category && category !== "all") notFound();
  const related = getRelated(p);
  const images = [...(p.image ? [p.image] : []), ...p.gallery.filter((g) => g.src !== p.image?.src)];

  // Product structured data: only for real published products, never offers/prices/ratings.
  const jsonLd = p.status === "published" ? {
    "@context": "https://schema.org", "@type": "Product", name: p.name[l], description: p.short?.[l],
    brand: { "@type": "Organization", name: brand.name[l] }, sku: p.sku, image: images.map((i) => i.src),
  } : null;

  return (
    <>
      <div className="wrap" style={{ paddingTop: "7.5rem" }}>
        <ol className="crumbs" aria-label={l === "ar" ? "مسار التنقل" : "Breadcrumb"}>
          <li><Link href={href(l, routes.products)}>{ui.catalog.title[l]}</Link></li>
          {c && <li><Link href={href(l, `/products/${c.slug}`)}>{c.name[l]}</Link></li>}
          <li aria-current="page">{p.name[l]}</li>
        </ol>
        {p.status === "fixture" && <p className="fixture-badge" style={{ position: "static", display: "inline-block", marginBottom: "1rem" }}>{ui.catalog.fixture[l]}</p>}
        <div className="pdp">
          <ProductGallery images={images} locale={l} name={p.name[l]} />
          <div className="pdp__info">
            {c && <p className="muted">{c.name[l]}</p>}
            <h1>{p.name[l]}</h1>
            {p.short && <p style={{ fontSize: "var(--step-1)" }}>{p.short[l]}</p>}
            {p.description && <p className="prose">{p.description[l]}</p>}
            <VariantInquiry locale={l} productName={p.name[l]} variants={p.variants} />
            {p.features.length > 0 && <div className="pdp__section"><h2>{ui.catalog.features[l]}</h2><ul>{p.features.map((f, i) => <li key={i}>{f[l]}</li>)}</ul></div>}
            {p.applications.length > 0 && <div className="pdp__section"><h2>{ui.catalog.applications[l]}</h2><ul>{p.applications.map((f, i) => <li key={i}>{f[l]}</li>)}</ul></div>}
            {p.technical.length > 0 && (
              <div className="pdp__section"><h2>{ui.catalog.technical[l]}</h2>
                <dl>{p.technical.map((t, i) => <div key={i}><dt>{t.label[l]}</dt><dd>{t.value[l]}</dd></div>)}</dl>
              </div>
            )}
            {p.documents.length > 0 && (
              <div className="pdp__section"><h2>{ui.catalog.documents[l]}</h2>
                <ul>{p.documents.map((d) => <li key={d.href}><a className="text-link" href={d.href}>{d.title[l]} ({d.type})</a></li>)}</ul>
              </div>
            )}
          </div>
        </div>
      </div>
      {related.length > 0 && (
        <section className="wrap section" aria-labelledby="related-title">
          <h2 id="related-title" className="section-title">{ui.catalog.related[l]}</h2>
          <ul className="product-grid" role="list">
            {related.map((r) => <li key={r.id}><ProductCard product={r} category={getCategoryById(r.categoryId)} locale={l} /></li>)}
          </ul>
        </section>
      )}
      <div className="wrap section--tight"><Link className="text-link" href={href(l, routes.products)}>{ui.catalog.back[l]}</Link></div>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
    </>
  );
}
