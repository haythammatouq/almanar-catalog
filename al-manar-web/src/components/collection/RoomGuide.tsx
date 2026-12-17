"use client";

import { useEffect, useRef, useState } from "react";
import { HouseLab } from "./house/HouseLab";
import type { Locale } from "@/i18n/config";
import { collection as C } from "@/content/collection";
import { getCategory, products } from "@/data/collection";
import { useQuery } from "@/lib/query-state";
import { PackFigure } from "./PackFigure";
import { FlyLink } from "./fx/FlyLink";

/** Each part of the house points at one of the catalog's own categories (navigation only, no claims). */
const PARTS = [
  { id: "roof", category: "waterproofing" },
  { id: "facade", category: "exterior-paints" },
  { id: "inside", category: "interior-paints" },
  { id: "prep", category: "wall-preparation" },
  { id: "feature", category: "decorative-materials" },
  { id: "door", category: "gloss-paints" },
  { id: "metal", category: "metal-primers" },
] as const;
type PartId = (typeof PARTS)[number]["id"];

/**
 * "What are you painting?": a cutaway house drawn in SVG. Every part is a button; the chosen part fills
 * with paint and its category's products slide in beside it. The house tilts a little towards the
 * pointer (CSS 3D; off with reduced motion). The list of buttons under the drawing does the same job.
 */
export function RoomGuide({ locale: l, base }: { locale: Locale; base: string }) {
  const [part, setPart] = useState<PartId>("inside");
  // the 3D paint lab where WebGL runs; the drawn house below otherwise
  const [three, setThree] = useState(false);
  useEffect(() => {
    // no throwaway context (it would start the GPU early): the lab falls back here if its renderer fails
    const ok = "WebGLRenderingContext" in window;
    const t = window.setTimeout(() => setThree(ok), 0);
    return () => window.clearTimeout(t);
  }, []);
  const [, setQuery] = useQuery();
  const stage = useRef<HTMLDivElement>(null);
  const cur = PARTS.find((p) => p.id === part)!;
  const cat = getCategory(cur.category);
  const list = products.filter((p) => p.categoryIds.includes(cur.category));

  const tilt = (e: React.PointerEvent) => {
    const el = stage.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--rx", `${(((e.clientY - r.top) / r.height) - 0.5) * -8}deg`);
    el.style.setProperty("--ry", `${(((e.clientX - r.left) / r.width) - 0.5) * 12}deg`);
  };
  const reset = () => { stage.current?.style.setProperty("--rx", "0deg"); stage.current?.style.setProperty("--ry", "0deg"); };
  const P = (id: PartId) => ({
    className: `rg-part rg-part--${id}${part === id ? " is-on" : ""}`,
    onClick: () => setPart(id),
    "data-part": id,
  });

  return (
    <section className="rg wrap" id="guide" aria-labelledby="rg-title">
      <p className="cx-kicker">{C.guide.kicker[l]}</p>
      <h2 id="rg-title" className="sz__title">{C.guide.title[l]}</h2>
      <p className="rg__intro">{three ? C.guide.lab.intro[l] : C.guide.intro[l]}</p>
      {three ? <HouseLab locale={l} base={base} onLeave={() => setThree(false)} /> : (
      <div className="rg__grid">
        <div className="rg__stage" ref={stage} onPointerMove={tilt} onPointerLeave={reset}>
          <svg className="rg__house" viewBox="0 0 600 470" aria-hidden="true">
            <defs>
              <linearGradient id="rg-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a1510" /><stop offset="1" stopColor="#0b0a09" /></linearGradient>
              <pattern id="rg-crack" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M6 4l8 10-4 8 10 12" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.6" /></pattern>
            </defs>
            <rect width="600" height="470" fill="url(#rg-sky)" />
            <line x1="0" y1="440" x2="600" y2="440" className="rg-ground" />
            {/* roof */}
            <g {...P("roof")}><path d="M60 170 L300 50 L540 170 L520 178 L300 72 L80 178 Z" /><path d="M300 50 L540 170" className="rg-edge" /></g>
            {/* facade (outer shell, right side is cut away) */}
            <g {...P("facade")}><path d="M90 175 L300 72 L300 96 L112 186 L112 440 L90 440 Z" /><path d="M510 175 L510 440 L488 440 L488 186 L300 96 L300 72 Z" /></g>
            {/* interior back wall, left room */}
            <g {...P("inside")}><rect x="112" y="186" width="188" height="254" /></g>
            {/* a wall with cracks being prepared, right room upper */}
            <g {...P("prep")}><rect x="300" y="186" width="188" height="118" /><rect x="300" y="186" width="188" height="118" fill="url(#rg-crack)" className="rg-crack" /></g>
            {/* feature wall with texture, right room lower */}
            <g {...P("feature")}><rect x="300" y="304" width="188" height="136" /><path d="M300 330 q24 -14 47 0 t47 0 t47 0 t47 0 M300 360 q24 -14 47 0 t47 0 t47 0 t47 0 M300 390 q24 -14 47 0 t47 0 t47 0 t47 0 M300 420 q24 -14 47 0 t47 0 t47 0 t47 0" className="rg-tex" /></g>
            {/* door and window in the left room */}
            <g {...P("door")}><rect x="150" y="320" width="62" height="120" rx="2" /><circle cx="200" cy="382" r="3" className="rg-knob" /><rect x="232" y="230" width="52" height="58" /><path d="M258 230v58M232 259h52" className="rg-edge" /></g>
            {/* iron gate and railing outside */}
            <g {...P("metal")}><path d="M520 440V360h64v80M528 440v-80M536 440v-80M544 440v-80M552 440v-80M560 440v-80M568 440v-80M576 440v-80M520 372h64M520 428h64" /><path d="M14 440v-56h62v56M14 396h62M24 440v-56M34 440v-56M44 440v-56M54 440v-56M64 440v-56" /></g>
            <line x1="300" y1="186" x2="300" y2="440" className="rg-edge" />
          </svg>
        </div>
        <div className="rg__panel" aria-live="polite">
          <ul className="rg__parts" role="list" aria-label={C.guide.pick[l]}>
            {PARTS.map((p) => (
              <li key={p.id}>
                <button type="button" aria-pressed={part === p.id} onClick={() => setPart(p.id)} onPointerEnter={() => stage.current?.setAttribute("data-peek", p.id)} onPointerLeave={() => stage.current?.removeAttribute("data-peek")}>
                  {C.guide.parts[p.id][l]}
                </button>
              </li>
            ))}
          </ul>
          <div className="rg__result" key={part}>
            <p className="rg__cat">{cat?.name[l]}</p>
            <ul className="rg__products" role="list">
              {list.slice(0, 6).map((p, i) => {
                const v = p.variants.find((x) => x.id === p.defaultVariantId) ?? p.variants[0];
                return (
                  <li key={p.slug} style={{ "--k": i, "--s": 1, "--bw": v.box.w, "--bh": v.box.h } as React.CSSProperties}>
                    <FlyLink pack={v.id} href={`${base}/${p.slug}`} className="rg__product">
                      <span className="rg__fig"><PackFigure product={p} pack={v} locale={l} className="is-on" sizes="120px" /></span>
                      <span>{p.name[l]}</span>
                    </FlyLink>
                  </li>
                );
              })}
            </ul>
            <button
              type="button" className="rg__more"
              onClick={() => {
                setQuery({ cat: cur.category, brand: null, size: null, q: null });
                const to = document.querySelector(".cx-results");
                to?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
              }}
            >{C.guide.see[l]} ({list.length})</button>
          </div>
        </div>
      </div>
      )}
    </section>
  );
}
