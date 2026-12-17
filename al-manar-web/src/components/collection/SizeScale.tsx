"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { collection as C } from "@/content/collection";
import { allPacks, isConfirmed, packLabel, packName, packScale } from "@/data/collection";
import { PackFigure } from "./PackFigure";
import { FlyLink } from "./fx/FlyLink";

type Stop = { key: string; q: number; unit: string; packs: typeof allPacks };

/** Every confirmed size, smallest number first (kg and L are listed side by side, never converted). */
function stops(): Stop[] {
  const m = new Map<string, Stop>();
  for (const x of allPacks) {
    if (!isConfirmed(x.v)) continue;
    const key = `${x.v.quantity} ${x.v.unit}`;
    const q = x.v.unit === "mL" ? x.v.quantity! / 1000 : x.v.quantity!;
    if (!m.has(key)) m.set(key, { key, q, unit: x.v.unit!, packs: [] });
    m.get(key)!.packs.push(x);
  }
  return [...m.values()].sort((a, z) => a.q - z.q || a.unit.localeCompare(z.unit));
}

const ALL = stops();

type Body = { el: HTMLElement; y: number; v: number; e: number; landed: boolean; heavy: number };

/**
 * The size scale: a slider over every confirmed size. The packs of the chosen size drop onto the floor
 * and bounce by their weight class (a 1 kg tin hops, a 25 kg pail lands with a thud that shakes the floor).
 * With reduced motion they simply appear. The figures are links to the exact pack.
 */
export function SizeScale({ locale: l }: { locale: Locale }) {
  const all = ALL;
  const [i, setI] = useState(() => Math.max(0, all.findIndex((s) => s.key === "5 kg")));
  const stop = all[i];
  const floor = useRef<HTMLDivElement>(null);
  const fmt = (n: number) => new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(n);

  const seen = useRef(false);
  useLayoutEffect(() => {
    const root = floor.current;
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = [...root.querySelectorAll<HTMLElement>(".sz-drop")];
    const weight = stop.q; // the number on the pack, used only to pick a bounce
    const e = weight <= 1 ? 0.5 : weight <= 6 ? 0.32 : weight <= 12 ? 0.2 : 0.1;
    const bodies: Body[] = els.map((el, k) => ({ el, y: -(root.clientHeight * 1.1 + k * 90), v: 0, e, landed: false, heavy: weight >= 15 ? 1 : 0 }));
    bodies.forEach((b) => { b.el.style.transform = `translateY(${b.y}px)`; });
    let last = performance.now(), raf = 0, io: IntersectionObserver | null = null;
    const g = 4200;
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      let moving = false;
      for (const b of bodies) {
        if (b.landed) continue;
        b.v += g * dt;
        b.y += b.v * dt;
        if (b.y >= 0) {
          b.y = 0;
          if (b.v > 160) {
            const hit = b.v;
            b.v = -b.v * b.e;
            const squash = Math.min(0.16, hit / 9000);
            b.el.animate([{ scale: `${1 + squash * 0.6} ${1 - squash}` }, { scale: "1 1" }], { duration: 260, easing: "cubic-bezier(0.34, 1.6, 0.64, 1)" });
            if (b.heavy && hit > 900) root.animate(
              [{ transform: "translateY(0)" }, { transform: "translateY(5px)" }, { transform: "translateY(-3px)" }, { transform: "translateY(1px)" }, { transform: "translateY(0)" }],
              { duration: 320, easing: "ease-out" },
            );
          } else { b.v = 0; b.landed = true; }
        }
        b.el.style.transform = `translateY(${b.y}px)`;
        moving ||= !b.landed;
      }
      if (moving) raf = requestAnimationFrame(tick);
    };
    const go = () => { seen.current = true; last = performance.now(); raf = requestAnimationFrame(tick); };
    if (seen.current) go();
    else {
      // the first drop waits until the scale is on screen
      io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { io?.disconnect(); go(); } }, { threshold: 0.45 });
      io.observe(root);
    }
    return () => { cancelAnimationFrame(raf); io?.disconnect(); };
  }, [stop]);

  return (
    <section className="sz wrap" id="scale" aria-labelledby="sz-title">
      <p className="cx-kicker">{C.scale.kicker[l]}</p>
      <h2 id="sz-title" className="sz__title">{C.scale.title[l]}</h2>
      <div className="sz__grid">
        <div className="sz__control">
          <p className="sz__readout" aria-hidden="true">{packLabel(stop.packs[0].v, l)}</p>
          <label className="sz__range">
            <span className="visually-hidden">{C.scale.label[l]}</span>
            <input
              type="range" min={0} max={all.length - 1} step={1} value={i}
              onChange={(e) => setI(Number(e.target.value))}
              aria-valuetext={`${packLabel(stop.packs[0].v, l)} — ${fmt(stop.packs.length)} ${C.scale.packs[l]}`}
              style={{ "--p": all.length > 1 ? i / (all.length - 1) : 0 } as React.CSSProperties}
            />
          </label>
          <ol className="sz__ticks" aria-hidden="true">
            {all.map((s, k) => (
              <li key={s.key} className={k === i ? "is-on" : ""}>
                <button type="button" tabIndex={-1} onClick={() => setI(k)}>{packLabel(s.packs[0].v, l)}</button>
              </li>
            ))}
          </ol>
          <p className="sz__count" aria-live="polite"><strong>{fmt(stop.packs.length)}</strong> {C.scale.packs[l]}</p>
        </div>
        <div className="sz__stage pk-stage" ref={floor}>
          <span className="pk-stage__light" />
          <span className="pk-stage__floor" />
          <ul
            className="sz__packs" role="list" key={stop.key}
            style={{ "--n": stop.packs.length, "--sum": stop.packs.reduce((t, { v }) => t + (packScale(v) * v.box.w) / v.box.h, 0) } as React.CSSProperties}
          >
            {stop.packs.map(({ p, v }) => (
              <li key={v.id} className="sz__pack" style={{ "--s": packScale(v), "--bw": v.box.w, "--bh": v.box.h } as React.CSSProperties}>
                <FlyLink pack={v.id} href={`/${l}/products/${p.slug}${v.id !== p.defaultVariantId ? `?v=${v.id}` : ""}`} className="sz__link">
                  <span className="sz-drop">
                    <span className="cx-ladder__fig"><PackFigure product={p} pack={v} locale={l} className="is-on" size="large" sizes="300px" /></span>
                  </span>
                  <span className="cx-ladder__name">{packName(p, v, l)}</span>
                </FlyLink>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
