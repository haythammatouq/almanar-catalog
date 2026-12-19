import type { Locale } from "@/i18n/config";
import { hero as H } from "@/content/hero";
import { findPack, getCategory, packImage } from "@/data/collection";
import { asset } from "@/lib/asset";
import { HeroBanners } from "../hero/HeroBanners";
import { HeroGo } from "../hero/HeroGo";
import "../hero/hero.css";

const ICONS = {
  since: "M12 3v3M12 18v3M3 12h3M18 12h3M12 8v4l2.5 2.5M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
  quality: "m8.5 12 2.5 2.5 4.5-5M12 3l7.5 3v5.5c0 4.5-3 7.8-7.5 9.5-4.5-1.7-7.5-5-7.5-9.500V6L12 3Z",
  complete: "M4 4h16v5H4zM12 9v3h-1.500v9h3v-9H12M20 6.500h1.5",
  support: "M4 13v-1a8 8 0 0 1 16 0v1M4 13h3v6H5.500A1.5 1.5 0 0 1 4 17.500V13ZM20 13h-3v6h1.500a1.5 1.5 0 0 0 1.5-1.500V13ZM18.5 19c0 1.5-2 2.5-5 2.5",
} as const;

/**
 * The first page, after the company owner's example (2026-12-19): independent banners, a shelf with a real pack for
 * every category of the catalog, three spaces to find a colour for, and the company's four promises. It is drawn on
 * light paper in both themes, as in the example. Nothing here needs WebGL.
 */
export function Hero({ locale: l }: { locale: Locale }) {
  return (
    <section id="top" className="first" data-wa-hide aria-labelledby="hero-title">
      <HeroBanners locale={l} />

      <nav className="first__shelf" aria-labelledby="first-shelf">
        <h2 id="first-shelf" className="visually-hidden">{H.shelf[l]}</h2>
        <ul role="list">
          {H.shelfPacks.map(([cat, id]) => {
            const { v } = findPack(id)!;
            const c = getCategory(cat)!;
            return (
              <li key={cat}>
                <HeroGo to={{ text: c.name, category: cat }} locale={l} className="first__cat">
                  {/* eslint-disable-next-line @next/next/no-img-element -- static export, pre-sized WebP copies */}
                  <img src={packImage(v).small} width={480} height={480} alt="" loading="lazy" decoding="async" />
                  <span>{c.name[l]}</span>
                </HeroGo>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="first__spaces">
        <h2 className="first__h">{H.spacesTitle[l]}</h2>
        <ul role="list">
          {H.spaces.map((s) => (
            <li key={s.id}>
              <HeroGo to={{ text: s.title, section: s.section, category: s.category }} locale={l} className="first__space">
                {/* eslint-disable-next-line @next/next/no-img-element -- static export, pre-sized WebP copies */}
                <img src={asset(`/media/banners/space-${s.id}.webp`)} width={900} height={600} alt="" loading="lazy" decoding="async" />
                <span><strong>{s.title[l]}</strong><small>{s.note[l]}</small></span>
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg>
              </HeroGo>
            </li>
          ))}
        </ul>
      </div>

      <ul className="first__promises" role="list">
        {H.promises.map((p) => (
          <li key={p.id}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[p.id]} /></svg>{p.text[l]}</li>
        ))}
      </ul>
    </section>
  );
}

/** Splits text into word spans for [data-words] scrubbing; the sentence stays one readable text node per word. */
export function Words({ text }: { text: string }) {
  const parts = text.split(/(\s+)/);
  return <>{parts.map((p, i) => (/^\s+$/.test(p) ? p : <span className="w" key={i}>{p}</span>))}</>;
}
