"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { ui } from "@/content/ui";
import type { Media } from "@/data/schema";

/** Accessible gallery: thumbnails are buttons, the main image opens a native <dialog> lightbox. */
export function ProductGallery({ images, locale: l, name }: { images: Media[]; locale: Locale; name: string }) {
  const [i, setI] = useState(0);
  const dlg = useRef<HTMLDialogElement>(null);
  if (!images.length) return <div className="gallery__main" aria-hidden="true" />;
  const cur = images[i];
  return (
    <div className="gallery">
      <button type="button" className="gallery__main" onClick={() => dlg.current?.showModal()} aria-label={`${ui.catalog.zoom[l]}: ${cur.alt[l]}`}>
        <Image src={cur.src} alt={cur.alt[l]} width={cur.width} height={cur.height} sizes="(max-width: 900px) 100vw, 58vw" preload />
      </button>
      {images.length > 1 && (
        <ul className="gallery__thumbs" aria-label={ui.catalog.gallery[l]}>
          {images.map((m, k) => (
            <li key={m.src + k}>
              <button type="button" aria-current={k === i} aria-label={`${name} — ${k + 1}`} onClick={() => setI(k)}>
                <Image src={m.src} alt="" width={160} height={160} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <dialog ref={dlg} className="lightbox" aria-label={cur.alt[l]} onClick={(e) => { if (e.target === e.currentTarget) dlg.current?.close(); }}>
        <div className="lightbox__inner">
          <button type="button" className="btn lightbox__close" onClick={() => dlg.current?.close()}>{ui.nav.close[l]}</button>
          <Image src={cur.src} alt={cur.alt[l]} width={cur.width} height={cur.height} sizes="100vw" />
        </div>
      </dialog>
    </div>
  );
}
