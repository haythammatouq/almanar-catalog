"use client";

import { useId, useMemo, useState, type CSSProperties } from "react";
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

      <div className="deck__fams" role="group" aria-label={D.families[l]}>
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
