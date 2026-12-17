"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { dirOf } from "@/i18n/config";
import { ui } from "@/content/ui";
import type { PackScene } from "./packScene";
import { afterSplash } from "@/lib/after-splash";
import { asset } from "@/lib/asset";
import pyramid from "@/data/hero-pyramid.json";

/** Live 3D only where it helps: WebGL available, motion allowed, no data saver. */
function canRun3D(): boolean {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return false;
  // no throwaway context: the first WebGL context starts the GPU process, which can take a second; the
  // real renderer is created once, later, and a failure there falls back to the still image
  return "WebGLRenderingContext" in window;
}


/**
 * The hero stage. The static pack render is always in the markup (LCP, no-JS, reduced motion,
 * WebGL failure). When the live scene is ready it cross-fades in and the image steps back.
 * Scroll progress arrives from the Motion controller as the "am:hero" window event (detail 0..1).
 */
export function HeroStage({ locale }: { locale: Locale }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const giveUp = () => document.documentElement.removeAttribute("data-hero3d");
    if (!canvas || !canRun3D()) { giveUp(); return; }
    let scene: PackScene | null = null;
    let cancelled = false;
    const hero = canvas.closest("section");

    const onMove = (e: PointerEvent) => {
      if (!scene || e.pointerType === "touch") return;
      const r = hero?.getBoundingClientRect();
      if (!r) return;
      scene.setPointer(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    };
    const onProgress = (e: Event) => scene?.setProgress((e as CustomEvent<number>).detail);
    const mode = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
    const onTheme = () => scene?.setMode(mode());

    const stopWaiting = afterSplash(() => import("./packScene").then(({ createPackScene }) => {
      if (cancelled) return;
      scene = createPackScene(canvas, {
        url: asset("/media/v10/pack.glb"),
        packs: pyramid.packs.map((p) => ({ ...p, label: asset(p.label) })),
        side: dirOf(locale) === "rtl" ? 1 : -1,
        mode: mode(),
        onReady: () => setLive(true),
        onError: () => { setLive(false); giveUp(); scene?.dispose(); scene = null; },
      });
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("am:hero", onProgress);
      window.addEventListener("am-theme", onTheme);
    }).catch(() => { setLive(false); giveUp(); }));

    return () => {
      cancelled = true;
      stopWaiting();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("am:hero", onProgress);
      window.removeEventListener("am-theme", onTheme);
      scene?.dispose();
    };
  }, [locale]);

  return (
    <div className="v-stage" data-live={live}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="hero__fallback" src={asset("/media/v10/lux-pyramid.webp")} alt={ui.v8.packAlt[locale]}
        width={2000} height={920} fetchPriority="high" decoding="async"
      />
      <canvas ref={canvasRef} className="v-stage__canvas" aria-hidden="true" />
    </div>
  );
}
