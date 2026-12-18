"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { collection as C } from "@/content/collection";
import { colorById, type PaletteColor } from "@/content/palette";
import { getCategory, type CollectionProduct } from "@/data/collection";
import { useQuery } from "@/lib/query-state";
import { PackFigure } from "../PackFigure";
import { modalHost, openProduct } from "../product-modal";
import dynamic from "next/dynamic";
import { asset } from "@/lib/asset";
import type { HouseScene, OutPart, PartId } from "./houseScene";
import type { SpotId } from "./walk/walkScene";
import type { GroupId } from "./walk/products";
import { DEFAULT_COLOUR, START, plan, productsFor, result, roughOf, takesColour } from "./lab";
import "./house.css";

const WalkIn = dynamic(() => import("./walk/WalkIn").then((m) => m.WalkIn), { ssr: false });
const W = C.walk;
/** Painted by hand inside the house, not on the model. */
const isInside = (p: PartId): p is "inside" | "prep" => p === "inside" || p === "prep";
const EVENING = 0.66;

export const PARTS: { id: PartId; category: string }[] = [
  { id: "inside", category: "interior-paints" },
  { id: "facade", category: "exterior-paints" },
  { id: "roof", category: "waterproofing" },
  { id: "prep", category: "wall-preparation" },
  { id: "feature", category: "decorative-materials" },
  { id: "door", category: "gloss-paints" },
  { id: "metal", category: "metal-primers" },
];
const SWATCHES = ["whites-02", "neutrals-04", "sand-03", "gold-05", "earth-06", "reds-06", "rose-04", "violet-05", "blues-06", "blues-09", "teal-06", "greens-05", "greens-08", "greys-06", "greys-09"]
  .map(colorById).filter(Boolean) as PaletteColor[];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The paint lab (room guide, 3D): a villa on its plot, from morning to night. "Enter the house" opens its door
 * into the walk-in rooms (walk/WalkIn.tsx), where the visitor paints by hand; the inside parts lead there too.
 * The parts list and a tap on the model choose a part;
 * the camera flies there and the chosen product is shown applied, step by step, with the product's own
 * instructions as captions. A new product or colour is applied straight away. Mounted only with WebGL; the
 * room guide keeps its drawn house otherwise. Reduced motion: no spin, no flights, each stage appears at once.
 */
export function HouseLab({ locale: l, base, onLeave }: { locale: Locale; base: string; onLeave?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<HouseScene | null>(null);
  const [ready, setReady] = useState(false);
  const [part, setPart] = useState<OutPart | null>(null);
  const [time, setTime] = useState(EVENING);
  const [inside, setInside] = useState<{ start: SpotId; group: GroupId } | null>(null), [entering, setEntering] = useState(false);
  const busy = useRef(false);
  const [slug, setSlug] = useState<Record<string, string>>({});
  const [colour, setColour] = useState<Record<string, string>>({});
  const [step, setStep] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const token = useRef(0), hold = useRef(false), wakeRef = useRef(() => {});
  const chooseRef = useRef<(p: PartId | null) => void>(() => {});
  const [, setQuery] = useQuery();

  const list = part ? productsFor(part) : [];
  const product: CollectionProduct | undefined = part ? list.find((p) => p.slug === slug[part]) ?? list[0] : undefined;
  const colourId = part ? colour[part] ?? DEFAULT_COLOUR[part] : "";
  const hex = colorById(colourId)?.hex ?? "#e9e4dc";
  const withColour = !!part && !!product && takesColour(part, product.slug);
  const steps = product ? product.howToUse[l] : [];

  /* --- the scene */
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let s: HouseScene | null = null, io: IntersectionObserver | null = null, ro: ResizeObserver | null = null, dead = false;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const vis = () => s?.running(document.visibilityState === "visible" && on && !hold.current);
    wakeRef.current = vis;
    let on = false;
    // build the house only when the visitor comes near it, and in an idle moment, so the page starts light
    const build = async () => {
      const { createHouse } = await import("./houseScene");
      if (dead || s) return;
      try { s = await createHouse(el, { initial: START, calm, time: EVENING }); } catch (e) { console.error(e); if (!dead) onLeave?.(); return; }
      if (dead) { s.dispose(); return; }
      scene.current = s;
      setReady(true);
      ro = new ResizeObserver(() => s?.resize());
      ro.observe(el);
      document.addEventListener("visibilitychange", vis);
      vis();
    };
    let asked = false;
    io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      if (on && !asked) { asked = true; ("requestIdleCallback" in window ? requestIdleCallback : setTimeout)(() => void build(), { timeout: 600 } as never); }
      vis();
    }, { rootMargin: "400px 0px" });
    io.observe(el);
    return () => { dead = true; io?.disconnect(); ro?.disconnect(); document.removeEventListener("visibilitychange", vis); s?.dispose(); scene.current = null; };
  }, [onLeave]);

  /* --- pointer: drag turns, a tap picks a part */
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let down: { x: number; y: number; id: number; moved: boolean } | null = null;
    const pos = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }; };
    const onMove = (e: PointerEvent) => {
      if (down && down.id === e.pointerId) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!down.moved && Math.hypot(dx, dy) > 6) { down.moved = true; el.setPointerCapture(e.pointerId); }
        if (down.moved) { scene.current?.drag(dx, dy); down.x = e.clientX; down.y = e.clientY; }
        return;
      }
      if (e.pointerType === "mouse") { const [x, y] = pos(e); el.style.cursor = scene.current?.hover(x, y) ? "pointer" : "grab"; }
    };
    const onUp = (e: PointerEvent) => {
      if (!down || down.id !== e.pointerId) return;
      if (!down.moved) { const [x, y] = pos(e); const p = scene.current?.pick(x, y); if (p) chooseRef.current(p); }
      down = null;
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", () => { down = null; });
    return () => { el.removeEventListener("pointerdown", onDown); el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerup", onUp); };
  });

  /* --- the demonstration: the product's own steps, each shown on the surface */
  const play = async (p: OutPart, prod: CollectionProduct, colourHex: string, from: "start" | "now") => {
    const s = scene.current;
    if (!s) return;
    const my = ++token.current;
    s.stop();
    const ctx = { color: colourHex, rough: roughOf(prod), slug: prod.slug };
    if (from === "now") {
      setPlaying(false); setStep(-1);
      await s.sweep(p, result(p, ctx), 1400, takesColour(p, prod.slug) && p !== "door" && p !== "metal" ? "roller" : "brush");
      return;
    }
    s.set(p, START[p]);
    setPlaying(true);
    const run = plan(p, prod.howToUse.en, ctx);
    const n = prod.howToUse.en.length;
    for (let i = 0; i < n; i++) {
      if (token.current !== my) return;
      setStep(i);
      const mine = run.filter((r) => r.step === i);
      if (!mine.length) { await wait(1100); continue; }
      for (const r of mine) { if (token.current !== my) return; await s.sweep(p, r.finish, 1500, r.tool); }
      await wait(250);
    }
    if (token.current === my) { setPlaying(false); }
  };

  /** The door opens, the camera goes through it, and the rooms take over the whole screen. */
  const enter = async (start: SpotId, group: GroupId) => {
    if (busy.current || !scene.current) return;
    busy.current = true; token.current++;
    setPart(null); setStep(-1); setPlaying(false); setEntering(true);
    canvas.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    // what the rooms need first is on its way while the door opens
    for (const f of ["interior.glb", "interior.json"]) void fetch(asset(`/media/house/${f}`)).catch(() => {});
    void import("./walk/walkScene");
    await scene.current.enter();
    hold.current = true; wakeRef.current();
    setInside({ start, group });
  };
  const leave = useCallback(() => {
    setInside(null); setEntering(false); busy.current = false; hold.current = false; scene.current?.go(null); wakeRef.current();
    document.querySelector<HTMLElement>(".hl__enter")?.focus({ preventScroll: true });
  }, []);

  const choose = (p: PartId | null) => {
    if (busy.current) return;
    if (p && isInside(p)) { void enter(p === "prep" ? "hall_mid" : "living_a", p === "prep" ? "putty" : "walls"); return; }
    token.current++;
    scene.current?.stop();
    setPart(p); setStep(-1); setPlaying(false);
    scene.current?.go(p);
    if (!p) return;
    const prod = productsFor(p).find((x) => x.slug === slug[p]) ?? productsFor(p)[0];
    const c = colorById(colour[p] ?? DEFAULT_COLOUR[p])?.hex ?? "#e9e4dc";
    scene.current?.set(p, START[p]);
    const my = token.current;
    // let the camera arrive, then show the product at work
    wait(matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1300).then(() => { if (token.current === my && prod) play(p, prod, c, "start"); });
  };

  useEffect(() => { chooseRef.current = choose; });

  const pickProduct = (s: string) => {
    if (!part) return;
    setSlug((o) => ({ ...o, [part]: s }));
    const prod = list.find((x) => x.slug === s);
    if (prod) play(part, prod, hex, playing ? "start" : "now");
  };
  const pickColour = (id: string) => {
    if (!part || !product) return;
    setColour((o) => ({ ...o, [part]: id }));
    play(part, product, colorById(id)?.hex ?? hex, "now");
  };

  const cat = part ? getCategory(PARTS.find((x) => x.id === part)!.category) : undefined;

  return (
    <div className="hl" data-part={part ?? "house"} data-ready={ready} data-entering={entering}>
      {inside && <WalkIn locale={l} start={inside.start} group={inside.group} onClose={leave} />}
      <div className="hl__stage">
        <canvas ref={canvas} className="hl__canvas" role="img" aria-label={C.guide.lab.label[l]} />
        {!ready && <p className="hl__loading">{C.guide.lab.loading[l]}</p>}
        {ready && (
          <div className="hl__door" data-small={!!part}>
            <p>{W.title[l]}</p>
            <button type="button" className="hl__enter" onClick={() => void enter("hall_in", "walls")}>{W.enter[l]}</button>
          </div>
        )}
        {ready && (
          <label className="hl__time">
            <span>{W.times[time < 0.15 ? "morning" : time < 0.45 ? "noon" : time < 0.74 ? "sunset" : "night"][l]}</span>
            <input type="range" min={0} max={1} step={0.01} value={time} aria-label={W.time[l]} onChange={(e) => { setTime(+e.target.value); scene.current?.time(+e.target.value); }} />
          </label>
        )}
        <div className="hl__flash" aria-hidden="true" />
        <p className="hl__hint" aria-hidden="true">{part ? C.guide.lab.hintPart[l] : C.guide.lab.hint[l]}</p>
        {part && step >= 0 && steps[step] && (
          <p className="hl__caption" key={`${part}-${step}`} aria-live="polite">
            <span>{step + 1}</span>{steps[step]}
          </p>
        )}
      </div>

      <div className="hl__panel">
        <ul className="rg__parts" role="list" aria-label={C.guide.pick[l]}>
          <li><button type="button" aria-pressed={part === null} onClick={() => choose(null)}>{C.guide.lab.whole[l]}</button></li>
          {PARTS.map((p) => (
            <li key={p.id}><button type="button" aria-pressed={part === p.id} onClick={() => choose(p.id)}>{C.guide.parts[p.id][l]}</button></li>
          ))}
        </ul>

        {!part && <p className="hl__lead">{W.lead[l]}</p>}

        {part && product && (
          <div className="hl__body" key={part}>
            <p className="rg__cat">{cat?.name[l]}</p>

            <p className="hl__k">{C.guide.lab.product[l]}</p>
            <ul className="hl__products" role="radiogroup" aria-label={C.guide.lab.product[l]}>
              {list.map((p, i) => {
                const v = p.variants.find((x) => x.id === p.defaultVariantId) ?? p.variants[0];
                return (
                  <li key={p.slug} style={{ "--k": i, "--s": 1, "--bw": v.box.w, "--bh": v.box.h } as React.CSSProperties}>
                    <button type="button" role="radio" aria-checked={p.slug === product.slug} className="hl__product" onClick={() => pickProduct(p.slug)}>
                      <span className="rg__fig"><PackFigure product={p} pack={v} locale={l} className="is-on" sizes="96px" /></span>
                      <span>{p.name[l]}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <p className="hl__k">{C.guide.lab.colour[l]}</p>
            {withColour ? (
              <div className="hl__swatches" role="radiogroup" aria-label={C.guide.lab.colour[l]}>
                {SWATCHES.map((c) => (
                  <button key={c.id} type="button" role="radio" aria-checked={c.id === colourId} title={c.name[l]} aria-label={c.name[l]}
                    style={{ "--c": c.hex } as React.CSSProperties} onClick={() => pickColour(c.id)} />
                ))}
              </div>
            ) : <p className="hl__own">{C.guide.lab.look[l]}</p>}

            <div className="hl__actions">
              {playing
                ? <button type="button" className="hl__play" onClick={() => play(part, product, hex, "now")}>{C.guide.lab.skip[l]}</button>
                : <button type="button" className="hl__play" onClick={() => play(part, product, hex, "start")}>{C.guide.lab.play[l]}</button>}
            </div>

            <p className="hl__k">{C.guide.lab.steps[l]}</p>
            <ol className="hl__steps">
              {steps.map((s, i) => <li key={i} data-on={i === step} data-done={step >= 0 && i < step}>{s}</li>)}
            </ol>

            <div className="hl__links">
              <a href={`${base}/${product.slug}`} onClick={(e) => { if (modalHost.active()) { e.preventDefault(); openProduct(product.slug); } }}>{C.guide.lab.details[l]}</a>
              <button type="button" className="rg__more" onClick={() => {
                setQuery({ cat: PARTS.find((x) => x.id === part)!.category, brand: null, size: null, q: null });
                document.querySelector(".cx-results")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
              }}>{C.guide.see[l]}</button>
            </div>
          </div>
        )}
        <p className="hl__note">{C.guide.lab.note[l]}</p>
      </div>
    </div>
  );
}
