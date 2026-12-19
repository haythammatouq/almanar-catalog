"use client";

import { useEffect, useRef } from "react";

/**
 * Fine pointers only, motion allowed: a soft lamp follows the cursor. It is one fixed element moved with a
 * transform. Nothing is written on <html>: an inherited variable there makes the browser restyle the whole
 * page on every pointer move.
 */
export function PointerLight() {
  const lamp = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = lamp.current;
    if (!el || !matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let raf = 0, x = 0, y = 0;
    const tick = () => { raf = 0; el.style.opacity = "1"; el.style.transform = `translate3d(${x}px, ${y}px, 0)`; };
    const move = (e: PointerEvent) => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);
  return <div ref={lamp} className="v-lamp" aria-hidden="true" />;
}
