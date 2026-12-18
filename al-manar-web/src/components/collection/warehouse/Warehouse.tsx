"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Focus, WareBay, WarePack, WarehouseScene } from "./warehouseScene";
import type { WareStop } from "./bays";
import { modalHost, openProduct, productOf } from "../product-modal";

gsap.registerPlugin(ScrollTrigger);

export type WareCopy = {
  hint: string; loading: string; open: string; shelf: string; of: string; packs: string; locale: string;
  filter: string; all: string; size: string; allSizes: string; back: string;
};

/**
 * The 3D warehouse. Without a filter it is the aisle, walked by the page scroll (one ScrollTrigger; no
 * other scroll engine): the canvas is sticky inside a tall section. Choosing a brand and/or a size on the
 * controls over the 3D puts a single shelf with just those packs straight in front of the visitor, and the
 * section shrinks to one screen; "the aisle" brings the walk back. Pointing at a pack shows a card, a click
 * opens it in the product popup. Not mounted with reduced motion or without WebGL: the catalog below
 * carries every product.
 */
export function Warehouse({ bays, stops, copy }: { bays: WareBay[]; stops: WareStop[]; copy: WareCopy }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<WarehouseScene | null>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const router = useRouter();
  const [state, setState] = useState<"off" | "loading" | "ready">("loading"); // in the HTML from the start, so its height never makes the page jump
  const [bay, setBay] = useState(0);
  const [hover, setHover] = useState<{ p: WarePack; x: number; y: number; flip: boolean } | null>(null);
  const [brand, setBrand] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [cut, setCut] = useState(false);
  const fmt = (n: number) => new Intl.NumberFormat(copy.locale === "ar" ? "ar-JO" : "en-US").format(n);

  useEffect(() => {
    // no throwaway WebGL context: it starts the GPU process early and can freeze the page start
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "WebGLRenderingContext" in window) return;
    const off = requestAnimationFrame(() => setState("off"));   // reduced motion (already hidden by CSS) or no WebGL
    return () => cancelAnimationFrame(off);
  }, []);

  const mounted = state !== "off";
  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    let io: IntersectionObserver | null = null;
    let cleanup = () => {};
    let near: IntersectionObserver | null = null;
    // the aisle is built only when the visitor comes near it, so the page starts light
    const build = async () => {
      const { createWarehouse } = await import("./warehouseScene");
      const family = getComputedStyle(document.documentElement).getPropertyValue("--f-instrument").trim() || "Georgia";
      const arabic = getComputedStyle(document.documentElement).getPropertyValue("--f-alexandria").trim();
      try { await document.fonts.load(`italic 128px ${family}`); } catch { /* the fallback serif is fine */ }
      if (!alive || !canvas.current || !section.current) return;
      let s: ReturnType<typeof createWarehouse>;
      try { s = createWarehouse(canvas.current, bays, arabic ? `${family}, ${arabic}` : family, () => alive && setState("ready")); }
      catch { setState("off"); return; }
      scene.current = s;
      trigger.current = ScrollTrigger.create({
        trigger: section.current, start: "top top", end: "bottom bottom",
        onUpdate: (t) => { s.setProgress(t.progress); setBay(s.bayAt(t.progress)); },
      });
      io = new IntersectionObserver(([e]) => s.running(e.isIntersecting));
      io.observe(section.current);
      const vis = () => s.running(document.visibilityState === "visible");
      document.addEventListener("visibilitychange", vis);
      const rs = () => s.resize();
      addEventListener("resize", rs);
      cleanup = () => { document.removeEventListener("visibilitychange", vis); removeEventListener("resize", rs); };
    };
    if (section.current) {
      near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near?.disconnect(); void build(); } }, { rootMargin: "150% 0px" });
      near.observe(section.current);
    }
    return () => {
      alive = false;
      near?.disconnect();
      io?.disconnect();
      cleanup();
      trigger.current?.kill();
      scene.current?.dispose();
      scene.current = null;
    };
  }, [bays, mounted]);

  // ---- the filter: which packs stand on the stage
  const stopsFor = stops.filter((s) => !brand || bays.find((b) => b.brand === brand)!.packs.some((p) => s.ids.includes(p.id)));
  const sizeIndex = size ? stopsFor.findIndex((s) => s.key === size) : -1;
  const focused = !!(brand || size);
  const focus: Focus = (() => {
    if (!focused) return null;
    const b = brand ? bays.find((x) => x.brand === brand)! : null;
    const s = size ? stops.find((x) => x.key === size)! : null;
    const ids = (b ? b.packs.map((p) => p.id) : bays.flatMap((x) => x.packs.map((p) => p.id))).filter((id) => !s || s.ids.includes(id));
    return { ids, title: [b?.brand, s?.label].filter(Boolean).join(" · "), color: b?.color ?? "#E9A23B" };
  })();
  const focusKey = focus ? `${focus.title}|${focus.ids.join(",")}` : "";

  // apply it with a short cut to black; the section is one screen while a stage is shown
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    const s = scene.current;
    if (!s) return;
    setCut(true);
    const t = setTimeout(() => {
      s.setFocus(focus);
      setHover(null);
      requestAnimationFrame(() => {
        ScrollTrigger.refresh();
        const top = section.current ? section.current.getBoundingClientRect().top + scrollY : 0;
        if (Math.abs(scrollY - top) > 4) scrollTo({ top, behavior: "instant" as ScrollBehavior });
        setCut(false);
      });
    }, 180);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focusKey stands for focus
  }, [focusKey]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = scene.current;
    if (!s) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1, y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    s.setPointer(x, y);
    const p = e.pointerType === "mouse" ? s.pick(x, y) : null;
    s.hover(p?.id ?? null);
    setHover(p ? { p, x: e.clientX - r.left, y: e.clientY - r.top, flip: e.clientX - r.left > r.width - 320 } : null);
  };
  const click = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const s = scene.current;
    if (!s) return;
    const r = e.currentTarget.getBoundingClientRect();
    const p = s.pick(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    if (!p) return;
    const t = productOf(p.href);
    if (t && modalHost.active()) openProduct(t.slug, t.v); else router.push(p.href);
  };

  if (state === "off") return null;
  const now = focused
    ? { color: focus!.color, name: focus!.title, n: `${fmt(focus!.ids.length)} ${copy.packs}`, k: copy.filter }
    : { color: bays[bay]?.color, name: bays[bay]?.brand, n: `${fmt(bays[bay]?.packs.length ?? 0)} ${copy.packs}`, k: `${copy.shelf} ${fmt(bay + 1)} ${copy.of} ${fmt(bays.length)}` };
  return (
    <section ref={section} className={`wh is-${state}${focused ? " is-focus" : ""}${cut ? " is-cut" : ""}`} style={{ "--bays": bays.length } as React.CSSProperties}>
      <div className="wh__sticky">
        <canvas ref={canvas} aria-hidden="true" className={`wh__canvas${hover ? " is-pointing" : ""}`} onPointerMove={point} onPointerLeave={() => { scene.current?.hover(null); setHover(null); }} onClick={click} />
        <div className="wh__hud">
          <div className="wh__now" style={{ "--tint": now.color } as React.CSSProperties}>
            <span className="wh__now-n">{now.k}</span>
            <strong className="wh__brand" key={now.name} lang={focused && size ? undefined : "en"}>{now.name}</strong>
            <span className="wh__now-c">{now.n}</span>
          </div>

          <div className="wh__bottom">
          <div className="wh__controls" role="group" aria-label={copy.filter}>
            <div className="wh__brands">
              <button type="button" className="wh__chip wh__chip--all" aria-pressed={!focused} onClick={() => { setBrand(null); setSize(null); }}>{copy.all}</button>
              {bays.map((b) => (
                <button key={b.brand} type="button" className="wh__chip" aria-pressed={brand === b.brand} style={{ "--tint": b.color } as React.CSSProperties}
                  onClick={() => { setBrand(brand === b.brand ? null : b.brand); if (size && !stops.find((s) => s.key === size)!.ids.some((id) => b.packs.some((p) => p.id === id))) setSize(null); }}>
                  <span lang="en">{b.brand}</span>
                </button>
              ))}
            </div>
            <label className="wh__scale">
              <span className="wh__scale-k">{copy.size}</span>
              <input
                type="range" min={-1} max={stopsFor.length - 1} step={1} value={sizeIndex}
                aria-valuetext={size ? stopsFor[sizeIndex]?.label : copy.allSizes}
                onChange={(e) => { const i = +e.target.value; setSize(i < 0 ? null : stopsFor[i].key); }}
              />
              <output className="wh__scale-v">{size ? stopsFor[sizeIndex]?.label : copy.allSizes}</output>
            </label>
          </div>
          <p className="wh__hint">{state !== "ready" ? copy.loading : focused ? copy.back : copy.hint}</p>
          </div>
        </div>
        {hover && (
          <div className={`wh__card${hover.flip ? " is-flip" : ""}`} style={{ left: hover.x, top: hover.y }} aria-hidden="true">
            <strong>{hover.p.name}</strong>
            <span>{hover.p.brand} · {hover.p.label}</span>
            <em>{copy.open}</em>
          </div>
        )}
      </div>
    </section>
  );
}
