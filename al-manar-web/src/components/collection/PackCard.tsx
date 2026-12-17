"use client";

import { useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { collection as C } from "@/content/collection";
import { getCategory, packLabel, packOf, packsBySize, type CollectionProduct } from "@/data/collection";
import { PackFigure } from "./PackFigure";
import { FlyLink } from "./fx/FlyLink";
import { addToPail } from "./Pail";

/**
 * A product in the grid: a lit stage with the pack at its relative scale and, below, every pack of the
 * product as a size chip. Choosing a chip swaps the pack on the stage and carries the choice into the
 * product page (?v=). One card per product, whatever categories it belongs to.
 */
export function PackCard({ product: p, locale: l, index = 0 }: { product: CollectionProduct; locale: Locale; index?: number }) {
  const [sel, setSel] = useState(p.defaultVariantId);
  const pack = packOf(p, sel);
  const packs = packsBySize(p);
  const primary = getCategory(p.categoryId);
  const href = `/${l}/products/${p.slug}${pack.id !== p.defaultVariantId ? `?v=${pack.id}` : ""}`;
  const nameId = `pk-${p.id}`;
  const card = useRef<HTMLElement>(null);

  return (
    <article className="pk-card" aria-labelledby={nameId} style={{ "--i": index } as React.CSSProperties} data-fly-root ref={card}>
      <FlyLink pack={pack.id} href={href} className="pk-card__stage pk-stage" tabIndex={-1} aria-hidden="true">
        <span className="pk-stage__light" />
        <span className="pk-stage__floor" />
        {packs.map((v) => (
          <PackFigure key={v.id} product={p} pack={v} locale={l} className={v.id === pack.id ? "is-on" : ""} />
        ))}
        <span className="pk-card__brand">{p.brand}</span>
      </FlyLink>
      <div className="pk-card__body">
        {primary && <p className="pk-card__cat">{primary.name[l]}</p>}
        <h3 className="pk-card__name" id={nameId}>
          <FlyLink pack={pack.id} href={href}>{p.name[l]}</FlyLink>
        </h3>
        <p className="pk-card__alt" lang={l === "ar" ? "en" : "ar"}>{p.name[l === "ar" ? "en" : "ar"]}</p>
        <p className="pk-card__sum">{p.description[l]}</p>
        <div className="pk-card__sizes" role="radiogroup" aria-label={`${C.chooseSize[l]}: ${p.name[l]}`}>
          {packs.map((v) => (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={v.id === pack.id}
              className="pk-chip"
              onClick={() => setSel(v.id)}
            >
              {packLabel(v, l)}
            </button>
          ))}
        </div>
        <button
          type="button" className="pk-card__add"
          aria-label={`${C.pail.addPack[l]}: ${p.name[l]} — ${packLabel(pack, l)}`}
          onClick={() => addToPail(pack.id, card.current?.querySelector<HTMLImageElement>(".pk-card__stage .pk-fig.is-on") ?? null)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14l-1.4 10.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8Z M5 9c0-6 14-6 14 0" /><path d="M12 12v5M9.5 14.5h5" /></svg>
        </button>
      </div>
    </article>
  );
}
