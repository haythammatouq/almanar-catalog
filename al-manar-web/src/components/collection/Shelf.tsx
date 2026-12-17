"use client";

import { useRef, type ReactNode } from "react";

/**
 * A long shelf that scrolls sideways: with a mouse it can be dragged (with a little glide), and the
 * vertical wheel moves it along while it can still move. Keyboard and touch scroll it natively.
 */
export function Shelf({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLOListElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean; v: number; t: number } | null>(null);

  return (
    <ol
      ref={ref}
      className="bw-shelf__track"
      tabIndex={0}
      onPointerDown={(e) => {
        if (e.pointerType !== "mouse" || e.button !== 0) return;
        drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false, v: 0, t: performance.now() };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        if (Math.abs(dx) > 6) { d.moved = true; e.currentTarget.classList.add("is-dragging"); }
        const now = performance.now();
        const prev = e.currentTarget.scrollLeft;
        e.currentTarget.scrollLeft = d.left - dx;
        d.v = (e.currentTarget.scrollLeft - prev) / Math.max(1, now - d.t);
        d.t = now;
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        const el = e.currentTarget;
        el.classList.remove("is-dragging");
        if (d?.moved) { el.dataset.dragged = "1"; setTimeout(() => { delete el.dataset.dragged; }, 0); }
        if (!d?.moved || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let v = d.v * 16;
        const glide = () => { if (Math.abs(v) < 0.5) return; el.scrollLeft += v; v *= 0.92; requestAnimationFrame(glide); };
        requestAnimationFrame(glide);
      }}
      onPointerLeave={() => { drag.current = null; ref.current?.classList.remove("is-dragging"); }}
      onClickCapture={(e) => { if (ref.current?.dataset.dragged) { e.preventDefault(); e.stopPropagation(); } }}
    >
      {children}
    </ol>
  );
}
