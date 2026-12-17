"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import type { Locale } from "@/i18n/config";
import { brand as company } from "@/config/brand";
import { collection as C } from "@/content/collection";
import { isConfirmed, packImage, packLabel, packName, packOf, packsBySize, sizeSource, type CollectionProduct, type Pack } from "@/data/collection";
import { useQuery } from "@/lib/query-state";
import { whatsappUrl } from "@/lib/whatsapp";
import { PackFigure } from "./PackFigure";

/**
 * The product hero: a large lit stage with the selected pack, the size lineup (every pack of the
 * product standing side by side at relative scale, each one a choice), and the inquiry for exactly
 * that pack. The choice is variant.id in ?v=, so the URL is shareable; an absent or unknown id falls
 * back to the product's default pack. Switching never reloads the page.
 */
export function ProductDetail({ product: p, locale: l, children }: { product: CollectionProduct; locale: Locale; children?: React.ReactNode }) {
  const [query, setQuery] = useQuery();
  const pack = packOf(p, query.get("v"));
  const packs = packsBySize(p);
  const group = useRef<HTMLDivElement>(null);
  const label = packLabel(pack, l);
  const name = packName(p, pack, l);
  const status = (v: Pack) => ({ label: C.confirmed, company: C.confirmedCompany, none: C.unconfirmed })[sizeSource(v) ?? "none"][l];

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
      <div className="pd__stage pk-stage pk-stage--hero">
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
        <h1 className="pd__title">{p.name[l]}</h1>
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
                  <span className="pd__opt-label">{packLabel(v, l)}</span>
                  <span className={`pd__opt-k${isConfirmed(v) ? " is-ok" : ""}`}>{status(v)}</span>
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
          <a className="pd__call" href={company.contact.phoneHref}>{C.call[l]}</a>
        </div>

        {children}
      </div>
    </div>
  );
}
