"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Locale, L10n } from "@/i18n/config";
import { brand } from "@/config/brand";
import { ui } from "@/content/ui";
import { formatSize, type Product } from "@/data/schema";
import { productMessage, whatsappUrl } from "@/lib/whatsapp";

/**
 * Product detail as a modal <dialog>: native focus containment and Escape,
 * focus returns to the card that opened it (handled by the parent), and the
 * page behind does not scroll. Gallery with thumbnails, zoom and full screen;
 * size choice goes into the WhatsApp message.
 */
export function ProductOverlay({ locale, product: p, category, onClose }: {
  locale: Locale; product: Product; category?: L10n; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const figRef = useRef<HTMLDivElement>(null);
  const ids = useId();
  const images = p.gallery.length ? p.gallery : p.image ? [p.image] : [];
  const [shown, setShown] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const [variant, setVariant] = useState<string | null>(p.variants.length === 1 ? p.variants[0].id : null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (!d.open) d.showModal();
    const root = document.documentElement;
    root.setAttribute("data-dialog", "");
    const prevOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    const onCancel = (e: Event) => { e.preventDefault(); onClose(); };
    d.addEventListener("cancel", onCancel);
    return () => {
      d.removeEventListener("cancel", onCancel);
      root.removeAttribute("data-dialog");
      root.style.overflow = prevOverflow;
      if (d.open) d.close();
    };
  }, [onClose]);


  const v = p.variants.find((x) => x.id === variant);
  const sizeLabel = v ? formatSize(v.size, locale) : undefined;
  const img = images[shown];

  const fullscreen = () => {
    const el = figRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen?.().catch(() => {});
  };

  return (
    <dialog ref={ref} className="overlay" aria-labelledby={`${ids}-name`} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="overlay__panel">
        <button type="button" className="overlay__close" onClick={onClose}>{ui.shop.close[locale]}</button>

        <div className="overlay__media" aria-label={ui.shop.gallery[locale]} role="group">
          <div ref={figRef} className={`overlay__figure${zoom ? " is-zoomed" : ""}`}
            onPointerMove={(e) => {
              if (!zoom) return;
              const r = e.currentTarget.getBoundingClientRect();
              setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
            }}>
            {img && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={img.src} alt={img.alt[locale]} width={img.width} height={img.height} style={{ transformOrigin: origin }} onClick={() => setZoom((z) => !z)} />
            )}
            {p.status === "fixture" && <span className="badge">{ui.shop.sampleShort[locale]}</span>}
            <div className="overlay__tools">
              <button type="button" className="overlay__tool" aria-pressed={zoom} onClick={() => setZoom((z) => !z)}>{zoom ? ui.shop.zoomOut[locale] : ui.shop.zoom[locale]}</button>
              <button type="button" className="overlay__tool" onClick={fullscreen}>{ui.shop.fullscreen[locale]}</button>
            </div>
          </div>
          {images.length > 1 && (
            <ul className="overlay__thumbs">
              {images.map((m, i) => (
                <li key={m.src + i}>
                  <button type="button" aria-current={i === shown ? "true" : undefined} aria-label={`${ui.shop.image[locale]} ${i + 1}`} onClick={() => { setShown(i); setZoom(false); }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.src} alt="" width={96} height={96} loading="lazy" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="overlay__info">
          {p.status === "fixture" && <p className="overlay__sample" role="note">{ui.shop.sample[locale]}</p>}
          {category && <p className="card__cat">{category[locale]}</p>}
          <h2 id={`${ids}-name`} className="overlay__name">{p.name[locale]}</h2>
          {(p.description ?? p.short) && <p className="overlay__desc">{(p.description ?? p.short)![locale]}</p>}

          {p.variants.length > 0 && (
            <fieldset className="sizes">
              <legend>{ui.shop.chooseSize[locale]}</legend>
              {p.variants.map((x) => (
                <label key={x.id} className="size">
                  <input type="radio" name={`${ids}-size`} value={x.id} checked={variant === x.id} onChange={() => setVariant(x.id)} />
                  <span>{formatSize(x.size, locale)}</span>
                </label>
              ))}
            </fieldset>
          )}

          {p.features.length > 0 && (
            <ul className="overlay__list">{p.features.map((f) => <li key={f.en}>{f[locale]}</li>)}</ul>
          )}

          <div className="overlay__actions">
            <a className="btn btn--solid" href={whatsappUrl(productMessage(locale, p.name[locale], sizeLabel))} target="_blank" rel="noopener noreferrer">
              {ui.shop.ask[locale]}{sizeLabel ? ` · ${sizeLabel}` : ""}
            </a>
            <a className="btn btn--ghost" href={brand.contact.phoneHref}>{ui.shop.call[locale]} <bdi dir="ltr">{brand.contact.phoneDisplay}</bdi></a>
          </div>
          <p className="overlay__note">{ui.shop.inquiryNote[locale]}</p>
        </div>
      </div>
    </dialog>
  );
}
