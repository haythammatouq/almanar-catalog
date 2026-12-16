"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { dirOf } from "@/i18n/config";
import { ui } from "@/content/ui";
import type { PackScene } from "./packScene";
import { asset } from "@/lib/asset";

/** Live 3D only where it helps: WebGL available, motion allowed, no data saver. */
function canRun3D(): boolean {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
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
    if (!canvas || !canRun3D()) return;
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

    import("./packScene").then(({ createPackScene }) => {
      if (cancelled) return;
      scene = createPackScene(canvas, {
        url: asset("/media/v10/pack.glb"),
        side: dirOf(locale) === "rtl" ? 1 : -1,
        mode: mode(),
        onReady: () => setLive(true),
        onError: () => { setLive(false); scene?.dispose(); scene = null; },
      });
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("am:hero", onProgress);
      window.addEventListener("am-theme", onTheme);
    }).catch(() => setLive(false));

    return () => {
      cancelled = true;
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
        className="hero__fallback" src={asset("/media/v7/pack_hero.webp")} alt={ui.v8.packAlt[locale]}
        width={763} height={919} fetchPriority="high" decoding="async"
      />
      <canvas ref={canvasRef} className="v-stage__canvas" aria-hidden="true" />
    </div>
  );
}
