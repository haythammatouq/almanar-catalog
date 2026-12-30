"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { collection as C } from "@/content/collection";
import { packFull } from "@/content/packaging";
import { findPack, packName } from "@/data/collection";
import { pail, usePail } from "@/lib/pail-store";
import { whatsappUrl } from "@/lib/whatsapp";
import { PackFigure } from "./PackFigure";
import { toss } from "./fx/flight";

const fmt = (n: number, l: Locale) => new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(n);

/** Add a pack to the pail: its lit image is tossed into the pail, which then fills a little. */
export function addToPail(id: string, img: HTMLImageElement | null) {
  toss(img, document.querySelector(".pail__btn"), () => {
    pail.add(id);
    const b = document.querySelector(".pail__btn");
    b?.classList.remove("is-bump");
    void (b as HTMLElement | null)?.offsetWidth;
    b?.classList.add("is-bump");
  });
}

/** The WhatsApp message for the whole pail, one numbered line per pack. */
export function pailMessage(items: { id: string; n: number }[], l: Locale) {
  const lines = items.flatMap(({ id, n }, i) => {
    const hit = findPack(id);
    if (!hit) return [];
    return [`${i + 1}. ${packName(hit.p, hit.v, l)} (${hit.p.brand}) — ${packFull(hit.v, l)} — ${C.pail.count[l]}: ${n} — ${C.pail.ref[l]}: ${id}`];
  });
  return [C.pail.message[l], ...lines].join("\n");
}

/**
 * The inquiry pail: a small paint pail in the corner whose level rises with every pack added, and a sheet
 * that lists the packs with their counts and opens WhatsApp with the whole list written out.
 */
/** The language comes from the URL on the client, so the layout that mounts the pail reads no params. */
export function Pail() {
  const lang = useParams<{ lang: string }>().lang;
  const l: Locale = lang === "en" ? "en" : "ar";
  const items = usePail().filter((x) => findPack(x.id));
  const total = items.reduce((n, x) => n + x.n, 0);
  const sheet = useRef<HTMLDialogElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setReady(true)); return () => cancelAnimationFrame(t); }, []);
  const level = Math.min(1, total / 10);

  const open = () => {
    sheet.current?.showModal();
    document.documentElement.setAttribute("data-dialog", "");
  };
  const closed = () => document.documentElement.removeAttribute("data-dialog");

  return (
    <>
      <button
        type="button"
        className={`pail__btn${ready ? " is-ready" : ""}${total ? " has-items" : ""}`}
        onClick={open}
        aria-haspopup="dialog"
        aria-label={`${C.pail.open[l]}${total ? ` (${fmt(total, l)})` : ""}`}
        style={{ "--level": level } as React.CSSProperties}
        onAnimationEnd={(e) => e.currentTarget.classList.remove("is-bump")}
      >
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <defs>
            <clipPath id="pail-in"><path d="M12 17h24l-2.6 23.2a3 3 0 0 1-3 2.8H17.6a3 3 0 0 1-3-2.8Z" /></clipPath>
          </defs>
          <path className="pail__handle" d="M11 17c0-10 26-10 26 0" />
          <g clipPath="url(#pail-in)">
            <g className="pail__paint">
              <path d="M0 0q6-3 12 0t12 0 12 0 12 0 12 0 12 0V40H0Z" />
            </g>
          </g>
          <path className="pail__body" d="M10.5 15.5h27l-3 25.5a4 4 0 0 1-4 3.5H17.5a4 4 0 0 1-4-3.5Z" />
          <path className="pail__rim" d="M9.5 15.5h29" />
        </svg>
        {total > 0 && <span className="pail__count" aria-hidden="true">{fmt(total, l)}</span>}
      </button>

      <dialog
        ref={sheet}
        className="pail-sheet"
        aria-labelledby="pail-title"
        onClose={closed}
        onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      >
        <div className="pail-sheet__in">
          <header className="pail-sheet__head">
            <div>
              <h2 id="pail-title">{C.pail.title[l]}</h2>
              <p>{C.pail.intro[l]}</p>
            </div>
            <button type="button" className="cx-sheet__x" onClick={() => sheet.current?.close()} aria-label={C.close[l]}>×</button>
          </header>
          {items.length ? (
            <ul className="pail-sheet__list" role="list">
              {items.map(({ id, n }) => {
                const { p, v } = findPack(id)!;
                return (
                  <li key={id} className="pail-item">
                    <span className="pail-item__stage pk-stage" aria-hidden="true">
                      <span className="pk-stage__light" />
                      <PackFigure product={p} pack={v} locale={l} className="is-on" />
                    </span>
                    <span className="pail-item__text">
                      <strong>{packName(p, v, l)}</strong>
                      <span>{p.brand} · {packFull(v, l)} · <span lang="en">{id}</span></span>
                    </span>
                    <span className="pail-item__qty" role="group" aria-label={`${C.pail.qty[l]}: ${packName(p, v, l)}`}>
                      <button type="button" onClick={() => pail.set(id, n - 1)} aria-label={n > 1 ? C.pail.less[l] : C.pail.remove[l]}>{n > 1 ? "−" : "×"}</button>
                      <output aria-live="polite">{fmt(n, l)}</output>
                      <button type="button" onClick={() => pail.set(id, n + 1)} aria-label={C.pail.more[l]}>+</button>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="pail-sheet__empty">{C.pail.empty[l]}</p>}
          <footer className="pail-sheet__foot">
            <p className="pail-sheet__note">{C.pail.note[l]}</p>
            <div className="pail-sheet__actions">
              <button type="button" className="cx-sheet__clear" onClick={() => pail.clear()} disabled={!items.length}>{C.pail.clear[l]}</button>
              {items.length > 0 && (
                <a className="pd__cta pail-sheet__send" href={whatsappUrl(pailMessage(items, l))} target="_blank" rel="noopener noreferrer">
                  <span>{C.pail.send[l]}</span>
                  <span className="pd__cta-pack">{fmt(total, l)}</span>
                </a>
              )}
            </div>
          </footer>
        </div>
      </dialog>
    </>
  );
}
