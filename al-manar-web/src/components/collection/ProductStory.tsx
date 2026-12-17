import type { CollectionProduct } from "@/data/collection";
import { collection as C } from "@/content/collection";
import type { Locale } from "@/i18n/config";

/** The product's full story: what it is and does, its key features, where to use it, and an expert tip. */
export function ProductStory({ product: p, locale: l, idPrefix, headingAs: H = "h2" }: { product: CollectionProduct; locale: Locale; idPrefix: string; headingAs?: "h2" | "h3" }) {
  return (
    <section className="pd__story" aria-labelledby={`${idPrefix}-about`}>
      <H className="pd__h" id={`${idPrefix}-about`}>{C.description[l]}</H>
      <div className="pd__about">{p.about[l].map((t, i) => <p key={i}>{t}</p>)}</div>
      <div className="pd__twin">
        <div>
          <H className="pd__h pd__h--sm" id={`${idPrefix}-feat`}>{C.features[l]}</H>
          <ul className="pd__feats" aria-labelledby={`${idPrefix}-feat`}>{p.features[l].map((t, i) => <li key={i}>{t}</li>)}</ul>
        </div>
        <div>
          <H className="pd__h pd__h--sm" id={`${idPrefix}-uses`}>{C.uses[l]}</H>
          <ul className="pd__uses" aria-labelledby={`${idPrefix}-uses`}>{p.uses[l].map((t, i) => <li key={i}>{t}</li>)}</ul>
        </div>
      </div>
    </section>
  );
}

export function ProductTip({ product: p, locale: l }: { product: CollectionProduct; locale: Locale }) {
  return (
    <aside className="pd__tip">
      <p className="pd__tip-k">{C.tip[l]}</p>
      <p className="pd__tip-v">{p.tip[l]}</p>
    </aside>
  );
}
