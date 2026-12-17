"use client";

import Link from "next/link";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import { collection as C } from "@/content/collection";
import { getCategory, isConfirmed, packLabel, packOf, packsBySize, sizeSource, type CollectionProduct } from "@/data/collection";
import { PackFigure } from "./PackFigure";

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

  return (
    <article className="pk-card" aria-labelledby={nameId} style={{ "--i": index } as React.CSSProperties}>
      <Link href={href} className="pk-card__stage pk-stage" tabIndex={-1} aria-hidden="true">
        <span className="pk-stage__light" />
        <span className="pk-stage__floor" />
        {packs.map((v) => (
          <PackFigure key={v.id} product={p} pack={v} locale={l} className={v.id === pack.id ? "is-on" : ""} />
        ))}
        <span className="pk-card__brand">{p.brand}</span>
      </Link>
      <div className="pk-card__body">
        {primary && <p className="pk-card__cat">{primary.name[l]}</p>}
        <h3 className="pk-card__name" id={nameId}>
          <Link href={href}>{p.name[l]}</Link>
        </h3>
        <p className="pk-card__alt" lang={l === "ar" ? "en" : "ar"}>{p.name[l === "ar" ? "en" : "ar"]}</p>
        <div className="pk-card__sizes" role="radiogroup" aria-label={`${C.chooseSize[l]}: ${p.name[l]}`}>
          {packs.map((v) => (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={v.id === pack.id}
              className={`pk-chip${isConfirmed(v) ? " pk-chip--printed" : ""}`}
              onClick={() => setSel(v.id)}
            >
              {packLabel(v, l)}
            </button>
          ))}
        </div>
        <p className="pk-card__status">
          <span className={isConfirmed(pack) ? "pk-dot pk-dot--ok" : "pk-dot"} aria-hidden="true" />
          {{ label: C.confirmed, company: C.confirmedCompany, none: C.unconfirmed }[sizeSource(pack) ?? "none"][l]}
        </p>
      </div>
    </article>
  );
}
