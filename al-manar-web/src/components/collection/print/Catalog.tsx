import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { brand } from "@/config/brand";
import { collection as C } from "@/content/collection";
import { packType } from "@/content/packaging";
import { catalogPrint as T } from "@/content/catalogPrint";
import { about } from "@/content/company";
import { v10 } from "@/content/v10";
import { brandHero, brands, categories, realScale, products, sizeClass, sizeLabel, type CollectionProduct } from "@/data/collection";
import { PrintButton } from "@/components/collection/PrintButton";
import { messages, whatsappUrl } from "@/lib/whatsapp";
import { asset } from "@/lib/asset";
import { css, Foot, hexHue, num, Page, productHue, Qr, Row, Scene, spot, Stage, type Item } from "./Bits";
import "@/components/collection/collection.css";
import "@/components/collection/fx/mag.css";

const FINISHES = ["matt", "eggshell", "silk", "gloss"];
const other = (l: Locale): Locale => (l === "ar" ? "en" : "ar");
const count = (n: number, l: Locale, of: "products" | "packs") => {
  if (l === "en") return n === 1 ? T.one[of].en : `${n} ${C.stats[of].en}`;
  const [one, two, few, many] = T.arabicCount[of]; // Arabic counts change the noun
  return n === 1 ? one : n === 2 ? two : `${num(n, l)} ${n <= 10 ? few : many}`;
};
const hue = (h: number) => css({ "--hue": h });
const catsOf = (p: CollectionProduct) => p.categoryIds ?? [p.categoryId];
const catName = (id: string, l: Locale) => categories.find((c) => c.id === id)?.name[l] ?? "";
const allPacksOf = (list: CollectionProduct[]): Item[] => list.flatMap((p) => p.variants.map((v) => ({ p, v })));
const biggest = (p: CollectionProduct): Item => ({ p, v: [...p.variants].sort((a, b) => realScale(b) - realScale(a))[0] });
/** Tallest in the middle, smaller ones to either side. */
const middle = <T,>(xs: T[]) => xs.reduce<T[]>((out, x, i) => (i % 2 ? [x, ...out] : [...out, x]), []);
const byHeight = (xs: Item[]) => [...xs].sort((a, b) => realScale(b.v) - realScale(a.v));

/**
 * The printed catalog, all in daylight: A4 landscape pages for print and for scripts/build-catalog-pdf.mjs.
 * Al Manar means the lighthouse, so light is the idea: rendered plaster sets in the sun, each wall painted in the colour of
 * the pack that stands in it. The whole range, or one brand (`only`) with a comparison and its decorative finishes.
 * Elements marked data-flatten are pure pictures: the PDF script turns each into one JPEG. All text stays text.
 */
export function Catalog({ l, only }: { l: Locale; only?: string }) {
  const flip = l === "ar"; // the pictures are lit from the right; the cover's round opening faces the title in both languages
  const own = brands.find((b) => b.id === only);
  const sections = (own ? [own] : brands).map((b) => ({ b, list: products.filter((p) => p.brand === b.name) }));
  const range = sections.flatMap((s) => s.list);
  const decor = own ? range.filter((p) => p.categoryId.includes("decor")) : [];
  const front = own ? ["cover", "about", "values", "finishes"] : ["cover", "about", "values", "contents", "index", "finishes"];
  const at = (k: string) => front.indexOf(k) + 1;
  const starts = sections.map((_, i) => front.length + 1 + sections.slice(0, i).reduce((n, s) => n + 1 + s.list.length, 0));
  const pageOf = new Map(sections.flatMap(({ list }, i) => list.map((p, k) => [p.id, starts[i] + 1 + k] as const)));
  let next = front.length + sections.length + range.length;
  const links = (list: CollectionProduct[]) => <ul>{list.map((p) => <li key={p.id}><a href={`#p${pageOf.get(p.id)}`}><span>{p.name[l]}</span><i>{num(pageOf.get(p.id)!, l)}</i></a></li>)}</ul>;

  // front cover: three on the columns, four on the stage
  const heroes: Item[] = own ? byHeight(allPacksOf(range)) : brands.map((b) => brandHero(b.name)).filter(Boolean);
  // a brand's own cover: its drums behind, its smaller packs in front, one tub per product
  const back3 = middle(heroes.slice(0, 3)), rest = heroes.slice(3).filter(({ p, v }, i, all) => v.packaging !== "plastic_tub" || all.findIndex((x) => x.p === p) === i);
  const [f1, f2] = [spot("cover", "f1", flip), spot("cover", "f2", flip)];

  return (
    <div className="mag" lang={l} style={hue(own ? hexHue(own.color) : 75)}>
      <PrintButton label={C.mag.print[l]} />

      <section className="mag-page mag-cover">
        <Scene set="cover" flip={flip}>
          {back3.map((x, i) => <Row key={x.v.id} items={[x]} l={l} width={47} drum={57} at={spot("cover", `b${i}`, flip)} />)}
          {own ? rest.length > 0 && <Row items={middle(rest.slice(0, 5))} l={l} width={152} drum={57} gap={3} at={[(f1[0] + f2[0]) / 2, f1[1]]} />
            : rest.map((x, i) => <Row key={x.v.id} items={[x]} l={l} width={37} drum={45} at={spot("cover", `f${i}`, flip)} />)}
        </Scene>
        <div className="mag-cover__main">
          <p className="mag-cover__name">{brand.name[l]}</p>
          {own ? <><h1 className="is-brand" lang="en" dir="ltr">{own.name}</h1><p className="mag-cover__title">{T.title[l]}</p></> : <h1>{T.title[l]}</h1>}
          <p className="mag-cover__other" lang={other(l)}>{T.title[other(l)]}</p>
        </div>
        <div className="mag-cover__foot">
          <Qr message={messages.general[l]} label={T.scan[l]} />
          <div><p>{T.scan[l]}</p><p className="mag-cover__est">EST. {brand.established}</p></div>
        </div>
      </section>

      <Page n={at("about")} l={l} run={T.about[l]} className="mag-about">
        <div className="mag-about__pic" data-flatten aria-hidden="true"><i style={{ backgroundImage: `url(${asset(`/media/banners/${own ? "living_sand" : "living_white"}-1920.webp`)})` }} /></div>
        <div className="mag-about__text">
          <h2 className="mag-h">{about.tagline[l]}</h2>
          {about.paragraphs.map((p) => <p key={p.en.slice(0, 20)}>{p[l]}</p>)}
          <p className="mag-about__serve"><b>{T.serve[l]}</b>{about.audiences.map((a) => a[l]).join(l === "ar" ? "، " : ", ")}</p>
        </div>
      </Page>

      <Page n={at("values")} l={l} run={T.values[l]} className="mag-values">
        <div className="mag-two">
          {[about.vision, about.mission].map((x) => <div key={x.title.en}><h2 className="mag-h">{x.title[l]}</h2><p>{x.body[l]}</p></div>)}
        </div>
        <ul className="mag-values__cards">
          {about.values.map((v, i) => <li key={v.id} style={hue(hexHue(v10.paints[i % v10.paints.length].hex, true))}><h3>{v.title[l]}</h3><p>{v.body[l]}</p></li>)}
        </ul>
      </Page>

      {!own && (
        <Page n={at("contents")} l={l} run={T.contents[l]} className="mag-toc">
          <h2 className="mag-h mag-h--big">{T.contentsTitle[l]}</h2>
          <ol>
            {sections.map(({ b, list }, i) => (
              <li key={b.id} style={hue(hexHue(b.color))}>
                <a href={`#p${starts[i]}`}>
                  <div className="mag-door" data-flatten><Row items={[brandHero(b.name)]} l={l} width={28} drum={44} /></div>
                  <b lang="en" dir="ltr">{b.name}</b>
                  <em>{count(list.length, l, "products")}</em>
                  <span>{[...new Set(list.map((p) => catName(p.categoryId, l)))].join(l === "ar" ? "، " : ", ")}</span>
                  <strong>{num(starts[i], l)}</strong>
                </a>
              </li>
            ))}
          </ol>
          <p className="mag-note">{C.notice[l]}</p>
        </Page>
      )}

      {!own && (
        <Page n={at("index")} l={l} run={T.index[l]} className="mag-index">
          <h2 className="mag-h mag-h--big">{T.indexTitle[l]}</h2>
          <div className="mag-index__cols">
            {categories.map((c) => {
              const list = range.filter((p) => catsOf(p).includes(c.id));
              return list.length ? <section key={c.id}><h3>{c.name[l]}</h3>{links(list)}</section> : null;
            })}
          </div>
          <p className="mag-note">{T.indexNote[l]}</p>
        </Page>
      )}

      <Page n={at("finishes")} l={l} run={T.finishes[l]} className={`mag-fin ${own ? "is-own" : ""}`}>
        <h2 className="mag-h mag-h--big">{T.finishesTitle[l]}</h2>
        <ul className="mag-fin__cards">
          {FINISHES.map((f, i) => {
            const list = range.filter((p) => p.finish === f);
            if (own && !list.length) return null;
            return (
              <li key={f}>
                <div className={`mag-swatch is-${f}`} data-flatten><i />{list[0] && <Row items={[byHeight(list.map(biggest))[0]]} l={l} width={own ? 62 : 44} drum={own ? 66 : 46} />}</div>
                <h3>{T.finish[f].name[l]}<small lang={other(l)}>{T.finish[f].name[other(l)]}</small></h3>
                <Sheen level={i} l={l} />
                <p>{T.finish[f].body[l]}</p>
                {links(list)}
              </li>
            );
          })}
        </ul>
        <p className="mag-note">{T.finishesNote[l]}</p>
      </Page>

      {sections.map(({ b, list }, i) => (
        <div key={b.id} className="mag-chapter" style={hue(hexHue(b.color))}>
          <Opener n={starts[i]} l={l} name={b.name} list={list} aside={<div className={`mag-opener__list ${list.length > 9 ? "is-long" : ""}`}>{links(list)}</div>} />
          {list.map((p) => <ProductPage key={p.id} p={p} n={pageOf.get(p.id)!} l={l} />)}
        </div>
      ))}

      {own && decor.length > 0 && (
        <section className="mag-page mag-opener mag-decor" id={`p${++next}`} style={hue(135)}>
          <Scene set="step1" flip={flip}><Row items={byHeight(allPacksOf(decor))} l={l} width={258} drum={180} gap={5} at={spot("step1", "floor", flip)} /></Scene>
          <div className="mag-opener__head"><h2 className="is-text">{T.decor[l]}</h2></div>
          <ul className="mag-decor__list">
            {decor.map((p) => <li key={p.id}><b>{p.name[l]}</b><span>{[coloursOf(p, l), ...new Set(p.variants.map((v) => sizeLabel(v, l)))].join(l === "ar" ? "، " : ", ")}</span><p>{p.about[l][0]}</p></li>)}
          </ul>
          <Foot n={next} l={l} />
        </section>
      )}

      {own && (
        <Page n={++next} l={l} run={own.name} className="mag-compare">
          <h2 className="mag-h mag-h--big">{T.compare[l]}</h2>
          <table>
            <thead><tr><th colSpan={2}>{T.listCols[0][l]}</th><th>{T.sheen[l]}</th><th>{T.table.size[l]}</th><th>{T.table.colour[l]}</th><th>{T.uses[l]}</th></tr></thead>
            <tbody>
              {range.map((p) => (
                <tr key={p.id} style={hue(productHue(p))}>
                  <td className="mag-compare__pic"><div data-flatten><Row items={[biggest(p)]} l={l} width={26} drum={20} soft /></div></td>
                  <th><a href={`#p${pageOf.get(p.id)}`}>{p.name[l]}</a></th>
                  <td>{p.finish ? T.finish[p.finish].name[l] : T.decorative[l]}</td>
                  <td>{[...new Set(p.variants.map((v) => sizeLabel(v, l)))].join(l === "ar" ? "، " : ", ")}</td>
                  <td>{coloursOf(p, l)}</td>
                  <td>{p.uses[l].join(l === "ar" ? "، " : ", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Page>
      )}

      <Page n={++next} l={l} run={T.list[l]} className="mag-list">
        <h2 className="mag-h mag-h--big">{T.list[l]}</h2>
        <p>{T.listNote[l]}</p>
        <table>
          <thead><tr><th />{T.listCols.map((c) => <th key={c.en}>{c[l]}</th>)}</tr></thead>
          <tbody>
            {Array.from({ length: 12 }, (_, i) => {
              const x = own ? allPacksOf(range)[i] : undefined;
              return <tr key={i}><th>{num(i + 1, l)}</th><td>{x?.p.name[l]}</td><td>{x && sizeLabel(x.v, l)}</td><td>{x?.v.shade?.[l]}</td><td /></tr>;
            })}
          </tbody>
        </table>
      </Page>

      <section className="mag-page mag-opener mag-back" style={hue(own ? productHue(heroes[0].p) : 75)}>
        <Scene set="step1" flip={flip}><Row items={middle(byHeight(own ? heroes.filter(({ v }) => v.packaging !== "plastic_tub") : heroes).slice(0, 7))} l={l} width={236} drum={56} gap={own ? 7 : 5} at={spot("step1", "floor", flip)} /></Scene>
        <div className="mag-back__main">
          <h2>{brand.name[l]}</h2>
          <p>{about.closing[l]}</p>
        </div>
        <dl>
          <div><dt>{C.mag.phone[l]}</dt><dd dir="ltr"><a href={brand.contact.phoneHref}>{brand.contact.phoneIntl}</a></dd></div>
          <div><dt>{C.mag.whatsapp[l]}</dt><dd dir="ltr"><a href={whatsappUrl(messages.general[l])}>wa.me/{brand.contact.whatsappNumber}</a></dd></div>
          <div><dt>{C.mag.facebook[l]}</dt><dd dir="ltr"><a href={brand.contact.facebook}>{brand.contact.facebook.replace("https://www.", "")}</a></dd></div>
          <div><dt>{C.mag.map[l]}</dt><dd dir="ltr"><a href={brand.contact.location.directions}>{brand.contact.location.directions.replace("https://", "")}</a></dd></div>
          <div><dt>{T.city[l]}</dt><dd>{brand.contact.location.city[l]}</dd></div>
        </dl>
        <div className="mag-back__qr"><Qr message={messages.general[l]} label={T.scan[l]} /><p>{T.scan[l]}</p></div>
      </section>
    </div>
  );
}

function coloursOf(p: CollectionProduct, l: Locale) {
  const names = p.variants.map((v) => v.shade?.[l]).filter(Boolean);
  if (names.length) return names.join(l === "ar" ? "، " : ", ");
  if (p.variants.some((v) => v.colorsNote || v.colors?.length)) return T.table.many[l];
  return p.labelCode ?? "—";
}

/** Four steps from matt to gloss, the product's own step filled. */
function Sheen({ level, l }: { level: number; l: Locale }) {
  return (
    <div className="mag-sheen" role="img" aria-label={`${T.sheen[l]}: ${T.finish[FINISHES[level]].name[l]}`}>
      {FINISHES.map((f, i) => <span key={f} className={i === level ? "is-on" : ""}>{T.finish[f].name[l]}</span>)}
    </div>
  );
}

/** A brand's painted wall: its name on the wall, one pack of every product on the ledge, or on two when there are many. */
function Opener({ n, l, name, list, aside }: { n: number; l: Locale; name: string; list: CollectionProduct[]; aside: ReactNode }) {
  // every pack when they fill two ledges, otherwise one of each product
  const packs = allPacksOf(list), every = packs.length > 9 && packs.length <= 12;
  const items = byHeight(every ? packs : list.map(biggest));
  const two = items.length > 9;
  const flip = l !== "ar";
  const drums = every ? items.filter(({ v }) => sizeClass(v) === "large").length : Math.floor(items.length / 2);
  const unit = 33;
  return (
    <section className={`mag-page mag-opener ${two ? "is-two" : ""}`} id={`p${n}`}>
      <Scene set={two ? "step2" : "step1"} flip={flip}>
        {two ? <>
          <Row items={middle(items.slice(0, drums))} l={l} width={260} drum={every ? 64 : unit} gap={every ? 9 : 4} soft={!every} at={spot("step2", "back", flip)} />
          <Row items={middle(items.slice(drums))} l={l} width={270} drum={every ? 64 : unit} gap={every ? 6 : 4} soft={!every} at={spot("step2", "floor", flip)} />
        </> : <Row items={middle(items)} l={l} width={250} drum={items.length === 1 ? 104 : 84} gap={7} at={spot("step1", "floor", flip)} />}
      </Scene>
      <div className="mag-opener__head">
        <h2 lang="en" dir="ltr">{name}</h2>
        <p>{count(list.length, l, "products")}{l === "ar" ? "، " : ", "}{count(list.reduce((k, p) => k + p.variants.length, 0), l, "packs")}</p>
      </div>
      {aside}
      <Foot n={n} l={l} />
    </section>
  );
}

function ProductPage({ p, n, l }: { p: CollectionProduct; n: number; l: Locale }) {
  const level = p.finish ? FINISHES.indexOf(p.finish) : -1;
  const packs = [...p.variants].sort((a, b) => realScale(a) - realScale(b));
  const colours = packs.some((v) => v.shade || v.colors?.length || v.colorsNote);
  const O = other(l);
  const flip = l !== "ar";
  // how much the page has to hold: long texts, a sheen scale and extra table rows take the denser setting
  const load = [...p.about[l], ...p.howToUse[l], p.tip?.[l] ?? ""].join("").length + (level >= 0 ? 60 : 0) + Math.max(p.features[l].length, p.uses[l].length) * 30 + packs.length * 45;
  return (
    <section className={`mag-page mag-prod ${load > (l === "ar" ? 880 : 800) ? "is-dense" : ""}`} data-load={load} id={`p${n}`} style={hue(productHue(p))}>
      <Scene set="niche" flip={flip}><Stage p={p} l={l} flip={flip} /></Scene>
      <p className="mag-prod__brand" lang="en" dir="ltr">{p.brand}</p>
      <div className="mag-prod__body">
        <header className="mag-run"><b>{brand.shortName[l]}</b><span>{catsOf(p).map((c) => catName(c, l)).join(l === "ar" ? "، " : ", ")}</span></header>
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
                  <td>{sizeLabel(v, l)}</td><td>{packType(v, l)}</td>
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
