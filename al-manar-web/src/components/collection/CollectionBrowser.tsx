"use client";

import { useDeferredValue, useMemo, useRef } from "react";
import type { Locale } from "@/i18n/config";
import { collection as C } from "@/content/collection";
import {
  brandId, brands, categories, packCount, packOf, products, searchText, sizeClass, type CollectionProduct, type SizeClass,
} from "@/data/collection";
import { matches } from "@/lib/search";
import { useQuery } from "@/lib/query-state";
import { PackCard } from "./PackCard";
import { PackFigure } from "./PackFigure";

const SIZES: SizeClass[] = ["small", "medium", "large"];
const list = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);
const toggle = (arr: string[], id: string) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
const fmt = (n: number, l: Locale) => new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(n);

/**
 * The catalog: brand plates, a sticky search-and-filter bar (category, brand, pack size; all
 * multi-select, combined with AND across groups), and the results grouped by brand. Filters live in
 * the URL (?q=&cat=&brand=&size=), so every view is a shareable link. A product listed in several
 * categories still appears once. On small screens the filters open in a modal sheet.
 */
export function CollectionBrowser({ locale: l }: { locale: Locale }) {
  const [query, setQuery] = useQuery();
  const q = query.get("q") ?? "";
  const dq = useDeferredValue(q);
  const cats = list(query.get("cat")).filter((id) => categories.some((c) => c.id === id));
  const brandSel = list(query.get("brand")).filter((id) => brands.some((b) => b.id === id));
  const sizes = list(query.get("size")).filter((s): s is SizeClass => SIZES.includes(s as SizeClass));
  const sheet = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLDivElement>(null);

  const hay = useMemo(() => new Map(products.map((p) => [p.id, searchText(p)])), []);

  /** Each filter group, skipping one group, so every chip can show how many products it would give. */
  const pass = (p: CollectionProduct, skip?: "cat" | "brand" | "size") =>
    matches(dq, hay.get(p.id)!) &&
    (skip === "cat" || !cats.length || p.categoryIds.some((c) => cats.includes(c))) &&
    (skip === "brand" || !brandSel.length || brandSel.includes(brandId(p.brand))) &&
    (skip === "size" || !sizes.length || p.variants.some((v) => sizes.includes(sizeClass(v))));

  const shown = products.filter((p) => pass(p));
  const groups = brands.map((b) => ({ ...b, items: shown.filter((p) => brandId(p.brand) === b.id) })).filter((g) => g.items.length);
  const shownPacks = shown.reduce((n, p) => n + p.variants.length, 0);
  const active = cats.length + brandSel.length + sizes.length + (q ? 1 : 0);

  const setList = (key: string, arr: string[]) => setQuery({ [key]: arr.join(",") || null });
  const clear = () => setQuery({ q: null, cat: null, brand: null, size: null });
  const pickBrand = (id: string) => {
    setList("brand", brandSel.length === 1 && brandSel[0] === id ? [] : [id]);
    results.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };

  const filterGroups = (
    <>
      <fieldset className="cx-group">
        <legend>{C.category[l]}</legend>
        <div className="cx-chips">
          {categories.map((c) => {
            const n = products.filter((p) => pass(p, "cat") && p.categoryIds.includes(c.id)).length;
            const on = cats.includes(c.id);
            return (
              <button key={c.id} type="button" className="cx-chip" aria-pressed={on} disabled={!n && !on} onClick={() => setList("cat", toggle(cats, c.id))}>
                {c.name[l]}<span className="cx-chip__n">{fmt(n, l)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="cx-group">
        <legend>{C.brand[l]}</legend>
        <div className="cx-chips">
          {brands.map((b) => {
            const n = products.filter((p) => pass(p, "brand") && brandId(p.brand) === b.id).length;
            const on = brandSel.includes(b.id);
            return (
              <button key={b.id} type="button" className="cx-chip cx-chip--brand" aria-pressed={on} disabled={!n && !on} onClick={() => setList("brand", toggle(brandSel, b.id))}>
                <span lang="en">{b.name}</span><span className="cx-chip__n">{fmt(n, l)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="cx-group">
        <legend>{C.size[l]}</legend>
        <div className="cx-chips cx-chips--sizes">
          {SIZES.map((s, i) => {
            const n = products.filter((p) => pass(p, "size") && p.variants.some((v) => sizeClass(v) === s)).length;
            const on = sizes.includes(s);
            return (
              <button key={s} type="button" className="cx-chip cx-chip--size" aria-pressed={on} disabled={!n && !on} onClick={() => setList("size", toggle(sizes, s))}>
                <span className="cx-size-icon" data-k={i} aria-hidden="true"><i /></span>
                {C.sizeClass[s][l]}<span className="cx-chip__n">{fmt(n, l)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
    </>
  );

  return (
    <>
      {/* brand plates */}
      <section className="cx-brands wrap" aria-labelledby="cx-brands-title">
        <h2 id="cx-brands-title" className="cx-kicker">{C.brandsTitle[l]}</h2>
        <ul className="cx-brands__list" role="list">
          {brands.map((b) => {
            const ps = products.filter((p) => p.brand === b.name);
            const hero = ps.map((p) => ({ p, v: packOf(p) })).sort((a, z) => z.p.variants.length - a.p.variants.length)[0];
            const packs = ps.reduce((n, p) => n + p.variants.length, 0);
            const on = brandSel.includes(b.id);
            return (
              <li key={b.id}>
                <button type="button" className="cx-plate" aria-pressed={on} onClick={() => pickBrand(b.id)}>
                  <span className="cx-plate__stage pk-stage" aria-hidden="true">
                    <span className="pk-stage__light" />
                    {hero && <PackFigure product={hero.p} pack={hero.v} locale={l} className="is-on" />}
                  </span>
                  <span className="cx-plate__name" lang="en">{b.name}</span>
                  <span className="cx-plate__meta">
                    {fmt(ps.length, l)} {C.brandProducts[l]} · {fmt(packs, l)} {C.brandPacks[l]}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* sticky toolbar */}
      <div className="cx-bar" role="search">
        <div className="wrap cx-bar__in">
          <label className="cx-search">
            <span className="visually-hidden">{C.searchLabel[l]}</span>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            <input
              type="search"
              value={q}
              placeholder={C.search[l]}
              onChange={(e) => setQuery({ q: e.target.value })}
              enterKeyHint="search"
              autoComplete="off"
            />
            {q && <button type="button" className="cx-search__x" onClick={() => setQuery({ q: null })} aria-label={C.clear[l]}>×</button>}
          </label>
          <div className="cx-bar__cats" aria-label={C.category[l]}>
            <button type="button" className="cx-tab" aria-pressed={!cats.length} onClick={() => setList("cat", [])}>{C.all[l]}</button>
            {categories.map((c) => (
              <button key={c.id} type="button" className="cx-tab" aria-pressed={cats.includes(c.id)} onClick={() => setList("cat", toggle(cats, c.id))}>{c.name[l]}</button>
            ))}
          </div>
          <button type="button" className="cx-bar__more" onClick={() => sheet.current?.showModal()} aria-haspopup="dialog">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" /><circle cx="10" cy="17" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
            {C.filters[l]}{active > 0 && <span className="cx-bar__count">{fmt(active, l)}</span>}
          </button>
        </div>
      </div>

      <div className="wrap cx-body" ref={results}>
        <aside className="cx-side" aria-label={C.filters[l]}>{filterGroups}</aside>

        <div className="cx-results">
          <div className="cx-summary" aria-live="polite">
            <p>
              <strong>{fmt(shown.length, l)}</strong> {C.results[l]} · {fmt(shownPacks, l)} {C.shownPacks[l]}
              {shownPacks !== packCount && <span className="muted"> / {fmt(packCount, l)}</span>}
            </p>
            {active > 0 && (
              <ul className="cx-active" role="list">
                {q && <li><button type="button" onClick={() => setQuery({ q: null })}>“{q}” <span aria-hidden="true">×</span></button></li>}
                {cats.map((id) => <li key={id}><button type="button" onClick={() => setList("cat", toggle(cats, id))}>{categories.find((c) => c.id === id)!.name[l]} <span aria-hidden="true">×</span></button></li>)}
                {brandSel.map((id) => <li key={id}><button type="button" onClick={() => setList("brand", toggle(brandSel, id))}><span lang="en">{brands.find((b) => b.id === id)!.name}</span> <span aria-hidden="true">×</span></button></li>)}
                {sizes.map((s) => <li key={s}><button type="button" onClick={() => setList("size", toggle(sizes, s))}>{C.sizeClass[s][l]} <span aria-hidden="true">×</span></button></li>)}
                <li><button type="button" className="cx-active__clear" onClick={clear}>{C.clear[l]}</button></li>
              </ul>
            )}
          </div>

          {groups.length ? groups.map((g) => (
            <section key={g.id} className="cx-brand" aria-labelledby={`cx-b-${g.id}`}>
              <header className="cx-brand__head">
                <h2 id={`cx-b-${g.id}`} lang="en">{g.name}</h2>
                <span className="cx-brand__rule" aria-hidden="true" />
                <p>{fmt(g.items.length, l)} {C.brandProducts[l]} · {fmt(g.items.reduce((n, p) => n + p.variants.length, 0), l)} {C.brandPacks[l]}</p>
              </header>
              <ul className="cx-grid" role="list">
                {g.items.map((p, i) => <li key={p.id}><PackCard product={p} locale={l} index={i} /></li>)}
              </ul>
            </section>
          )) : (
            <div className="cx-empty">
              <p>{C.empty[l]}</p>
              <button type="button" className="btn" onClick={clear}>{C.clear[l]}</button>
            </div>
          )}
        </div>
      </div>

      <dialog ref={sheet} className="cx-sheet" aria-labelledby="cx-sheet-title" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="cx-sheet__in">
          <header className="cx-sheet__head">
            <h2 id="cx-sheet-title">{C.filters[l]}</h2>
            <button type="button" className="cx-sheet__x" onClick={() => sheet.current?.close()} aria-label={C.close[l]}>×</button>
          </header>
          <div className="cx-sheet__body">{filterGroups}</div>
          <footer className="cx-sheet__foot">
            <button type="button" className="cx-sheet__clear" onClick={clear} disabled={!active}>{C.clear[l]}</button>
            <button type="button" className="btn btn--ink" onClick={() => sheet.current?.close()}>
              {C.done[l]} ({fmt(shown.length, l)})
            </button>
          </footer>
        </div>
      </dialog>
    </>
  );
}
