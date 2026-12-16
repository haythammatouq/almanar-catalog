"use client";

import { useMemo, useState } from "react";
import type { Locale } from "@/i18n/config";
import { ui } from "@/content/ui";
import { formatSize, type Category, type Product } from "@/data/schema";

type Props = {
  locale: Locale;
  products: Product[];
  categories: Category[];
  /** Server-rendered cards, keyed by product id (keeps cards as server components) */
  cards: Record<string, React.ReactNode>;
  lockedCategory?: string;
};

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");

export function CatalogBrowser({ locale: l, products, categories, cards, lockedCategory }: Props) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState(lockedCategory ?? "");
  const [size, setSize] = useState("");
  const [sort, setSort] = useState<"featured" | "name">("featured");

  const sizes = useMemo(() => {
    const m = new Map<string, string>();
    products.forEach((p) => p.variants.forEach((v) => m.set(`${v.size.value}${v.size.unit}`, formatSize(v.size, l))));
    return [...m.entries()];
  }, [products, l]);

  const list = useMemo(() => {
    const nq = norm(q.trim());
    const out = products.filter((p) =>
      (!cat || p.categoryId === cat) &&
      (!size || p.variants.some((v) => `${v.size.value}${v.size.unit}` === size)) &&
      (!nq || norm(`${p.name.ar} ${p.name.en} ${p.short?.ar ?? ""} ${p.short?.en ?? ""} ${p.sku ?? ""}`).includes(nq)));
    return out.sort((a, b) => sort === "name"
      ? a.name[l].localeCompare(b.name[l], l)
      : Number(b.featured) - Number(a.featured) || a.name[l].localeCompare(b.name[l], l));
  }, [products, q, cat, size, sort, l]);

  const clear = () => { setQ(""); setSize(""); if (!lockedCategory) setCat(""); };

  return (
    <div>
      <form className="catalog-tools" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <label htmlFor="cat-q">{ui.catalog.search[l]}</label>
          <input id="cat-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
        </div>
        {!lockedCategory && (
          <div className="field">
            <label htmlFor="cat-c">{ui.catalog.category[l]}</label>
            <select id="cat-c" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">{ui.catalog.allCategories[l]}</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name[l]}</option>)}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="cat-s">{ui.catalog.sizes[l]}</label>
          <select id="cat-s" value={size} onChange={(e) => setSize(e.target.value)}>
            <option value="">{ui.catalog.allSizes[l]}</option>
            {sizes.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cat-o">{ui.catalog.sort[l]}</label>
          <select id="cat-o" value={sort} onChange={(e) => setSort(e.target.value as "featured" | "name")}>
            <option value="featured">{ui.catalog.sortFeatured[l]}</option>
            <option value="name">{ui.catalog.sortName[l]}</option>
          </select>
        </div>
      </form>
      <p className="catalog-count" role="status" aria-live="polite">
        {new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(list.length)} {ui.catalog.results[l]}
      </p>
      {list.length ? (
        <ul className="product-grid" role="list">
          {list.map((p) => <li key={p.id}>{cards[p.id]}</li>)}
        </ul>
      ) : (
        <div className="catalog-empty">
          <p>{ui.catalog.empty[l]}</p>
          <button type="button" className="btn btn--ink" style={{ marginTop: "1.5rem" }} onClick={clear}>{ui.catalog.clear[l]}</button>
        </div>
      )}
    </div>
  );
}
