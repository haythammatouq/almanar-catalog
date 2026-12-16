import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { locales } from "@/i18n/config";
import { asLocale } from "@/i18n/server";
import { ui } from "@/content/ui";
import { getCategories, getCategory, getProducts } from "@/data/repository";
import { CatalogBrowser } from "@/components/catalog/CatalogBrowser";
import { ProductCard } from "@/components/catalog/ProductCard";
import { href, routes } from "@/lib/paths";

export function generateStaticParams() {
  const cats = getCategories();
  // A placeholder keeps the route valid while no category is published yet.
  const slugs = cats.length ? cats.map((c) => c.slug) : ["_"];
  return locales.flatMap((lang) => slugs.map((category) => ({ lang, category })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/products/[category]">): Promise<Metadata> {
  const { lang, category } = await params;
  const c = getCategory(category);
  const l = asLocale(lang);
  return c ? { title: c.name[l], description: c.description?.[l] } : {};
}

export default async function CategoryPage({ params }: PageProps<"/[lang]/products/[category]">) {
  const { lang, category } = await params;
  const l = asLocale(lang);
  const c = getCategory(category);
  if (!c) notFound();
  const products = getProducts({ categoryId: c.id });
  const cards = Object.fromEntries(products.map((p) => [p.id, <ProductCard key={p.id} product={p} category={c} locale={l} />]));
  const others = getCategories().filter((x) => x.id !== c.id);

  return (
    <>
      <header className="page-hero wrap">
        <ol className="crumbs" aria-label={l === "ar" ? "مسار التنقل" : "Breadcrumb"}>
          <li><Link href={href(l, routes.products)}>{ui.catalog.title[l]}</Link></li>
          <li aria-current="page">{c.name[l]}</li>
        </ol>
        <h1>{c.name[l]}</h1>
        {c.description && <p className="lede">{c.description[l]}</p>}
      </header>
      <section className="wrap section--tight" style={{ paddingTop: 0 }}>
        <CatalogBrowser locale={l} products={products} categories={[c]} cards={cards} lockedCategory={c.id} />
        {others.length > 0 && (
          <nav aria-label={ui.catalog.category[l]} style={{ marginTop: "4rem" }}>
            <ul className="cat-nav">
              {others.map((x) => <li key={x.id}><Link href={href(l, `/products/${x.slug}`)}>{x.name[l]}</Link></li>)}
            </ul>
          </nav>
        )}
      </section>
    </>
  );
}
