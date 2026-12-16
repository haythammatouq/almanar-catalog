import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { ui } from "@/content/ui";
import { formatSize, type Category, type Product } from "@/data/schema";
import { href } from "@/lib/paths";
import { productMessage, whatsappUrl } from "@/lib/whatsapp";
import "./catalog.css";

export const productHref = (l: Locale, p: Product, c?: Category) =>
  href(l, `/products/${c?.slug ?? "all"}/${p.slug}`);

/** No hover-only information: everything on the card is visible and focusable. */
export function ProductCard({ product: p, category: c, locale: l }: { product: Product; category?: Category; locale: Locale }) {
  const url = productHref(l, p, c);
  return (
    <article className="product-card">
      {p.status === "fixture" && <p className="fixture-badge">{ui.catalog.fixture[l]}</p>}
      <Link href={url} className="product-card__media" tabIndex={-1} aria-hidden="true">
        {p.image && (
          <Image src={p.image.src} alt="" width={p.image.width} height={p.image.height} sizes="(max-width: 700px) 90vw, (max-width: 1100px) 45vw, 25vw" />
        )}
      </Link>
      <div className="product-card__body">
        {c && <p className="product-card__cat">{c.name[l]}</p>}
        <h3 className="product-card__name"><Link href={url}>{p.name[l]}</Link></h3>
        {p.short && <p className="product-card__short">{p.short[l]}</p>}
        {p.variants.length > 0 && (
          <p className="product-card__sizes">
            <span className="visually-hidden">{ui.catalog.sizes[l]}: </span>
            {p.variants.map((v) => formatSize(v.size, l)).join(" · ")}
          </p>
        )}
        <div className="product-card__actions">
          <Link className="text-link" href={url}>{ui.catalog.details[l]}</Link>
          <a className="text-link" href={whatsappUrl(productMessage(l, p.name[l]))} target="_blank" rel="noopener noreferrer">{ui.catalog.inquire[l]}</a>
        </div>
      </div>
    </article>
  );
}
