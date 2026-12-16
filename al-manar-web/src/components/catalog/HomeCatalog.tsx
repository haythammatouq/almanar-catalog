"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import type { Locale } from "@/i18n/config";
import { brand } from "@/config/brand";
import { ui } from "@/content/ui";
import { formatSize, type Category, type Product, type Variant } from "@/data/schema";
import { matches } from "@/lib/search";
import { messages, productMessage, whatsappUrl } from "@/lib/whatsapp";
import { ProductOverlay } from "./ProductOverlay";
import "./shop.css";

const noop = () => () => {};
/** true once React has hydrated on the client (lint-safe, no effect). */
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

const sizeKey = (s: Variant["size"]) => `${s.value}${s.unit}`;
const PAGE = 12;

/**
 * The complete catalog on the homepage (the main experience): bilingual search,
 * category filters with live counts, packaging-size filters, active-filter chips,
 * a responsive grid with Load More past 12 products, and a product overlay (no
 * separate pages). Desktop shows the filters in a sticky sidebar; small screens get
 * category chips plus a filter drawer. Products arrive from the repository, so
 * production shows only approved products; dev-only samples are badged everywhere.
 */
export function HomeCatalog({ locale, products, categories, samples }: {
  locale: Locale; products: Product[]; categories: Category[]; samples: boolean;
}) {
  const hydrated = useHydrated();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [size, setSize] = useState<string>("all");
  const [limit, setLimit] = useState(PAGE);
  const [drawer, setDrawer] = useState(false);
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const drawerClose = useRef<HTMLButtonElement>(null);
  const drawerOpener = useRef<HTMLButtonElement>(null);
  /** Slug of the card that opened the overlay; focus returns to it by slug, so a re-rendered grid still works. */
  const lastOpener = useRef<string | null>(null);
  const ids = useId();
  const L = locale;

  const catName = useCallback((id: string) => categories.find((c) => c.id === id)?.name, [categories]);

  const sizes = useMemo(() => {
    const m = new Map<string, Variant["size"]>();
    products.forEach((p) => p.variants.forEach((v) => m.set(sizeKey(v.size), v.size)));
    return [...m.entries()].sort((a, b) => a[1].unit.localeCompare(b[1].unit) || a[1].value - b[1].value);
  }, [products]);

  const bySearch = useCallback((p: Product) => {
    const c = catName(p.categoryId);
    const hay = [p.name.ar, p.name.en, p.short?.ar, p.short?.en, p.description?.ar, p.description?.en, c?.ar, c?.en, p.sku].filter(Boolean).join(" ");
    return matches(q, hay);
  }, [q, catName]);
  const bySize = useCallback((p: Product) => size === "all" || p.variants.some((v) => sizeKey(v.size) === size), [size]);

  /** Products matching search and size: the base for category counts. */
  const pool = useMemo(() => products.filter((p) => bySize(p) && bySearch(p)), [products, bySize, bySearch]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    pool.forEach((p) => m.set(p.categoryId, (m.get(p.categoryId) ?? 0) + 1));
    return m;
  }, [pool]);
  const results = useMemo(() => pool.filter((p) => cat === "all" || p.categoryId === cat), [pool, cat]);
  const shown = results.slice(0, limit);
  const usedCats = categories.filter((c) => products.some((p) => p.categoryId === c.id));

  const filtered = q.trim() !== "" || cat !== "all" || size !== "all";
  const pickCat = (id: string) => { setCat(id); setLimit(PAGE); };
  const pickSize = (k: string) => { setSize(k); setLimit(PAGE); };
  const search = (v: string) => { setQ(v); setLimit(PAGE); };
  const clearAll = () => { setQ(""); setCat("all"); setSize("all"); setLimit(PAGE); setDrawer(false); searchRef.current?.focus(); };
  const sizeLabel = (k: string) => { const s = sizes.find(([key]) => key === k)?.[1]; return s ? formatSize(s, L) : k; };

  // overlay <-> history: ?product=slug, so Back closes it and links can be shared
  const open = (slug: string) => {
    lastOpener.current = slug;
    const url = new URL(window.location.href);
    url.searchParams.set("product", slug);
    window.history.pushState({ amProduct: slug }, "", url);
    setOpenSlug(slug);
  };
  const close = useCallback(() => {
    if (window.history.state?.amProduct) window.history.back();
    else {
      const url = new URL(window.location.href);
      url.searchParams.delete("product");
      window.history.replaceState(null, "", url);
      setOpenSlug(null);
    }
  }, []);
  useEffect(() => {
    const sync = () => {
      const slug = new URL(window.location.href).searchParams.get("product");
      setOpenSlug(slug && products.some((p) => p.slug === slug) ? slug : null);
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [products]);
  useEffect(() => {
    if (openSlug || !lastOpener.current) return;
    const el = document.querySelector<HTMLElement>(`[data-opens="${CSS.escape(lastOpener.current)}"]`);
    lastOpener.current = null;
    el?.focus({ preventScroll: true });
    // The router settles after popstate and can drop focus to <body>; restore it once if so.
    const t = window.setTimeout(() => {
      if (el && (document.activeElement === document.body || !document.activeElement)) el.focus({ preventScroll: true });
    }, 150);
    return () => window.clearTimeout(t);
  }, [openSlug]);

  // mobile filter drawer: focus, Escape, scroll lock
  useEffect(() => {
    if (!drawer) return;
    drawerClose.current?.focus();
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const opener = drawerOpener.current;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawer(false); };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); root.style.overflow = prev; opener?.focus({ preventScroll: true }); };
  }, [drawer]);

  const current = products.find((p) => p.slug === openSlug);

  if (products.length === 0) {
    return (
      <div className="shop__preparing">
        <p>{ui.shop.preparing[L]}</p>
        <div className="btn-row">
          <a className="btn btn--solid" href={whatsappUrl(messages.general[L])} target="_blank" rel="noopener noreferrer">{ui.shop.ask[L]}</a>
          <a className="btn btn--ghost" href={brand.contact.phoneHref}>{ui.shop.call[L]} <bdi dir="ltr">{brand.contact.phoneDisplay}</bdi></a>
        </div>
      </div>
    );
  }

  const activeCount = (cat !== "all" ? 1 : 0) + (size !== "all" ? 1 : 0);

  return (
    <div className="catalog" data-ready={hydrated || undefined}>
      {samples && <p className="shop__samples" role="note">{ui.shop.sample[L]}</p>}

      <div className="finder" role="search">
        <label htmlFor={`${ids}-q`} className="finder__label">{ui.shop.searchLabel[L]}</label>
        <div className="finder__box">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
          <input
            ref={searchRef} id={`${ids}-q`} type="search" value={q} onChange={(e) => search(e.target.value)}
            placeholder={ui.shop.searchHint[L]} aria-describedby={`${ids}-count`} autoComplete="off"
            onKeyDown={(e) => { if (e.key === "Escape" && q) { e.preventDefault(); search(""); } }}
          />
          {q && <button type="button" className="finder__clear" onClick={() => { search(""); searchRef.current?.focus(); }} aria-label={ui.shop.clearSearch[L]}>×</button>}
        </div>
      </div>

      <div className="catalog__body">
        {/* filters: a sticky sidebar on desktop, a drawer on small screens */}
        <aside
          id={`${ids}-filters`} className={`filters${drawer ? " is-open" : ""}`} aria-label={ui.v9.filters[L]}
          {...(drawer ? { role: "dialog", "aria-modal": true } : {})}
        >
          <div className="filters__head">
            <p className="filters__title">{ui.v9.filters[L]}</p>
            <button ref={drawerClose} type="button" className="filters__close" onClick={() => setDrawer(false)}>{ui.shop.close[L]}</button>
          </div>
          <div className="filters__scroll">
            <div className="facet" role="group" aria-label={ui.shop.categories[L]}>
              <p className="facet__title" aria-hidden="true">{ui.shop.categories[L]}</p>
              <button type="button" className="facet__row" aria-pressed={cat === "all"} onClick={() => pickCat("all")}>
                <span>{ui.v9.allCats[L]}</span><span className="facet__n">{pool.length}</span>
              </button>
              {usedCats.map((c) => (
                <button key={c.id} type="button" className="facet__row" aria-pressed={cat === c.id} onClick={() => pickCat(c.id)} disabled={!counts.get(c.id) && cat !== c.id}>
                  <span>{c.name[L]}</span><span className="facet__n">{counts.get(c.id) ?? 0}</span>
                </button>
              ))}
            </div>
            {sizes.length > 0 && (
              <div className="facet" role="group" aria-label={ui.shop.size[L]}>
                <p className="facet__title" aria-hidden="true">{ui.shop.size[L]}</p>
                <div className="facet__chips">
                  <button type="button" className="chip" aria-pressed={size === "all"} onClick={() => pickSize("all")}>{ui.shop.allSizes[L]}</button>
                  {sizes.map(([k, s]) => (
                    <button key={k} type="button" className="chip" aria-pressed={size === k} onClick={() => pickSize(k)}>{formatSize(s, L)}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="filters__foot">
            {filtered && <button type="button" className="btn btn--ghost" onClick={clearAll}>{ui.shop.clearAll[L]}</button>}
            <button type="button" className="btn btn--solid" onClick={() => setDrawer(false)}>{ui.v9.showResults[L]} ({results.length})</button>
          </div>
        </aside>
        {drawer && <button type="button" className="filters__scrim" aria-hidden="true" tabIndex={-1} onClick={() => setDrawer(false)} />}

        <div className="catalog__main">
          {/* small screens: category chips and the drawer button */}
          <div className="quickbar">
            <div className="quickbar__cats" role="group" aria-label={ui.shop.categories[L]}>
              <button type="button" className="chip" aria-pressed={cat === "all"} onClick={() => pickCat("all")}>{ui.v9.allCats[L]}</button>
              {usedCats.map((c) => (
                <button key={c.id} type="button" className="chip" aria-pressed={cat === c.id} onClick={() => pickCat(c.id)}>{c.name[L]}</button>
              ))}
            </div>
            <button ref={drawerOpener} type="button" className="quickbar__filters" aria-expanded={drawer} aria-controls={`${ids}-filters`} onClick={() => setDrawer(true)}>
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true"><path d="M2 4h12M4.5 8h7M6.5 12h3" /></svg>
              {ui.v9.filters[L]}{activeCount > 0 && <b>{activeCount}</b>}
            </button>
          </div>

          <div className="status">
            <p id={`${ids}-count`} className="tools__count" aria-live="polite">{ui.shop.count[L](results.length)}</p>
            {filtered && (
              <ul className="status__chips" aria-label={ui.v9.active[L]}>
                {q.trim() && <li><button type="button" onClick={() => search("")} aria-label={`${ui.v9.remove[L]}: ${q}`}>“{q.trim()}” <span aria-hidden="true">×</span></button></li>}
                {cat !== "all" && <li><button type="button" onClick={() => pickCat("all")} aria-label={`${ui.v9.remove[L]}: ${catName(cat)?.[L]}`}>{catName(cat)?.[L]} <span aria-hidden="true">×</span></button></li>}
                {size !== "all" && <li><button type="button" onClick={() => pickSize("all")} aria-label={`${ui.v9.remove[L]}: ${sizeLabel(size)}`}>{sizeLabel(size)} <span aria-hidden="true">×</span></button></li>}
              </ul>
            )}
            {filtered && <button type="button" className="tools__clear" onClick={clearAll}>{ui.shop.clearAll[L]}</button>}
          </div>

          {results.length === 0 ? (
            <div className="shop__empty">
              <p className="shop__empty-title">{ui.shop.empty[L]}</p>
              <p>{ui.shop.emptyHint[L]}</p>
              <div className="btn-row">
                <button type="button" className="btn btn--solid" onClick={clearAll}>{ui.shop.clearAll[L]}</button>
                <a className="btn btn--ghost" href={whatsappUrl(messages.general[L])} target="_blank" rel="noopener noreferrer">{ui.shop.ask[L]}</a>
              </div>
            </div>
          ) : (
            <ul className="grid" role="list">
              {shown.map((p, i) => {
                const img = p.image ?? p.gallery[0];
                const alt = p.gallery.find((g) => g.src !== img?.src);
                const c = catName(p.categoryId);
                return (
                  <li key={p.id} className="card" style={{ "--i": i % PAGE } as CSSProperties}>
                    <div className="card__stage">
                      {img && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="card__img" src={img.src} alt={img.alt[L]} width={img.width} height={img.height} loading={i < 4 ? "eager" : "lazy"} decoding="async" />
                      )}
                      {alt && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="card__img card__img--alt" src={alt.src} alt="" width={alt.width} height={alt.height} loading="lazy" decoding="async" aria-hidden="true" />
                      )}
                      {p.status === "fixture" && <span className="badge">{ui.shop.sampleShort[L]}</span>}
                    </div>
                    <div className="card__body">
                      {c && <p className="card__cat">{c[L]}</p>}
                      <h3 className="card__name">{p.name[L]}</h3>
                      {p.short && <p className="card__short">{p.short[L]}</p>}
                      {p.variants.length > 0 && (
                        <ul className="card__sizes" aria-label={ui.shop.sizes[L]}>
                          {p.variants.map((v) => <li key={v.id}>{formatSize(v.size, L)}</li>)}
                        </ul>
                      )}
                      <div className="card__actions">
                        <button type="button" className="card__view" data-opens={p.slug} onClick={() => open(p.slug)}>
                          {ui.shop.view[L]}
                          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
                        </button>
                        <a className="card__wa" href={whatsappUrl(productMessage(L, p.name[L]))} target="_blank" rel="noopener noreferrer" aria-label={`${ui.shop.ask[L]}: ${p.name[L]}`}>
                          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Z" /></svg>
                        </a>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {results.length > shown.length && (
            <div className="more">
              <p>{ui.shop.count[L](shown.length)} / {ui.shop.count[L](results.length)}</p>
              <button type="button" className="btn btn--ghost" onClick={() => setLimit((n) => n + PAGE)}>{ui.v9.more[L]}</button>
            </div>
          )}
        </div>
      </div>

      {current && <ProductOverlay key={current.slug} locale={L} product={current} category={catName(current.categoryId)} onClose={close} />}
    </div>
  );
}
