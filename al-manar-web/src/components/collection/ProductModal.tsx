"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useParams } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { collection as C } from "@/content/collection";
import { brandId, brands, getCategory, getProduct, products, relatedTo } from "@/data/collection";
import { useQuery } from "@/lib/query-state";
import { ProductDetail } from "./ProductDetail";
import { PackCard } from "./PackCard";
import { ProductStory, ProductTip } from "./ProductStory";
import { closeProduct, modalHost } from "./product-modal";

/**
 * The product, opened inside the page: ?p=slug shows a full-height sheet over the page with everything
 * the product page has (the lit stage, every pack, the WhatsApp inquiry, the facts, how to use, safety,
 * related products). Esc, the close button, the backdrop and Back all close it; focus stays inside while
 * open and returns to where it was. Mounted once in the locale layout.
 */
export function ProductModal() {
  const params = useParams<{ lang?: string }>();
  const l: Locale = params?.lang === "en" ? "en" : "ar";
  const [query] = useQuery();
  const p = getProduct(query.get("p") ?? "");
  const brand = p ? null : brands.find((b) => b.id === query.get("b")) ?? null;
  const panel = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLElement | null>(null);

  useEffect(() => {
    modalHost.add();
    return () => modalHost.remove();
  }, []);

  const open = !!(p || brand);
  useLayoutEffect(() => {
    if (!open) return;
    back.current = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    root.classList.add("has-modal");
    panel.current?.querySelector<HTMLElement>(".pm__close")?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); closeProduct(); return; }
      if (e.key !== "Tab" || !panel.current) return;
      const f = [...panel.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), [tabindex='0']")].filter((x) => x.offsetParent);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    addEventListener("keydown", key);
    return () => {
      removeEventListener("keydown", key);
      root.classList.remove("has-modal");
      back.current?.focus({ preventScroll: true });
    };
  }, [open]);

  // A related product opened inside the popup starts at the top.
  useEffect(() => { panel.current?.scrollTo({ top: 0 }); }, [p?.id, brand?.id]);

  if (brand) {
    const items = products.filter((x) => brandId(x.brand) === brand.id);
    const packs = items.reduce((n, x) => n + x.variants.length, 0);
    const fmt = (n: number) => new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(n);
    return (
      <div className="pm pm--brand" role="dialog" aria-modal="true" aria-labelledby="pm-title" onClick={(e) => { if (e.target === e.currentTarget) closeProduct(); }}>
        <div className="pm__panel" ref={panel} key={brand.id} style={{ "--tint": brand.color } as React.CSSProperties}>
          <button type="button" className="pm__close" onClick={closeProduct} aria-label={C.close[l]}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
          <div className="cx pm__body pm-brand">
            <header className="pm-brand__head">
              <p className="cx-kicker">{C.brandsTitle[l]}</p>
              <h2 id="pm-title" className="pm-brand__name" lang="en">{brand.name}</h2>
              <p className="pm-brand__meta">{fmt(items.length)} {C.brandProducts[l]} · {fmt(packs)} {C.brandPacks[l]}</p>
            </header>
            <ul className="cx-grid" role="list">
              {items.map((x, i) => <li key={x.id}><PackCard product={x} locale={l} index={i} /></li>)}
            </ul>
          </div>
        </div>
      </div>
    );
  }
  if (!p) return null;
  const linseed = p.id.startsWith("luxses-linseed-oil");
  const related = relatedTo(p);
  return (
    <div className="pm" role="dialog" aria-modal="true" aria-labelledby="pm-title" onClick={(e) => { if (e.target === e.currentTarget) closeProduct(); }}>
      <div className="pm__panel" ref={panel} key={p.id}>
        <button type="button" className="pm__close" onClick={closeProduct} aria-label={C.close[l]}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <div className="cx cx--product pm__body">
          <ProductDetail product={p} locale={l} titleAs="h2" titleId="pm-title">
            <dl className="pd__facts">
              <div><dt>{C.brand[l]}</dt><dd lang="en">{p.brand}</dd></div>
              <div>
                <dt>{C.inCategories[l]}</dt>
                <dd className="pd__cats">
                  {p.categoryIds.map((id) => getCategory(id)).filter((c) => !!c).map((c) => <span key={c.id}>{c.name[l]}</span>)}
                </dd>
              </div>
            </dl>
            <ProductStory product={p} locale={l} idPrefix="pm" headingAs="h3" />
            <section className="pd__section" aria-labelledby="pm-use">
              <h3 className="pd__h" id="pm-use">{C.howToUse[l]}</h3>
              {p.howToUse[l].length ? (
                <>
                  <ol className="pd__steps">{p.howToUse[l].map((s, i) => <li key={i}>{s}</li>)}</ol>
                  <p className="pd__fine">{C.manufacturerNote[l]}</p>
                </>
              ) : <p className="pd__fine">{C.noGuide[l]}</p>}
            </section>
            <ProductTip product={p} locale={l} />
            {linseed && (
              <aside className="pd__safety" aria-labelledby="pm-safety">
                <h3 id="pm-safety">{C.safety[l]}</h3>
                <p>{C.linseedSafety[l]}</p>
              </aside>
            )}
          </ProductDetail>
          {related.length > 0 && (
            <section className="pd__related pm__related" aria-labelledby="pm-related">
              <h3 id="pm-related" className="cx-kicker">{C.related[l]}</h3>
              <ul className="cx-grid" role="list">
                {related.map((r, i) => <li key={r.id}><PackCard product={r} locale={l} index={i} /></li>)}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
