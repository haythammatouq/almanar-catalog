import type { CSSProperties, ReactNode } from "react";
import { renderSVG } from "uqr";
import type { Locale } from "@/i18n/config";
import { brand } from "@/config/brand";
import { packScale, type CollectionProduct, type Pack } from "@/data/collection";
import { PackFigure } from "@/components/collection/PackFigure";
import { whatsappUrl } from "@/lib/whatsapp";

export const num = (n: number, l: Locale) => new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(n);
export const num2 = (n: number, l: Locale) => num(n, l).padStart(2, l === "ar" ? "٠" : "0");
export const css = (o: Record<string, string | number>) => o as CSSProperties;

/** Header and footer of the paper pages. */
export function Page({ n, l, run, className = "", children }: { n: number; l: Locale; run: string; className?: string; children: ReactNode }) {
  return (
    <section className={`mag-page mag-paper ${className}`} id={`p${n}`}>
      <header className="mag-run"><b>{brand.shortName[l]}</b><span>{run}</span><i>{num2(n, l)}</i></header>
      {children}
      <Foot n={n} l={l} />
    </section>
  );
}

export function Foot({ n, l }: { n: number; l: Locale }) {
  return <footer className="mag-foot"><span>EST. {brand.established}</span><span dir="ltr">{brand.contact.phoneIntl}</span><span className="mag-foot__n">{num(n, l)}</span></footer>;
}

/** A WhatsApp code: it carries only the company's number and a ready message, so a printed copy never goes out of date. */
export function Qr({ message, label }: { message: string; label: string }) {
  const url = whatsappUrl(message);
  const svg = renderSVG(url, { ecc: "M", border: 2, whiteColor: "#fffdf8", blackColor: "#0b0a09" });
  return <a className="mag-qr" href={url} aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Light for a brand's pages: its own colour, except that dimmed yellow turns olive, so yellows glow amber; near-black blues are lifted. */
export function glow(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  if (r > g && g > r * 0.65 && b < g * 0.5) return "#c4841d";
  return Math.max(r, g, b) < 130 ? `color-mix(in oklab, ${hex} 55%, #5a6ad8)` : hex;
}

export type Item = { p: CollectionProduct; v: Pack };
const wide = ({ v }: Item) => (packScale(v) * v.box.w) / v.box.h;

export function Figure({ item: { p, v }, l, large }: { item: Item; l: Locale; large?: boolean }) {
  return (
    <li className="mag-fig" style={css({ "--s": packScale(v), "--bw": v.box.w, "--bh": v.box.h })}>
      <span className="cx-ladder__fig"><PackFigure product={p} pack={v} locale={l} size={large ? "large" : "small"} sizes="380px" className="is-on" /></span>
    </li>
  );
}

/** One straight row of packs that always fits `width` mm; packs at most `max` mm tall. */
export function Row({ items, l, width, max, gap = 3 }: { items: Item[]; l: Locale; width: number; max: number; gap?: number }) {
  const top = Math.max(...items.map(({ v }) => packScale(v)));
  const H = Math.min(max / top, (width - gap * (items.length - 1)) / items.reduce((n, x) => n + wide(x), 0));
  return <ul className="mag-row" style={css({ "--H": `${H.toFixed(2)}mm`, gap: `${gap}mm` })}>{items.map((x) => <Figure key={x.v.id} item={x} l={l} large={items.length < 6} />)}</ul>;
}

/**
 * The packs of one product on a lit plinth, at their relative sizes. Three packs stand in two tiers:
 * the largest behind on a taller plinth, or, for low tubs, on top of the other two.
 */
/** Top of the gold ring, so it frames the packs whatever their height (the floor is 165 mm down). */
export const ringTop = (h: number) => `${Math.min(75, Math.max(44, 165 - h - 26)).toFixed(1)}mm`;

export function Stage({ p, l }: { p: CollectionProduct; l: Locale }) {
  const items = [...p.variants].sort((a, b) => packScale(a) - packScale(b)).map((v) => ({ p, v }));
  if (items.length !== 3) {
    const top = Math.max(...items.map(({ v }) => packScale(v)));
    const h = Math.min(96, (top * (88 - 3 * (items.length - 1))) / items.reduce((n, x) => n + wide(x), 0));
    return <><i className="mag-ring" style={css({ "--ring": ringTop(h) })} aria-hidden="true" /><div className="mag-plinth"><Row items={items} l={l} width={88} max={96} /></div></>;
  }
  const front = items.slice(0, 2), back = items[2];
  const H = Math.min(88 / front.reduce((n, x) => n + wide(x), 0.06), 74 / packScale(back.v));
  const tub = back.v.packaging === "plastic_tub";
  const frontTop = Math.max(...front.map(({ v }) => packScale(v))) * H;
  const rise = tub ? frontTop * 0.965 : frontTop * 0.97;
  return (
    <><i className="mag-ring" style={css({ "--ring": ringTop(rise + packScale(back.v) * H) })} aria-hidden="true" />
    <div className={`mag-plinth ${tub ? "is-stack" : "is-tier"}`} style={css({ "--H": `${H.toFixed(2)}mm`, "--rise": `${rise.toFixed(2)}mm` })}>
      <ul className="mag-row mag-row--back"><Figure item={back} l={l} large /></ul>
      <ul className="mag-row">{front.map((x) => <Figure key={x.v.id} item={x} l={l} large />)}</ul>
    </div></>
  );
}
