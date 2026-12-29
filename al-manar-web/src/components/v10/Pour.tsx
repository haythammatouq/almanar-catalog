"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type { Locale } from "@/i18n/config";
import { v10 } from "@/content/v10";
import { getPaint, subscribePaint } from "@/lib/paint-store";
import { ColorDeck } from "./ColorDeck";
import type { PourScene } from "./pourScene";
import { afterSplash } from "@/lib/after-splash";
import { asset } from "@/lib/asset";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const C = v10.chapters.craft;

function canRun3D(): boolean {
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return false;
  // no throwaway context (it starts the GPU process early and can freeze the page start); the scene is
  // created only when its chapter comes near, and a failure there keeps the still image
  return "WebGLRenderingContext" in window;
}

/**
 * "Quality starts in the details": a daylit studio desk (Blender backdrop) where the pail pours the
 * visitor's colour, live in three.js with the backdrop's own camera. The section is tall with a
 * sticky stage (on phones nothing sticks): scrolling tilts the pail and starts the pour; the colour chips below pour a new colour
 * over the last. Without WebGL the backdrop stays as a still; with reduced motion the pour is drawn
 * once, at rest, and redrawn when the colour changes.
 */
export function Pour({ locale, children }: { locale: Locale; children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<PourScene | null>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !canRun3D()) return;
    let cancelled = false;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let unsub = () => {};
    let stopWaiting = () => {};
    // load three.js only when the chapter is near
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      new Image().src = asset("/media/v10/office.webp");   // the backdrop the live scene swaps to
      stopWaiting = afterSplash(() => import("./pourScene").then(({ createPourScene }) => {
        if (cancelled) return;
        scene.current = createPourScene(cv, {
          url: asset("/media/v10/pack.glb"), color: getPaint().hex, still,
          onReady: () => setLive(true),
          onError: () => { setLive(false); scene.current?.dispose(); scene.current = null; },
        });
        unsub = subscribePaint(() => scene.current?.setColor(getPaint().hex));
      }).catch(() => setLive(false)));
    }, { rootMargin: "100% 0px" });   // one screen ahead: live before the visitor arrives, and never part of the page load
    io.observe(cv);
    return () => { cancelled = true; stopWaiting(); io.disconnect(); unsub(); scene.current?.dispose(); scene.current = null; };
  }, []);

  useGSAP(() => {
    const el = root.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onUpdate = (s: ScrollTrigger) => scene.current?.setProgress(s.progress);
    const mm = gsap.matchMedia();
    mm.add("(min-width: 900px) and (min-height: 561px)", () => { ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onUpdate }); });
    // phones: the scene is not pinned; it pours while it comes up the screen
    mm.add("(max-width: 899px), (max-height: 560px)", () => { ScrollTrigger.create({ trigger: el.querySelector(".v-craft__window"), start: "top 85%", end: "top 12%", onUpdate }); });
    return () => mm.revert();
  }, { scope: root });

  return (
    <section id="craft" ref={root} className="v-craft" aria-labelledby="craft-title">
      <div className="v-craft__sticky">
        <div className="wrap v-craft__grid">
          <div className="v-craft__text">
            {children}
            <p className="v-craft__pick">{C.pick[locale]}</p>
            <ColorDeck locale={locale} compact />
          </div>
          <figure className="v-craft__window">
            <div className="v-craft__frame" data-live={live} role="img" aria-label={C.alt[locale]}>
              <canvas ref={canvas} aria-hidden="true" />
            </div>
            <figcaption>{C.caption[locale]}</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
