"use client";

import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from "react";
import type { Locale } from "@/i18n/config";
import { brand as company } from "@/config/brand";
import { collection as C } from "@/content/collection";
import { packFull, packType } from "@/content/packaging";
import { packImage, packLabel, packName, packOf, packsBySize, type CollectionProduct } from "@/data/collection";
import { useQuery } from "@/lib/query-state";
import { whatsappUrl } from "@/lib/whatsapp";
import { PackFigure } from "./PackFigure";
import { land } from "./fx/flight";
import { addToPail } from "./Pail";

/**
 * The product hero: a large lit stage with the selected pack, the size lineup (every pack of the
 * product standing side by side at relative scale, each one a choice), and the inquiry for exactly
 * that pack. The choice is variant.id in ?v=, so the URL is shareable; an absent or unknown id falls
 * back to the product's default pack. Switching never reloads the page.
 */
export function ProductDetail({ product: p, locale: l, children, titleAs: Title = "h1", titleId }: { product: CollectionProduct; locale: Locale; children?: React.ReactNode; titleAs?: "h1" | "h2"; titleId?: string }) {
  const [query, setQuery] = useQuery();
  const pack = packOf(p, query.get("v"));
  const packs = packsBySize(p);
  const group = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const arrived = useRef(pack.id);

  // A pack flying in from the catalog lands on this stage.
  useLayoutEffect(() => {
    land(arrived.current, stage.current?.querySelector<HTMLImageElement>(".pk-fig.is-on") ?? null);
  }, []);
  const label = packFull(pack, l);
  const name = packName(p, pack, l);

  // Warm the cache with the other packs of this product, so a switch is instant.
  useEffect(() => {
    const t = setTimeout(() => p.variants.forEach((v) => { const i = new Image(); i.src = packImage(v).large; }), 600);
    return () => clearTimeout(t);
  }, [p]);

  const choose = (id: string) => setQuery({ v: id === p.defaultVariantId ? null : id });

  /** Arrow keys move the choice within the lineup (radio-group pattern), honouring reading direction. */
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys = l === "ar" ? { next: "ArrowLeft", prev: "ArrowRight" } : { next: "ArrowRight", prev: "ArrowLeft" };
    const i = packs.findIndex((v) => v.id === pack.id);
    let j = -1;
    if (e.key === keys.next || e.key === "ArrowDown") j = (i + 1) % packs.length;
    else if (e.key === keys.prev || e.key === "ArrowUp") j = (i - 1 + packs.length) % packs.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = packs.length - 1;
    if (j < 0) return;
    e.preventDefault();
    choose(packs[j].id);
    group.current?.querySelectorAll<HTMLElement>("[role=radio]")[j]?.focus();
  };

  const message = l === "ar"
    ? `مرحبًا، أرغب بالاستفسار عن ${packName(p, pack, "ar")} (${p.brand}) — العبوة: ${label}. رمز العبوة: ${pack.id}.`
    : `Hello, I would like to ask about ${packName(p, pack, "en")} (${p.brand}) — pack: ${label}. Pack ref: ${pack.id}.`;

  return (
    <div className="pd">
      <div className="pd__stage pk-stage pk-stage--hero" ref={stage}>
        <span className="pk-stage__light" />
        <span className="pk-stage__beam" />
        <span className="pk-stage__floor" />
        {p.variants.map((v) => (
          <PackFigure key={v.id} product={p} pack={v} locale={l} size="large" priority={v.id === pack.id} className={v.id === pack.id ? "is-on" : ""} />
        ))}
        <p className="pd__badge" aria-live="polite">
          <span className="pd__badge-k">{C.selected[l]}</span>
          <span className="pd__badge-v">{label}</span>
          {name !== p.name[l] && <span className="pd__badge-n">{name}</span>}
        </p>
      </div>

      <div className="pd__info">
        <p className="pd__brand"><span lang="en">{p.brand}</span></p>
        <Title className="pd__title" id={titleId}>{p.name[l]}</Title>
        <p className="pd__alt" lang={l === "ar" ? "en" : "ar"}>{p.name[l === "ar" ? "en" : "ar"]}</p>
        <p className="pd__lede">{p.description[l]}</p>
        {(pack.colors || pack.colorsNote) && (
          <p className="pd__colors">
            {pack.colors ? (
              <><span className="pd__colors-k">{C.colors[l]}</span>{pack.colors.map((c) => <span key={c.en} className="pd__color">{c[l]}</span>)}</>
            ) : C.manyColors[l]}
          </p>
        )}

        <div className="pd__choose">
          <h2 className="pd__h" id="pd-sizes">{C.chooseSize[l]}</h2>
          <div className="pd__lineup" role="radiogroup" aria-labelledby="pd-sizes" ref={group} onKeyDown={onKey}>
            {packs.map((v) => {
              const on = v.id === pack.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on ? 0 : -1}
                  className="pd__opt"
                  onClick={() => choose(v.id)}
                >
                  <span className="pd__opt-stage pk-stage" aria-hidden="true">
                    <PackFigure product={p} pack={v} locale={l} className="is-on" />
                  </span>
                  <span className="pd__opt-label">{packLabel(v, l)}<small>{packType(v, l)}</small></span>
                </button>
              );
            })}
          </div>
          {packs.length > 1 && <p className="pd__note">{C.lineupNote[l]}</p>}
        </div>

        <div className="pd__ask">
          <a className="pd__cta" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
            <span>{C.ask[l]}</span>
            <span className="pd__cta-pack">{label}</span>
          </a>
          <button
            type="button" className="pd__add"
            onClick={() => addToPail(pack.id, stage.current?.querySelector<HTMLImageElement>(".pk-fig.is-on") ?? null)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14l-1.4 10.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8Z M5 9c0-6 14-6 14 0" /><path d="M12 12v5M9.5 14.5h5" /></svg>
            {C.pail.add[l]}
          </button>
          <a className="pd__call" href={company.contact.phoneHref}>{C.call[l]}</a>
        </div>

        {children}
      </div>
    </div>
  );
}
