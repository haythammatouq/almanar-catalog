"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Locale } from "@/i18n/config";
import { v10 } from "@/content/v10";
import { hexToRgb, luminance, palette, searchPalette } from "@/content/palette";
import { setPaint, usePaint } from "@/lib/paint-store";
import { whatsappUrl } from "@/lib/whatsapp";

const D = v10.chapters.deck;

/**
 * The colour library: 12 families x 10 colours, each with its name and on-screen code.
 * "full": search, every family, a details panel (code, RGB, copy, ask on WhatsApp).
 * "compact": families and chips only, for the pour.
 * Both write to the shared paint store, so every colour surface on the page follows.
 * Nothing is hover-only: names and codes are always visible.
 */
export function ColorDeck({ locale: l, compact = false }: { locale: Locale; compact?: boolean }) {
  const paint = usePaint();
  const ids = useId();
  const [family, setFamily] = useState<string | "all">(paint.family);
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const fams = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ prev: false, next: false });

  // The family row scrolls sideways: swipe, arrows, or a mouse wheel. Arrows show only where there is more.
  useEffect(() => {
    const el = fams.current;
    if (!el) return;
    const update = () => {
      const off = Math.abs(el.scrollLeft), max = el.scrollWidth - el.clientWidth;   // RTL scrollLeft runs negative
      setEnds({ prev: off > 2, next: off < max - 2 });
    };
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
      const rtl = getComputedStyle(el).direction === "rtl";
      const off = Math.abs(el.scrollLeft), max = el.scrollWidth - el.clientWidth;
      if ((e.deltaY > 0 && off >= max - 1) || (e.deltaY < 0 && off <= 1)) return;   // at an end: let the page scroll
      e.preventDefault();
      el.scrollLeft += rtl ? -e.deltaY : e.deltaY;
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    el.addEventListener("wheel", wheel, { passive: false });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", update); el.removeEventListener("wheel", wheel); ro.disconnect(); };
  }, []);

  // keep the chosen family in view
  useEffect(() => {
    const el = fams.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !fams.current) return;
    const row = fams.current, r = row.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (b.left < r.left + 40 || b.right > r.right - 40) row.scrollBy({ left: b.left + b.width / 2 - (r.left + r.width / 2), behavior: "smooth" });
  }, [family, query]);

  const page = (dir: 1 | -1) => {
    const el = fams.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    el.scrollBy({ left: dir * (rtl ? -1 : 1) * el.clientWidth * 0.75, behavior: "smooth" });
  };

  const list = useMemo(() => {
    if (query.trim()) return searchPalette(query);
    const f = palette.find((x) => x.id === family);
    return f ? f.colors : palette.flatMap((x) => x.colors);
  }, [family, query]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(paint.hex);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard blocked: the code stays visible to select by hand */ }
  };

  return (
    <div className="deck" data-compact={compact || undefined}>
      {!compact && (
        <div className="deck__search">
          <label className="visually-hidden" htmlFor={`${ids}-q`}>{D.search[l]}</label>
          <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="9" cy="9" r="6" /><path d="m14 14 4 4" /></svg>
          <input
            id={`${ids}-q`} type="search" placeholder={D.search[l]} value={query} autoComplete="off" spellCheck={false}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className="deck__count" aria-live="polite">{D.results[l](list.length)}</span>
        </div>
      )}

      <div className="deck__famsbar" data-prev={ends.prev || undefined} data-next={ends.next || undefined}>
      <button type="button" className="deck__arrow deck__arrow--prev" aria-label={D.prev[l]} onClick={() => page(-1)} tabIndex={ends.prev ? 0 : -1} aria-hidden={!ends.prev}>
        <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m12 4-6 6 6 6" /></svg>
      </button>
      <div ref={fams} className="deck__fams" role="group" aria-label={D.families[l]}>
        {!compact && (
          <button type="button" className="deck__fam" aria-pressed={!query && family === "all"} onClick={() => { setQuery(""); setFamily("all"); }}>
            <span className="deck__strip deck__strip--all" aria-hidden="true" />
            {D.all[l]}
          </button>
        )}
        {palette.map((f) => (
          <button
            key={f.id} type="button" className="deck__fam" aria-pressed={!query && family === f.id}
            onClick={() => { setQuery(""); setFamily(f.id); }}
          >
            <span
              className="deck__strip" aria-hidden="true"
              style={{ "--strip": `linear-gradient(90deg, ${[1, 3, 5, 7, 9].map((i) => f.colors[i].hex).join(", ")})` } as CSSProperties}
            />
            {f.name[l]}
          </button>
        ))}
      </div>
      <button type="button" className="deck__arrow deck__arrow--next" aria-label={D.next[l]} onClick={() => page(1)} tabIndex={ends.next ? 0 : -1} aria-hidden={!ends.next}>
        <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m8 4 6 6-6 6" /></svg>
      </button>
      </div>

      {list.length === 0 ? (
        <p className="deck__empty">{D.empty[l]}</p>
      ) : (
        <ul className="deck__grid" aria-label={D.colors[l]} data-all={(!query && family === "all") || undefined}>
          {list.map((c) => (
            <li key={c.id}>
              <button
                type="button" className="deck__chip" aria-pressed={c.id === paint.id}
                style={{ "--c": c.hex, "--on": luminance(c.hex) > 0.45 ? "#1a1612" : "#fbf7f0" } as CSSProperties}
                onClick={() => setPaint(c.id)}
              >
                <span className="deck__sw" aria-hidden="true" />
                <span className="deck__name">{c.name[l]}</span>
                <span className="deck__hex" dir="ltr">{c.hex}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {compact ? (
        <p className="deck__line" aria-live="polite">
          <span className="deck__dot" style={{ background: paint.hex }} aria-hidden="true" />
          {paint.name[l]} <span dir="ltr">{paint.hex}</span>
        </p>
      ) : (
        <div className="deck__now" aria-live="polite" style={{ "--c": paint.hex } as CSSProperties}>
          <span className="deck__big" aria-hidden="true" />
          <div className="deck__meta">
            <p className="deck__kicker">{D.selected[l]}</p>
            <p className="deck__title">{paint.name[l]}</p>
            <p className="deck__other" lang={l === "ar" ? "en" : "ar"}>{paint.name[l === "ar" ? "en" : "ar"]}</p>
            <dl className="deck__codes">
              <div><dt>{D.code[l]}</dt><dd dir="ltr">{paint.hex}</dd></div>
              <div><dt>RGB</dt><dd dir="ltr">{hexToRgb(paint.hex)}</dd></div>
            </dl>
            <div className="deck__actions">
              <button type="button" className="lux-link" onClick={copy}>{copied ? D.copied[l] : D.copy[l]}</button>
              <a className="lux-link" href={whatsappUrl(D.askMessage[l](paint.name[l], paint.hex))} target="_blank" rel="noopener noreferrer">{D.ask[l]}</a>
            </div>
            <p className="deck__note">{D.codeNote[l]}</p>
          </div>
        </div>
      )}
    </div>
  );
}
