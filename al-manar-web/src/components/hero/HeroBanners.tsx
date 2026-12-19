"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { Locale } from "@/i18n/config";
import { hero as H, type Banner } from "@/content/hero";
import { findPack, packName } from "@/data/collection";
import { asset } from "@/lib/asset";
import spotData from "@/data/banner-spots.json";
import { modalHost, openProduct } from "../collection/product-modal";
import { HeroGo } from "./HeroGo";

const SPOTS = spotData as unknown as Record<string, Record<string, [number, number]>>;
const BANDS = 6;
const COVER = 620;   // the roller paints over the old picture
const REVEAL = 720;  // and off the new one
const file = (name: string, w: 900 | 1920) => asset(`/media/banners/${name}-${w}.webp`);

/** The ragged edge a roller leaves, one stroke per band. Drawn for a picture on the right; mirrored in Arabic. */
const EDGE = (() => {
  const reach = [52, 90, 34, 76, 44, 84];
  let d = "M0 0", seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  reach.forEach((x, b) => {
    // dry bristles: mostly short, a few long ones, and the stroke thins out towards its two sides
    for (let k = 0; k <= 34; k++) {
      const t = k / 34, side = Math.min(t, 1 - t);
      const bristle = rnd() ** 3 * 15 - 5 - (side < 0.1 ? (0.1 - side) * 70 : 0);
      d += ` L${(x + bristle).toFixed(1)} ${((b + t) * 100).toFixed(1)}`;
    }
  });
  return `${d} L0 600 Z`;
})();

function Img({ name, alt, first, className }: { name: string; alt: string; first?: boolean; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static export, pre-sized WebP copies
    <img
      className={className} src={file(name, 1920)} srcSet={`${file(name, 900)} 900w, ${file(name, 1920)} 1920w`}
      sizes="(max-width: 899px) 130vw, 72vw" width={1920} height={1200} alt={alt} draggable={false}
      decoding={first ? "sync" : "async"} fetchPriority={first ? "high" : "low"}
    />
  );
}

/**
 * The first page's banners. One picture at a time; a paint roller covers the old one in strokes of the next
 * banner's colour and takes the strokes off the new one. Each banner has its own thing to try: repaint the room,
 * turn day to night, drag the wall from cracked to smooth, press a pail.
 *
 * Only transforms, opacity and one clip-path move, and only the first picture is loaded with the page. The bar
 * under the current name is the clock: when its animation ends, the next banner comes. It stops while the visitor
 * points at, focuses or uses a banner, when the banners are off screen, and for good with the pause button.
 * With reduced motion nothing moves by itself and banners change at once.
 */
export function HeroBanners({ locale: l }: { locale: Locale }) {
  const [cur, setCur] = useState(0);
  const [phase, setPhase] = useState<"idle" | "cover" | "reveal">("idle");
  const [paint, setPaint] = useState(H.banners[0].paint);
  const [ready, setReady] = useState<number[]>([0]);   // banners whose pictures may load
  const [color, setColor] = useState("sage");
  const [night, setNight] = useState(false);
  const [stopped, setStopped] = useState(false);       // by the visitor
  const [away, setAway] = useState(false);             // off screen
  const [auto, setAuto] = useState(false);             // motion is allowed
  const stage = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  const n = H.banners.length;

  const load = useCallback((i: number) => setReady((r) => (r.includes(i) ? r : [...r, i])), []);

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setAuto(!calm.matches);
    set();
    calm.addEventListener("change", set);
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting), { threshold: 0.35 });
    if (stage.current) io.observe(stage.current);
    const held = timers.current;
    return () => { calm.removeEventListener("change", set); io.disconnect(); held.forEach(clearTimeout); };
  }, []);

  // the next banner's picture is fetched only once the page itself has finished loading
  useEffect(() => {
    const next = () => load((cur + 1) % n);
    if (document.readyState === "complete") { const t = window.setTimeout(next, 900); return () => clearTimeout(t); }
    window.addEventListener("load", next, { once: true });
    return () => window.removeEventListener("load", next);
  }, [cur, load, n]);

  /** Roll over the picture in `hex`, make the change behind the paint, and roll it off. */
  const roll = useCallback((hex: string, change: () => void) => {
    if (busy.current) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { change(); return; }
    busy.current = true;
    setPaint(hex);
    setPhase("cover");
    const at = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));
    at(COVER, async () => {
      change();
      // the new picture is decoded before the paint comes off, so it never pops in half loaded
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const imgs = [...(stage.current?.querySelectorAll<HTMLImageElement>(".hb__slide[data-on] img") ?? [])];
      await Promise.race([Promise.allSettled(imgs.map((i) => i.decode())), new Promise((r) => setTimeout(r, 2500))]);
      setPhase("reveal");
      at(REVEAL, () => { setPhase("idle"); busy.current = false; });
    });
  }, []);

  const go = useCallback((to: number) => {
    const i = (to + n) % n;
    if (i === cur) return;
    load(i);
    roll(H.banners[i].paint, () => setCur(i));
  }, [cur, load, n, roll]);

  const repaint = (id: string, hex: string) => {
    if (id === color) return;
    setStopped(true);
    const pre = new Image();
    pre.src = file(`living_${id}`, innerWidth < 900 ? 900 : 1920);
    roll(hex, () => setColor(id));
  };

  // swipe: left or right, in the reading direction; vertical scrolling stays the page's own
  const from = useRef<{ x: number; y: number } | null>(null);
  const down = (e: React.TouchEvent) => {
    from.current = (e.target as Element).closest("input, a, button") ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const up = (e: React.TouchEvent) => {
    const a = from.current;
    from.current = null;
    if (!a) return;
    const dx = e.changedTouches[0].clientX - a.x, dy = e.changedTouches[0].clientY - a.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    go(cur + (dx > 0 === (l === "ar") ? 1 : -1));
  };

  const picture = (b: Banner, i: number) => {
    if (!ready.includes(i)) return null;
    if (b.id === "living") return <Img name={`living_${color}`} alt={`${b.alt[l]} ${H.colors.find((c) => c.id === color)!.name[l]}`} first={color === "sage"} />;
    if (b.id === "villa") return <><Img name="villa_day" alt={b.alt[l]} /><Img name="villa_night" alt="" className={`hb__fade${night ? " is-on" : ""}`} /></>;
    if (b.id === "putty") return <><Img name="putty_raw" alt={b.alt[l]} /><Img name="putty_done" alt="" className="hb__after" /></>;
    return <Img name={b.id} alt={b.alt[l]} />;
  };

  const tool = (b: Banner) => {
    if (b.id === "living") return (
      <div className="hb__colors" role="group" aria-label={H.colorsLabel[l]}>
        {H.colors.map((c) => (
          <button key={c.id} type="button" className="hb__dot" style={{ "--c": c.hex } as CSSProperties} aria-pressed={color === c.id}
            aria-label={c.name[l]} title={c.name[l]} onClick={() => repaint(c.id, c.hex)} />
        ))}
      </div>
    );
    if (b.id === "villa") return (
      <div className="hb__switch" role="group" aria-label={H.timeLabel[l]}>
        {[false, true].map((v) => (
          <button key={String(v)} type="button" aria-pressed={night === v} onClick={() => { setNight(v); setStopped(true); }}>{(v ? H.night : H.day)[l]}</button>
        ))}
      </div>
    );
    return null;
  };

  return (
    <div
      ref={stage} className="hb" role="group" aria-roledescription="carousel" aria-label={H.label[l]} data-phase={phase}
      data-hold={stopped || away || phase !== "idle" || undefined} style={{ "--paint": paint } as CSSProperties}
      onTouchStart={down} onTouchEnd={up}
    >
      {H.banners.map((b, i) => {
        const on = i === cur;
        const Title = i === 0 ? "h1" : "h2";
        return (
          <div key={b.id} className={`hb__slide hb__slide--${b.id}`} data-on={on || undefined} inert={!on} role="group" aria-roledescription={H.slide[l]} aria-label={b.tab[l]}>
            <div className="hb__pic">
              <div className="hb__art" style={{ "--fx": b.focus } as CSSProperties}>
                {picture(b, i)}
                {on && Object.entries(SPOTS[b.id] ?? {}).map(([id, [x, y]]) => {
                  const f = findPack(id)!;
                  return (
                    <a key={id} className="hb__spot" href={asset(`/${l}/products/${f.p.slug}?v=${id}`)} style={{ left: `${x}%`, top: `${y}%` }}
                      onClick={(e) => { if (!modalHost.active() || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openProduct(f.p.slug, id); }}>
                      <i aria-hidden="true" /><span><b className="visually-hidden">{H.openPack[l]} </b>{packName(f.p, f.v, l)}</span>
                    </a>
                  );
                })}
              </div>
              {b.id === "putty" && <Compare locale={l} onUse={() => setStopped(true)} />}
            </div>
            <div className="hb__text">
              <Title className="hb__title" id={i === 0 ? "hero-title" : undefined}><span>{b.title[0][l]}</span> <span>{b.title[1][l]}</span></Title>
              <p className="hb__body">{b.body[l]}</p>
              <div className="hb__links">
                <HeroGo to={b.links[0]} locale={l} className="hb__btn hb__btn--main" />
                <HeroGo to={b.links[1]} locale={l} className="hb__btn" />
              </div>
              {tool(b)}
            </div>
          </div>
        );
      })}

      <div className="hb__over" aria-hidden="true">
        <div className="hb__rolls">{Array.from({ length: BANDS }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</div>
        <svg className="hb__edge" viewBox="0 0 100 600" preserveAspectRatio="none"><path d={EDGE} /></svg>
      </div>

      <div className="hb__nav">
        <button type="button" className="hb__arrow" onClick={() => go(cur - 1)} aria-label={H.prev[l]}><Chevron back /></button>
        <ol className="hb__tabs">
          {H.banners.map((b, i) => (
            <li key={b.id}>
              <button type="button" className="hb__tab" aria-current={i === cur || undefined} onClick={() => go(i)}>
                {b.tab[l]}
                <i aria-hidden="true">{i === cur && <em key={`${cur}-${auto}`} data-run={auto || undefined} onAnimationEnd={() => go(cur + 1)} />}</i>
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="hb__arrow" onClick={() => go(cur + 1)} aria-label={H.next[l]}><Chevron /></button>
        {auto && (
          <button type="button" className="hb__arrow hb__pause" onClick={() => setStopped((s) => !s)} aria-label={(stopped ? H.play : H.pause)[l]}>
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{stopped ? <path d="M5 3.2v9.6L13 8z" /> : <path d="M4.5 3.5h2.4v9H4.5zM9.1 3.5h2.4v9H9.1z" />}</svg>
          </button>
        )}
      </div>
    </div>
  );
}

/** The before/after handle: a range input over the picture, so it works by touch, mouse and keyboard. */
function Compare({ locale: l, onUse }: { locale: Locale; onUse: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const set = (v: number) => box.current?.closest<HTMLElement>(".hb__pic")?.style.setProperty("--cut", String(v / 100));
  return (
    <div className="hb__cmp" ref={box} dir="ltr">
      <span className="hb__cmp-line" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m9 7-5 5 5 5M15 7l5 5-5 5" /></svg></span>
      <span className="hb__cmp-tag hb__cmp-tag--a" aria-hidden="true">{H.before[l]}</span>
      <span className="hb__cmp-tag hb__cmp-tag--b" aria-hidden="true">{H.after[l]}</span>
      <input type="range" min={4} max={96} defaultValue={52} aria-label={H.compare[l]} onInput={(e) => set(Number(e.currentTarget.value))} onPointerDown={onUse} onKeyDown={onUse} />
    </div>
  );
}

const Chevron = ({ back }: { back?: boolean }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className={back ? "is-back" : undefined}><path d="m6 3 5 5-5 5" /></svg>
);
