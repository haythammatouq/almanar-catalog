"use client";

import { useEffect } from "react";

/**
 * Fine pointers only, motion allowed: a soft lamp follows the cursor across the page (CSS reads --mx/--my
 * on <html>), and .v-magnet buttons lean a few pixels towards it. Nothing here carries content.
 */
export function PointerLight() {
  useEffect(() => {
    if (!matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const root = document.documentElement;
    root.classList.add("has-pointer");
    let raf = 0, x = 0, y = 0;
    const tick = () => {
      raf = 0;
      root.style.setProperty("--mx", `${x}px`);
      root.style.setProperty("--my", `${y}px`);
      for (const el of document.querySelectorAll<HTMLElement>(".v-magnet")) {
        const r = el.getBoundingClientRect();
        const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy), reach = 140;
        el.style.translate = d < reach ? `${(dx * (1 - d / reach) * 0.25).toFixed(1)}px ${(dy * (1 - d / reach) * 0.25).toFixed(1)}px` : "";
      }
    };
    const move = (e: PointerEvent) => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); root.classList.remove("has-pointer"); };
  }, []);
  return null;
}
