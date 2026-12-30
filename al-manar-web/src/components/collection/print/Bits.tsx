import type { CSSProperties, ReactNode } from "react";
import { renderSVG } from "uqr";
import type { Locale } from "@/i18n/config";
import { brand } from "@/config/brand";
import { realScale, type CollectionProduct, type Pack } from "@/data/collection";
import sets from "@/data/catalog-sets.json";
import tints from "@/data/collection/print-tints.json";
import { PackFigure } from "@/components/collection/PackFigure";
import { asset } from "@/lib/asset";
import { whatsappUrl } from "@/lib/whatsapp";

export const num = (n: number, l: Locale) => new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(n);
export const css = (o: Record<string, string | number>) => o as CSSProperties;

/** Header and footer of the plain pages. */
export function Page({ n, l, run, className = "", children }: { n: number; l: Locale; run: string; className?: string; children: ReactNode }) {
  return (
    <section className={`mag-page ${className}`} id={`p${n}`}>
      <header className="mag-run"><b>{brand.shortName[l]}</b><span>{run}</span></header>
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
  const svg = renderSVG(url, { ecc: "M", border: 2, whiteColor: "#ffffff", blackColor: "#1a1612" });
  return <a className="mag-qr" href={url} aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Yellow turns green when it is made pale or deep, so yellows lean to amber. */
const warm = (h: number) => (h > 84 && h < 118 ? 82 : h);

/** A product's wall colour, taken from its own pack (scripts/build-catalog-tints.mjs). */
export const productHue = (p: CollectionProduct) => warm((tints as Record<string, { hue: number }>)[p.id]?.hue ?? 75);

/** The oklch hue of a hex colour. */
export function hexHue(hex: string, exact = false) {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const L = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), M = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), S = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const h = Math.round((Math.atan2(0.0259040371 * L + 0.7827717662 * M - 0.808675766 * S, 1.9779984951 * L - 2.428592205 * M + 0.4505937099 * S) * 180) / Math.PI + 360) % 360;
  return exact ? h : warm(h);
}

export type SetName = "niche" | "step1" | "step2" | "cover";
type Spot = [number, number];

/** A rendered sunlit set, its wall painted in the page's --wash. `flip` mirrors it, light and all. */
export function Scene({ set, flip, children }: { set: SetName; flip?: boolean; children?: ReactNode }) {
  const url = (s: string) => `url(${asset(`/media/catalog-sets/${set}${s}.webp`)})`;
  return (
    <div className={`mag-set is-${set} ${flip ? "is-flip" : ""}`} data-flatten>
      <div className="mag-set__pic" style={css({ "--pic": url(""), "--mask": url("-mask") })} aria-hidden="true"><i /></div>
      {children}
    </div>
  );
}

/** Where packs stand in a set: mm from its left and bottom edges, mirrored with it. */
export function spot(set: SetName, at: string, flip?: boolean): Spot {
  const s = sets[set] as unknown as Record<string, Spot> & { w: number };
  const [x, y] = s[at];
  return [flip ? s.w - x : x, y];
}

export type Item = { p: CollectionProduct; v: Pack };
/** On a page of its own a small pack may stand somewhat larger than life beside a drum's page, but never as large as the drum. */
const softScale = (v: Pack) => realScale(v) ** 0.6;
const wide = ({ v }: Item, scale = realScale) => (scale(v) * v.box.w) / v.box.h;

export function Figure({ item: { p, v }, l, large, scale }: { item: Item; l: Locale; large?: boolean; scale: number }) {
  return (
    <li className="mag-fig" style={css({ "--s": scale, "--bw": v.box.w, "--bh": v.box.h })}>
      <span className="cx-ladder__fig"><PackFigure product={p} pack={v} locale={l} size={large ? "large" : "small"} sizes="380px" className="is-on" scale={scale} /></span>
    </li>
  );
}

/**
 * One straight row of packs at their real sizes: `drum` is the height in mm a 25 kg drum would have, less when the row must fit `width`.
 * `at` stands its middle on a spot; `soft` narrows the difference where the smallest would be lost.
 */
export function Row({ items, l, width, drum, gap = 3, at, soft }: { items: Item[]; l: Locale; width: number; drum: number; gap?: number; at?: Spot; soft?: boolean }) {
  const scale = soft ? softScale : realScale;
  const H = Math.min(drum, (width - gap * (items.length - 1)) / items.reduce((n, x) => n + wide(x, scale), 0));
  return (
    <ul className={`mag-row ${at ? "is-placed" : ""}`} style={css({ "--H": `${H.toFixed(2)}mm`, gap: `${gap}mm`, ...(at ? { left: `${at[0].toFixed(2)}mm`, bottom: `${at[1].toFixed(2)}mm` } : {}) })}>
      {items.map((x) => <Figure key={x.v.id} item={x} l={l} large={items.length < 6} scale={scale(x.v)} />)}
    </ul>
  );
}

/** The packs of one product on the round plinth, at their real sizes beside each other: the largest behind, the smaller ones in front of it. */
export function Stage({ p, l, flip }: { p: CollectionProduct; l: Locale; flip?: boolean }) {
  const items = [...p.variants].sort((a, b) => realScale(a) - realScale(b)).map((v) => ({ p, v }));
  const [x, y] = spot("niche", "floor", flip);
  const big = items[items.length - 1], front = items.slice(0, -1);
  if (!front.length) return <Row items={items} l={l} width={94} drum={104} soft at={[x, y]} />;
  // the largest pack is as tall as it would be on a page alone, unless the group gets too wide
  const alone = (104 * softScale(big.v)) / realScale(big.v);
  const put = (i: Item[], drum: number, at: Spot) => <Row key={i[0].v.id} items={i} l={l} width={400} drum={drum} gap={2} at={at} />;
  if (front.length === 1) {
    const [b, s] = [wide(big), wide(front[0])], H = Math.min(alone, 106 / (b + s * 0.84)), span = (b + s * 0.84) * H;
    return <>{put([big], H, [x - span / 2 + (b * H) / 2, y + 3])}{put(front, H, [x + span / 2 - (s * H) / 2, y - 5])}</>;
  }
  const H = Math.min(alone * 0.92, 94 / front.reduce((n, i) => n + wide(i), 0.04));
  if (big.v.packaging === "plastic_tub") return <>{put(front, H, [x, y])}{put([big], H, [x, y + Math.max(...front.map(({ v }) => realScale(v))) * H * 0.965])}</>;
  return <>{put([big], H, [x, y + 7])}{front.map((f, i) => put([f], H, [x + (i ? 1 : -1) * Math.min(wide(big) * H * 0.42, 49 - (wide(f) * H) / 2), y - 5]))}</>;
}
