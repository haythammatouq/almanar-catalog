import type { Metadata } from "next";
import Link from "next/link";
import { asLocale } from "@/i18n/server";
import { ui } from "@/content/ui";
import { getCategories, getCategoryById, getProducts } from "@/data/repository";
import { CatalogBrowser } from "@/components/catalog/CatalogBrowser";
import { ProductCard } from "@/components/catalog/ProductCard";
import { href, routes } from "@/lib/paths";
import { messages, whatsappUrl } from "@/lib/whatsapp";

export async function generateMetadata({ params }: PageProps<"/[lang]/products">): Promise<Metadata> {
  const { lang } = await params;
  const l = asLocale(lang);
  return { title: ui.catalog.title[l], description: ui.catalog.intro[l], alternates: { canonical: `/${l}/products`, languages: { ar: "/ar/products", en: "/en/products" } } };
}

export default async function ProductsPage({ params }: PageProps<"/[lang]/products">) {
  const { lang } = await params;
  const l = asLocale(lang);
  const products = getProducts();
  const categories = getCategories();
  const cards = Object.fromEntries(products.map((p) => [p.id, <ProductCard key={p.id} product={p} category={getCategoryById(p.categoryId)} locale={l} />]));

  return (
    <>
      <header className="page-hero wrap">
        <h1>{ui.catalog.title[l]}</h1>
        <p className="lede">{ui.catalog.intro[l]}</p>
      </header>
      <section className="wrap section--tight" style={{ paddingTop: 0 }}>
        {categories.length > 0 && (
          <nav aria-label={ui.catalog.category[l]}>
            <ul className="cat-nav">
              <li><Link href={href(l, routes.products)} aria-current="page">{ui.catalog.allCategories[l]}</Link></li>
              {categories.map((c) => <li key={c.id}><Link href={href(l, `/products/${c.slug}`)}>{c.name[l]}</Link></li>)}
            </ul>
          </nav>
        )}
        {products.length ? (
          <CatalogBrowser locale={l} products={products} categories={categories} cards={cards} />
        ) : (
          <div className="catalog-empty">
            <p>{ui.catalog.noneYet[l]}</p>
            <div className="btn-row" style={{ marginTop: "1.5rem" }}>
              <a className="btn btn--ink" href={whatsappUrl(messages.general[l])} target="_blank" rel="noopener noreferrer">{ui.universe.ask[l]}</a>
              <Link className="btn" href={href(l, routes.contact)}>{ui.nav.contact[l]}</Link>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
