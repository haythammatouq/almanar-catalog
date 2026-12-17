import type { Metadata } from "next";
import { asLocale } from "@/i18n/server";
import { brand } from "@/config/brand";
import { collection as C } from "@/content/collection";
import { brands, categories, packCount, packLabel, packName, packScale, products } from "@/data/collection";
import { PackFigure } from "@/components/collection/PackFigure";
import { whatsappUrl } from "@/lib/whatsapp";
import { PrintButton } from "@/components/collection/PrintButton";
import "@/components/collection/fx/mag.css";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const l = asLocale(lang);
  return { title: `${C.mag.title[l]} · ${brand.shortName[l]}`, robots: { index: false, follow: false } };
}

/**
 * The magazine catalog, laid out as A4 pages for print and for scripts/build-catalog-pdf.mjs.
 * Black-and-gold cover, contents, then for every brand an opener page in its colour and its products
 * with each pack at its relative size, and a contact back page. Only facts the site already shows.
 */
export default async function CatalogPrint({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const l = asLocale(lang);
  const fmt = (n: number) => new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(n);
  const catName = (id: string) => categories.find((c) => c.id === id)?.name[l] ?? "";
  // brand → its products, chunked four to a page
  const sections = brands.map((b) => {
    const list = products.filter((p) => p.brand === b.name);
    const pages: (typeof list)[] = [];
    for (let i = 0; i < list.length; i += 4) pages.push(list.slice(i, i + 4));
    return { b, list, pages };
  });
  // page numbers: cover 1, contents 2, then an opener and its product pages per brand
  const starts = sections.map((_, i) => 3 + sections.slice(0, i).reduce((n, s) => n + 1 + s.pages.length, 0));

  return (
    <div className="mag" lang={l}>
      <PrintButton label={C.mag.print[l]} />

      <section className="mag-page mag-cover">
        <div className="mag-cover__wash" aria-hidden="true" />
        <p className="mag-cover__est">EST. {brand.established}</p>
        <h1 className="mag-cover__name">{brand.name[l]}</h1>
        <p className="mag-cover__title">{C.mag.title[l]}</p>
        <p className="mag-cover__ed">{C.mag.edition[l]}</p>
        <ul className="mag-cover__nums">
          <li><strong>{fmt(products.length)}</strong>{C.stats.products[l]}</li>
          <li><strong>{fmt(packCount)}</strong>{C.stats.packs[l]}</li>
          <li><strong>{fmt(brands.length)}</strong>{C.stats.brands[l]}</li>
        </ul>
      </section>

      <section className="mag-page mag-toc">
        <p className="mag-kicker">{C.mag.contents[l]}</p>
        <ol>
          {sections.map(({ b, list }, i) => (
            <li key={b.id} style={{ "--tint": b.color } as React.CSSProperties}>
              <span className="mag-toc__n">{fmt(i + 1).padStart(2, l === "ar" ? "٠" : "0")}</span>
              <span className="mag-toc__name" lang="en">{b.name}</span>
              <span className="mag-toc__count">{fmt(list.length)} {C.stats.products[l]}</span>
              <span className="mag-toc__page">{fmt(starts[i])}</span>
            </li>
          ))}
        </ol>
        <p className="mag-note">{C.notice[l]}</p>
        <Folio n={2} l={l} />
      </section>

      {sections.map(({ b, list, pages }, i) => (
        <div key={b.id} style={{ "--tint": b.color } as React.CSSProperties}>
          <section className="mag-page mag-opener">
            <span className="mag-opener__n" aria-hidden="true">{fmt(i + 1).padStart(2, l === "ar" ? "٠" : "0")}</span>
            <p className="mag-kicker">{C.mag.brand[l]}</p>
            <h2 className="mag-opener__name" lang="en">{b.name}</h2>
            <p className="mag-opener__count">{fmt(list.length)} {C.stats.products[l]} · {fmt(list.reduce((n, p) => n + p.variants.length, 0))} {C.stats.packs[l]}</p>
            {(() => {
              const shelf = list.flatMap((p) => p.variants.map((v) => ({ p, v }))).sort((a, z) => packScale(a.v) - packScale(z.v)).slice(0, 9);
              // one row that always fits the page: 178 mm inside the margins, less the gaps; packs at most 52 mm tall
              const span = shelf.reduce((n, { v }) => n + (packScale(v) * v.box.w) / v.box.h, 0);
              const H = Math.min(52, (172 - 4 * (shelf.length - 1)) / span);
              return (
            <ul className="mag-opener__shelf" style={{ "--H": `${H.toFixed(2)}mm` } as React.CSSProperties}>
              {shelf.map(({ p, v }) => (
                <li key={v.id} style={{ "--s": packScale(v), "--bw": v.box.w, "--bh": v.box.h } as React.CSSProperties}>
                  <span className="cx-ladder__fig"><PackFigure product={p} pack={v} locale={l} className="is-on" /></span>
                </li>
              ))}
            </ul>
              );
            })()}
            <Folio n={starts[i]} l={l} />
          </section>
          {pages.map((chunk, k) => (
            <section key={k} className="mag-page mag-products">
              <header className="mag-run"><span lang="en">{b.name}</span><span>{C.mag.title[l]}</span></header>
              <div className="mag-grid">
                {chunk.map((p) => (
                  <article key={p.slug} className="mag-prod">
                    <ul className="mag-prod__packs">
                      {p.variants.map((v) => (
                        <li key={v.id} style={{ "--s": packScale(v), "--bw": v.box.w, "--bh": v.box.h } as React.CSSProperties}>
                          <span className="cx-ladder__fig"><PackFigure product={p} pack={v} locale={l} className="is-on" /></span>
                        </li>
                      ))}
                    </ul>
                    <p className="mag-prod__cat">{catName(p.categoryId)}</p>
                    <h3 className="mag-prod__name">{p.name[l]}</h3>
                    <p className="mag-prod__desc">{p.description[l]}</p>
                    <dl className="mag-prod__sizes">
                      <dt>{C.mag.sizes[l]}</dt>
                      {p.variants.map((v) => <dd key={v.id}><span>{packLabel(v, l)}</span>{p.variants.length > 1 && v.name ? <em>{packName(p, v, l)}</em> : null}</dd>)}
                    </dl>
                  </article>
                ))}
              </div>
              <Folio n={starts[i] + 1 + k} l={l} />
            </section>
          ))}
        </div>
      ))}

      <section className="mag-page mag-back">
        <p className="mag-kicker">{C.mag.contact[l]}</p>
        <h2 className="mag-back__name">{brand.name[l]}</h2>
        <dl className="mag-back__list">
          <div><dt>{C.mag.phone[l]}</dt><dd dir="ltr"><a href={brand.contact.phoneHref}>{brand.contact.phoneIntl}</a></dd></div>
          <div><dt>{C.mag.whatsapp[l]}</dt><dd dir="ltr"><a href={whatsappUrl(C.mag.contact[l])}>wa.me/{brand.contact.whatsappNumber}</a></dd></div>
          <div><dt>{C.mag.facebook[l]}</dt><dd dir="ltr"><a href={brand.contact.facebook}>facebook.com/profile.php?id=100075695811818</a></dd></div>
          <div><dt>{C.mag.map[l]}</dt><dd dir="ltr"><a href={brand.contact.location.directions}>{brand.contact.location.directions.replace("https://", "")}</a></dd></div>
        </dl>
        <p className="mag-back__city">{brand.contact.location.city[l]}</p>
        <p className="mag-cover__est">EST. {brand.established}</p>
      </section>
    </div>
  );
}

function Folio({ n, l }: { n: number; l: "ar" | "en" }) {
  return <p className="mag-folio">{new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(n)}</p>;
}
