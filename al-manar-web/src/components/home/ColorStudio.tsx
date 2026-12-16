"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Locale } from "@/i18n/config";
import { ui } from "@/content/ui";
import { allSwatches, defaultWallColor, normalizeHex, swatchGroups } from "@/content/colors";
import { RoomScene } from "./RoomScene";
import "./colors.css";

gsap.registerPlugin(ScrollTrigger);

const FAV_KEY = "am-wall-favorites";
const START = -140;
const END = 1680;
type Mode = "scroll" | "full" | "compare";

/**
 * "Imagine the colour": pick any colour and see it on an architectural wall.
 * The wall starts as raw plaster and is painted by scroll over about one viewport
 * (reversible), or at once with "Show the finished wall". A before/after slider compares
 * raw and painted. Favourites are kept in localStorage. Reduced motion: painted at once.
 */
export function ColorStudio({ locale: l }: { locale: Locale }) {
  const t = ui.v8;
  const ids = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const edgeRef = useRef<SVGGElement>(null);
  const progress = useRef(0);
  const shown = useRef(0);
  const tween = useRef<gsap.core.Tween | null>(null);
  const [color, setColor] = useState(defaultWallColor);
  const [hexDraft, setHexDraft] = useState(defaultWallColor);
  const [hexError, setHexError] = useState(false);
  const [mode, setMode] = useState<Mode>("scroll");
  const [split, setSplit] = useState(50);
  const [painted, setPainted] = useState(0);
  const [favorites, setFavorites] = useState<string[]>([]);
  const modeRef = useRef<Mode>("scroll");
  useEffect(() => { modeRef.current = mode; }, [mode]);

  const swatch = useMemo(() => allSwatches.find((s) => s.hex === color), [color]);

  /** Moves the soft paint edge; p in 0..1 (0 = raw plaster, 1 = fully painted). */
  const paint = useCallback((p: number) => {
    const g = edgeRef.current;
    if (!g) return;
    g.setAttribute("transform", `translate(${(START + p * (END - START)).toFixed(1)} 0)`);
    g.classList.remove("is-hard");
    shown.current = p;
    setPainted((v) => (Math.abs(v - p) > 0.02 || p === 0 || p === 1 ? p : v));
  }, []);
  /** Hard comparison edge at s (0..1) of the visible stage width; the SVG is cropped ("slice") on narrow stages. */
  const compareAt = useCallback((s: number) => {
    const g = edgeRef.current;
    const stage = sectionRef.current?.querySelector(".cs__stage");
    if (!g || !stage) return;
    const r = stage.getBoundingClientRect();
    const visible = Math.min(1, r.width / r.height / 1.6);
    g.setAttribute("transform", `translate(${(800 + (s - 0.5) * 1600 * visible).toFixed(1)} 0)`);
    g.classList.add("is-hard");
  }, []);

  // favourites from localStorage (client only)
  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(FAV_KEY) ?? "[]");
      if (Array.isArray(raw)) {
        const ok = raw.map((x) => (typeof x === "string" ? normalizeHex(x) : null)).filter((x): x is string => !!x).slice(0, 12);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a browser-only store
        setFavorites(ok);
      }
    } catch { /* storage unavailable: favourites stay session-only */ }
  }, []);
  const saveFavorites = (next: string[]) => {
    setFavorites(next);
    try { localStorage.setItem(FAV_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

  // scroll-driven painting: about one viewport, reversible
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      progress.current = 1;
      paint(1);
      return;
    }
    el.classList.add("is-live");
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top 85%",
      end: "top 5%",
      scrub: 0.5,
      onUpdate: (self) => {
        progress.current = self.progress;
        // scrolling always wins over a running preview tween
        if (modeRef.current === "scroll") { tween.current?.kill(); paint(self.progress); }
      },
      onLeaveBack: () => { if (modeRef.current === "full") setMode("scroll"); },
    });
    progress.current = st.progress;
    paint(st.progress);
    return () => st.kill();
  }, [paint]);

  // mode changes
  useEffect(() => {
    tween.current?.kill();
    if (mode === "compare") { compareAt(split / 100); return; }
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = mode === "full" ? 1 : progress.current;
    if (Math.abs(shown.current - target) < 0.001) return; // nothing to animate (also the first render)
    const from = { p: shown.current };
    if (reduce) { paint(target); return; }
    tween.current = gsap.to(from, { p: target, duration: 1.1, ease: "power2.inOut", onUpdate: () => paint(from.p) });
    // split is deliberately not a dependency: the next effect follows the slider
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, paint, compareAt]);
  useEffect(() => {
    if (mode !== "compare") return;
    compareAt(split / 100);
    const onResize = () => compareAt(split / 100);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [split, mode, compareAt]);

  const choose = (hex: string) => {
    setColor(hex);
    setHexDraft(hex);
    setHexError(false);
    if (mode === "scroll" && progress.current < 0.98) setMode("full");
  };
  const onHex = (v: string) => {
    setHexDraft(v);
    const n = normalizeHex(v);
    setHexError(!n && v.trim().length > 0);
    if (n) { setColor(n); if (mode === "scroll" && progress.current < 0.98) setMode("full"); }
  };
  const random = () => {
    const pool = allSwatches.filter((s) => s.hex !== color);
    choose(pool[Math.floor(Math.random() * pool.length)].hex);
  };
  const reset = () => { setColor(defaultWallColor); setHexDraft(defaultWallColor); setHexError(false); setMode("scroll"); setSplit(50); };
  const isFav = favorites.includes(color);
  const toggleFav = () => saveFavorites(isFav ? favorites.filter((x) => x !== color) : [color, ...favorites].slice(0, 12));
  const nameOf = (hex: string) => allSwatches.find((s) => s.hex === hex)?.name[l] ?? t.custom[l];
  const openGroup = swatchGroups.find((g) => g.swatches.some((s) => s.hex === color))?.id ?? swatchGroups[0].id;

  return (
    <section ref={sectionRef} id="colors" className="cs" data-tone="light" data-mode={mode} aria-labelledby={`${ids}-title`}>
      <div className="wrap">
        <header className="cs__head">
          <h2 id={`${ids}-title`} className="cs__title">{t.colorsTitle[l]}</h2>
          <p className="cs__intro">{t.colorsIntro[l]}</p>
        </header>

        <div className="cs__grid">
          <div className="cs__stagewrap">
            <div className="cs__stage">
              <RoomScene color={color} edgeRef={edgeRef} rtl={l === "ar"} title={t.sceneAlt[l]} />
              {mode === "compare" && (
                <>
                  <span className="cs__split" style={{ insetInlineStart: `${split}%` }} aria-hidden="true"><i /></span>
                  <span className="cs__tag cs__tag--after" aria-hidden="true">{t.after[l]}</span>
                  <span className="cs__tag cs__tag--before" aria-hidden="true">{t.before[l]}</span>
                  <input
                    className="cs__range" type="range" min={0} max={100} step={1} value={split}
                    aria-label={t.compareLabel[l]} onChange={(e) => setSplit(Number(e.target.value))}
                  />
                </>
              )}
              {mode === "scroll" && painted < 0.04 && <p className="cs__hint" aria-hidden="true">{t.scrollHint[l]}</p>}
            </div>
            <div className="cs__toolbar">
              <button type="button" className="cs__tool" aria-pressed={mode === "full"} onClick={() => setMode(mode === "full" ? "scroll" : "full")}>{t.preview[l]}</button>
              <button type="button" className="cs__tool" aria-pressed={mode === "compare"} onClick={() => setMode(mode === "compare" ? "full" : "compare")}>{t.compare[l]}</button>
              <button type="button" className="cs__tool" onClick={random}>{t.random[l]}</button>
              <button type="button" className="cs__tool" onClick={reset}>{t.reset[l]}</button>
            </div>
            <p className="cs__note">{t.colorsNote[l]}</p>
          </div>

          <div className="cs__panel">
            <div className="cs__current">
              <span className="cs__chip" style={{ background: color }} aria-hidden="true" />
              <div className="cs__current-text">
                <p className="cs__label">{t.selected[l]}</p>
                <p className="cs__name" aria-live="polite">{swatch?.name[l] ?? t.custom[l]}</p>
                <p className="cs__hex" dir="ltr">{color}</p>
              </div>
              <button type="button" className="cs__fav" aria-pressed={isFav} aria-label={isFav ? t.unfavorite[l] : t.favorite[l]} onClick={toggleFav}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>
              </button>
            </div>

            <div className="cs__groups">
              {swatchGroups.map((g) => (
                <details key={g.id} name={`${ids}-groups`} className="cs__group" open={g.id === openGroup ? true : undefined}>
                  <summary>
                    <span>{g.name[l]}</span>
                    <span className="cs__strip" aria-hidden="true">{g.swatches.map((s) => <i key={s.hex} style={{ background: s.hex }} />)}</span>
                  </summary>
                  <ul className="cs__swatches">
                    {g.swatches.map((s) => (
                      <li key={s.hex}>
                        <button type="button" className="cs__swatch" style={{ background: s.hex }} aria-pressed={s.hex === color}
                          aria-label={`${s.name[l]} ${s.hex}`} title={s.name[l]} onClick={() => choose(s.hex)} />
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>

            <div className="cs__custom">
              <label className="cs__picker">
                <span>{t.custom[l]}</span>
                <input type="color" value={color.toLowerCase()} onChange={(e) => choose(e.target.value.toUpperCase())} />
              </label>
              <div className="cs__hexfield">
                <label htmlFor={`${ids}-hex`}>{t.hex[l]}</label>
                <input id={`${ids}-hex`} dir="ltr" value={hexDraft} spellCheck={false} autoComplete="off" maxLength={7}
                  aria-invalid={hexError || undefined} aria-describedby={hexError ? `${ids}-hexerr` : undefined}
                  onChange={(e) => onHex(e.target.value)} />
                {hexError && <p id={`${ids}-hexerr`} className="cs__error">{t.hexInvalid[l]}</p>}
              </div>
            </div>

            <div className="cs__favs">
              <p className="cs__label">{t.favorites[l]}</p>
              {favorites.length === 0 ? <p className="cs__empty">{t.noFavorites[l]}</p> : (
                <ul className="cs__swatches cs__swatches--fav">
                  {favorites.map((hex) => (
                    <li key={hex}>
                      <button type="button" className="cs__swatch" style={{ background: hex }} aria-pressed={hex === color}
                        aria-label={`${nameOf(hex)} ${hex}`} title={nameOf(hex)} onClick={() => choose(hex)} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
