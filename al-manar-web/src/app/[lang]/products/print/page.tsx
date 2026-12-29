import type { Metadata } from "next";
import { asLocale } from "@/i18n/server";
import type { Locale } from "@/i18n/config";
import { brand } from "@/config/brand";
import { collection as C } from "@/content/collection";
import { catalogPrint as T } from "@/content/catalogPrint";
import { about } from "@/content/company";
import { v10 } from "@/content/v10";
import { brands, categories, packCount, packScale, products, sizeLabel, type CollectionProduct } from "@/data/collection";
import { css, Foot, glow, num, num2, Page, Qr, Row, Stage } from "@/components/collection/print/Bits";
import { PrintButton } from "@/components/collection/PrintButton";
import { messages, whatsappUrl } from "@/lib/whatsapp";
import { asset } from "@/lib/asset";
import "@/components/collection/collection.css";
import "@/components/collection/fx/mag.css";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const l = asLocale(lang);
  return { title: `${T.title[l]} · ${brand.shortName[l]}`, robots: { index: false, follow: false } };
}

const FINISHES = ["matt", "eggshell", "silk", "gloss"];
const other = (l: Locale): Locale => (l === "ar" ? "en" : "ar");
const count = (n: number, l: Locale, of: "products" | "packs") => (n === 1 ? T.one[of][l] : `${num(n, l)} ${C.stats[of][l]}`);
const scene = (name: string) => asset(`/media/banners/${name}-1920.webp`);

/**
 * The printed catalog: A4 landscape pages for print and for scripts/build-catalog-pdf.mjs.
 * Cover, who we are, values, contents, an index by job and a sheen guide; then a dark opener for every brand and one full
 * page for every product (packs on a plinth, features, uses, steps, tip, pack table, WhatsApp code); an order list and the back.
 * Elements marked data-flatten are pure pictures: the PDF script turns each into one JPEG. All text stays text.
 */
export default async function CatalogPrint({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const l = asLocale(lang);
  const FIRST = 7; // cover, about, values, contents, index, finishes
  const sections = brands.map((b) => ({ b, list: products.filter((p) => p.brand === b.name) }));
  const starts = sections.map((_, i) => FIRST + sections.slice(0, i).reduce((n, s) => n + 1 + s.list.length, 0));
  const pageOf = new Map(sections.flatMap(({ list }, i) => list.map((p, k) => [p.id, starts[i] + 1 + k] as const)));
  const last = FIRST + brands.length + products.length;
  const catName = (id: string) => categories.find((c) => c.id === id)?.name[l] ?? "";
  const paints = v10.paints;

  return (
    <div className="mag" lang={l}>
      <PrintButton label={C.mag.print[l]} />

      <section className="mag-page mag-dark mag-cover">
        <div className="mag-bg" data-flatten aria-hidden="true" style={{ backgroundImage: `url(${scene("villa_night")})` }}><i /></div>
        <div className="mag-frame" aria-hidden="true" />
        <p className="mag-est">EST. {brand.established}</p>
        <div className="mag-cover__main">
          <p className="mag-cover__name">{brand.name[l]}</p>
          <h1>{T.title[l]}</h1>
          <p className="mag-cover__other" lang={other(l)}>{T.title[other(l)]}</p>
        </div>
        <ul className="mag-cover__nums">
          <li><strong>{num(brands.length, l)}</strong>{C.stats.brands[l]}</li>
          <li><strong>{num(products.length, l)}</strong>{C.stats.products[l]}</li>
          <li><strong>{num(packCount, l)}</strong>{C.stats.packs[l]}</li>
        </ul>
        <div className="mag-cover__qr"><Qr message={messages.general[l]} label={T.scan[l]} /><p>{T.scan[l]}</p></div>
      </section>

      <Page n={2} l={l} run={T.about[l]} className="mag-about">
        <div className="mag-about__pic" data-flatten aria-hidden="true" style={{ backgroundImage: `url(${scene("living_navy")})` }} />
        <div className="mag-about__text">
          <p className="mag-kicker">{T.about[l]}</p>
          <h2 className="mag-h">{about.tagline[l]}</h2>
          {about.paragraphs.map((p) => <p key={p.en.slice(0, 20)}>{p[l]}</p>)}
          <p className="mag-about__serve"><b>{T.serve[l]}</b>{about.audiences.map((a) => a[l]).join(" · ")}</p>
          <ul className="mag-about__nums">
            <li><strong>{brand.established}</strong>{T.since[l]}</li><li><strong>{num(brands.length, l)}</strong>{C.stats.brands[l]}</li><li><strong>{num(products.length, l)}</strong>{C.stats.products[l]}</li>
          </ul>
        </div>
      </Page>

      <Page n={3} l={l} run={T.values[l]} className="mag-values">
        <div className="mag-two">
          {[about.vision, about.mission].map((x) => <div key={x.title.en}><h2 className="mag-h">{x.title[l]}</h2><p>{x.body[l]}</p></div>)}
        </div>
        <p className="mag-kicker">{T.values[l]}</p>
        <ul className="mag-values__cards">
          {about.values.map((v, i) => (
            <li key={v.id} style={css({ "--paint": paints[i % paints.length].hex })}><i>{num2(i + 1, l)}</i><h3>{v.title[l]}</h3><p>{v.body[l]}</p></li>
          ))}
        </ul>
      </Page>

      <Page n={4} l={l} run={T.contents[l]} className="mag-toc">
        <h2 className="mag-h mag-h--big">{T.contentsTitle[l]}</h2>
        <ol>
          {sections.map(({ b, list }, i) => (
            <li key={b.id} style={css({ "--tint": b.color })}>
              <a href={`#p${starts[i]}`}>
                <i>{num2(i + 1, l)}</i><b lang="en" dir="ltr">{b.name}</b>
                <span>{[...new Set(list.map((p) => catName(p.categoryId)))].join(" · ")}</span>
                <em>{count(list.length, l, "products")}</em><strong>{num(starts[i], l)}</strong>
              </a>
            </li>
          ))}
        </ol>
        <p className="mag-note">{C.notice[l]}</p>
      </Page>

      <Page n={5} l={l} run={T.index[l]} className="mag-index">
        <h2 className="mag-h mag-h--big">{T.indexTitle[l]}</h2>
        <div className="mag-index__cols">
          {categories.map((c) => {
            const list = products.filter((p) => (p.categoryIds ?? [p.categoryId]).includes(c.id));
            return list.length ? (
              <section key={c.id}>
                <h3>{c.name[l]}</h3>
                <ul>{list.map((p) => <li key={p.id}><a href={`#p${pageOf.get(p.id)}`}><span>{p.name[l]}</span><i>{num(pageOf.get(p.id)!, l)}</i></a></li>)}</ul>
              </section>
            ) : null;
          })}
        </div>
        <p className="mag-note">{T.indexNote[l]}</p>
      </Page>

      <Page n={6} l={l} run={T.finishes[l]} className="mag-fin">
        <h2 className="mag-h mag-h--big">{T.finishesTitle[l]}</h2>
        <ul className="mag-fin__cards">
          {FINISHES.map((f, i) => (
            <li key={f}>
              <div className={`mag-swatch is-${f}`} data-flatten aria-hidden="true"><i /><Row items={products.filter((p) => p.finish === f).slice(0, 1).map((p) => ({ p, v: p.variants[p.variants.length - 1] }))} l={l} width={40} max={39} /></div>
              <h3>{T.finish[f].name[l]}<small lang={other(l)}>{T.finish[f].name[other(l)]}</small></h3>
              <Sheen level={i} l={l} />
              <p>{T.finish[f].body[l]}</p>
              <ul>{products.filter((p) => p.finish === f).map((p) => <li key={p.id}><a href={`#p${pageOf.get(p.id)}`}><span>{p.name[l]}</span><i>{num(pageOf.get(p.id)!, l)}</i></a></li>)}</ul>
            </li>
          ))}
        </ul>
        <p className="mag-note">{T.finishesNote[l]}</p>
      </Page>

      {sections.map(({ b, list }, i) => (
        <div key={b.id} className="mag-chapter" style={css({ "--tint": b.color, "--glow": glow(b.color) })}>
          <section className="mag-page mag-dark mag-opener" id={`p${starts[i]}`}>
            <div className="mag-bg mag-opener__bg" data-flatten aria-hidden="true">
              <i />
              <Shelf list={list} l={l} />
            </div>
            <span className="mag-opener__n" aria-hidden="true">{num2(i + 1, l)}</span>
            <div className="mag-opener__head">
              <p className="mag-kicker">{T.chapter[l]}</p>
              <h2 lang="en" dir="ltr">{b.name}</h2>
              <p>{count(list.length, l, "products")} · {count(list.reduce((n, p) => n + p.variants.length, 0), l, "packs")}</p>
            </div>
            <div className={`mag-opener__list ${list.length > 9 ? "is-long" : ""}`}>
              <p className="mag-kicker">{T.inChapter[l]}</p>
              <ul>{list.map((p) => <li key={p.id}><a href={`#p${pageOf.get(p.id)}`}><span>{p.name[l]}</span><i>{num(pageOf.get(p.id)!, l)}</i></a></li>)}</ul>
            </div>
            <Foot n={starts[i]} l={l} />
          </section>
          {list.map((p) => <ProductPage key={p.id} p={p} n={pageOf.get(p.id)!} l={l} cat={(p.categoryIds ?? [p.categoryId]).map(catName).join(" · ")} />)}
        </div>
      ))}

      <Page n={last} l={l} run={T.list[l]} className="mag-list">
        <h2 className="mag-h mag-h--big">{T.list[l]}</h2>
        <p>{T.listNote[l]}</p>
        <table>
          <thead><tr><th />{T.listCols.map((c) => <th key={c.en}>{c[l]}</th>)}</tr></thead>
          <tbody>{Array.from({ length: 12 }, (_, i) => <tr key={i}><th>{num(i + 1, l)}</th>{T.listCols.map((c) => <td key={c.en} />)}</tr>)}</tbody>
        </table>
      </Page>

      <section className="mag-page mag-dark mag-back">
        <div className="mag-bg" data-flatten aria-hidden="true" style={{ backgroundImage: `url(${scene("living_clay")})` }}><i /></div>
        <div className="mag-frame" aria-hidden="true" />
        <div className="mag-back__main">
          <p className="mag-est">EST. {brand.established}</p>
          <h2>{brand.name[l]}</h2>
          <p className="mag-back__line">{about.closing[l]}</p>
          <dl>
            <div><dt>{C.mag.phone[l]}</dt><dd dir="ltr"><a href={brand.contact.phoneHref}>{brand.contact.phoneIntl}</a></dd></div>
            <div><dt>{C.mag.whatsapp[l]}</dt><dd dir="ltr"><a href={whatsappUrl(messages.general[l])}>wa.me/{brand.contact.whatsappNumber}</a></dd></div>
            <div><dt>{C.mag.facebook[l]}</dt><dd dir="ltr"><a href={brand.contact.facebook}>{brand.contact.facebook.replace("https://www.", "")}</a></dd></div>
            <div><dt>{C.mag.map[l]}</dt><dd dir="ltr"><a href={brand.contact.location.directions}>{brand.contact.location.directions.replace("https://", "")}</a></dd></div>
          </dl>
          <p className="mag-back__city">{brand.contact.location.city[l]}</p>
        </div>
        <div className="mag-back__qr"><Qr message={messages.general[l]} label={T.scan[l]} /><p>{T.scan[l]}</p></div>
      </section>
    </div>
  );
}

/** Four steps from matt to gloss, the product's own step lit. */
function Sheen({ level, l }: { level: number; l: Locale }) {
  return (
    <div className="mag-sheen" role="img" aria-label={`${T.sheen[l]}: ${T.finish[FINISHES[level]].name[l]}`}>
      {FINISHES.map((f, i) => <span key={f} className={i === level ? "is-on" : ""}>{T.finish[f].name[l]}</span>)}
    </div>
  );
}

/** One pack per product (its largest), in one row or two, the tallest in the middle. */
function Shelf({ list, l }: { list: CollectionProduct[]; l: Locale }) {
  const items = list.map((p) => ({ p, v: [...p.variants].sort((a, b) => packScale(b) - packScale(a))[0] })).sort((a, b) => packScale(b.v) - packScale(a.v));
  const middle = <T,>(xs: T[]) => xs.reduce<T[]>((out, x, i) => (i % 2 ? [x, ...out] : [...out, x]), []);
  const rows = items.length > 9 ? [items.slice(Math.ceil(items.length / 2)), items.slice(0, Math.ceil(items.length / 2))] : [items];
  return <div className={`mag-shelf ${rows.length > 1 ? "is-two" : ""} ${items.length === 1 ? "is-one" : ""}`}>{rows.map((r, i) => <Row key={i} items={middle(r)} l={l} width={rows.length > 1 ? 236 : 240} max={rows.length > 1 ? 41 : items.length === 1 ? 104 : 74} gap={rows.length > 1 ? 4 : 6} />)}</div>;
}

function ProductPage({ p, n, l, cat }: { p: CollectionProduct; n: number; l: Locale; cat: string }) {
  const level = p.finish ? FINISHES.indexOf(p.finish) : -1;
  const packs = [...p.variants].sort((a, b) => packScale(a) - packScale(b));
  const colours = packs.some((v) => v.shade || v.colors?.length || v.colorsNote);
  const O = other(l);
  // how much the page has to hold: long texts, a sheen scale and extra table rows take the denser setting
  const load = [...p.about[l], ...p.howToUse[l], p.tip?.[l] ?? ""].join("").length + (level >= 0 ? 60 : 0) + Math.max(p.features[l].length, p.uses[l].length) * 30 + packs.length * 45;
  return (
    <section className={`mag-page mag-paper mag-prod ${load > (l === "ar" ? 880 : 800) ? "is-dense" : ""}`} data-load={load} id={`p${n}`}>
      <div className="mag-prod__stage">
        <div className="mag-prod__light" data-flatten><Stage p={p} l={l} /></div>
        <p className="mag-prod__brand" lang="en" dir="ltr">{p.brand}</p>
        <p className="mag-prod__strip">{[level >= 0 ? T.finish[p.finish!].name[l] : null, p.labelCode, packs.map((v) => sizeLabel(v, l)).filter((x, i, a) => a.indexOf(x) === i).join(" / ")].filter(Boolean).join("  ·  ")}</p>
      </div>
      <div className="mag-prod__body">
        <header className="mag-run"><b>{brand.shortName[l]}</b><span>{cat}</span><i>{num2(n, l)}</i></header>
        <h3 className="mag-prod__name">{p.name[l]}</h3>
        <p className="mag-prod__other" lang={O} dir={O === "ar" ? "rtl" : "ltr"}>{p.name[O]}</p>
        <p className="mag-prod__lede">{p.about[l][0]}</p>
        {p.about[l][1] && <p className="mag-prod__more">{p.about[l][1]}</p>}
        <div className="mag-prod__cols">
          <div><h4>{T.features[l]}</h4><ul className="mag-ticks">{p.features[l].map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div><h4>{T.uses[l]}</h4><ul className="mag-dots">{p.uses[l].map((x) => <li key={x}>{x}</li>)}</ul></div>
        </div>
        {level >= 0 && <Sheen level={level} l={l} />}
        <h4>{T.steps[l]}</h4>
        <ol className="mag-steps">{p.howToUse[l].map((x, i) => <li key={x}><i>{num(i + 1, l)}</i><span>{x}</span></li>)}</ol>
        {p.slug.includes("linseed") ? <p className="mag-tip is-safety"><b>{C.safety[l]}</b>{C.linseedSafety[l]}</p>
          : p.tip ? <p className="mag-tip"><b>{C.tip[l]}</b>{p.tip[l]}</p> : null}
        <div className="mag-prod__end">
          <table>
            <thead><tr><th>{T.table.size[l]}</th><th>{T.table.pack[l]}</th>{colours && <th>{T.table.colour[l]}</th>}{p.labelCode && <th>{T.table.code[l]}</th>}</tr></thead>
            <tbody>
              {packs.map((v) => (
                <tr key={v.id}>
                  <td>{sizeLabel(v, l)}</td><td>{T.packaging[v.packaging]?.[l]}</td>
                  {colours && <td>{v.shade?.[l] ?? (v.colors?.length ? v.colors.map((c) => c[l]).join(l === "ar" ? "، " : ", ") : v.colorsNote ? T.table.many[l] : "—")}</td>}
                  {p.labelCode && <td dir="ltr">{p.labelCode}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mag-order"><Qr message={`${T.qrMessage[l]}${p.name[l]}`} label={`${T.order[l]}: ${p.name[l]}`} /><p><b>{T.order[l]}</b>{T.orderNote[l]}</p></div>
        </div>
        <Foot n={n} l={l} />
      </div>
    </section>
  );
}
