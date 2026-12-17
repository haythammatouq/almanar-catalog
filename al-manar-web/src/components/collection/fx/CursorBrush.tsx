"use client";

import { useEffect, useSyncExternalStore } from "react";
import { asset } from "@/lib/asset";
import { getBrush, onBrush } from "@/lib/brush-pref";

/** The bristle tip in the brush image (162 × 176 px, shown at a third). */
const HOT = { x: 5.1, y: 53.9 };
const LIFE = 650; // ms a stroke takes to dry away

/**
 * The site's cursor, for fine pointers with motion allowed: a real paint brush (rendered in Blender,
 * production/blender/scripts/make_cursor_brush.py) whose tip is the hot spot. Optional: off until the
 * visitor turns it on with the header's brush button, which also picks the paint colour. It sits right on
 * the pointer (no easing lag) and lays a short bristled stroke in that colour that dries in under a second. Over links and buttons the brush
 * tilts, ready; a press dabs a spot. Over text fields the system cursor comes back.
 * Purely decorative: pointer-events none, nothing in it carries content.
 */
export function CursorBrush() {
  const paint = useSyncExternalStore(onBrush, getBrush, () => null);
  useEffect(() => {
    if (!paint || !matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const root = document.documentElement;
    const layer = document.createElement("div");
    layer.className = "cb";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML = `<canvas class="cb__trail"></canvas><span class="cb__brush"><img alt="" src="${asset("/media/ui/brush.png")}" /><i style="--mask:url('${asset("/media/ui/brush-mask.png")}')"></i></span>`;
    document.body.append(layer);
    const canvas = layer.querySelector("canvas")!;
    const brush = layer.querySelector<HTMLElement>(".cb__brush")!;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const size = () => { canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; };
    size();
    root.classList.add("has-cb");

    type P = { x: number; y: number; t: number; w: number; c: string; nx: number; ny: number };
    const pts: P[] = [];
    let x = -200, y = -200, bx = x, by = y, tilt = 0, mode = "", raf = 0, lastX = x, lastY = y;
    const colour = paint;

    const modeAt = (el: Element | null) => {
      if (!el) return "";
      if (el.closest("input, textarea, select, [contenteditable]")) return "text";
      if (el.closest("a, button, [role=radio], [role=button], label, summary, canvas")) return "ready";
      return "";
    };
    const frame = () => {
      raf = 0;
      const vx = x - bx;
      bx = x; by = y;
      const want = (mode === "ready" ? -16 : 0) + Math.max(-12, Math.min(12, vx * 0.5));
      tilt += (want - tilt) * 0.2;
      brush.style.transform = `translate(${bx - HOT.x}px, ${by - HOT.y}px) rotate(${tilt}deg)`;
      brush.style.setProperty("--paint", colour);

      const now = performance.now();
      while (pts.length && now - pts[0].t > LIFE) pts.shift();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineCap = "round";
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        if (b.t - a.t > 90) continue; // a lifted brush, not a stroke
        const life = Math.max(0, 1 - (now - b.t) / LIFE);
        const ease = life * life * (3 - 2 * life);
        // the body of the stroke: a solid band of paint that narrows as it dries
        ctx.strokeStyle = b.c;
        ctx.globalAlpha = 0.92 * ease;
        ctx.lineWidth = dpr * b.w * (0.35 + 0.65 * ease);
        ctx.beginPath(); ctx.moveTo(a.x * dpr, a.y * dpr); ctx.lineTo(b.x * dpr, b.y * dpr); ctx.stroke();
        // bristle marks across it: lighter and darker streaks, the flat brush's texture
        const bristles = 4;
        for (let k = 0; k < bristles; k++) {
          const o = (k / (bristles - 1) - 0.5) * b.w * (0.3 + 0.62 * ease);
          ctx.strokeStyle = k % 2 ? "rgb(255 255 255)" : "rgb(0 0 0)";
          ctx.globalAlpha = ease * (k % 2 ? 0.16 : 0.12);
          ctx.lineWidth = dpr * 1.1;
          ctx.beginPath();
          ctx.moveTo((a.x + a.nx * o) * dpr, (a.y + a.ny * o) * dpr);
          ctx.lineTo((b.x + b.nx * o) * dpr, (b.y + b.ny * o) * dpr);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      if (Math.abs(want - tilt) > 0.1 || pts.length) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX; y = e.clientY;
      const m = modeAt(e.target as Element);
      if (m !== mode) { mode = m; layer.dataset.mode = m; }
      const dx = x - lastX, dy = y - lastY, d = Math.hypot(dx, dy);
      if (m !== "text" && d > 0.5) {
        // the band lies across the movement; a fast flick leaves a thinner, drier stroke
        pts.push({ x, y, t: performance.now(), w: Math.max(5, 12 - d * 0.1), c: colour, nx: -dy / d, ny: dx / d });
      }
      lastX = x; lastY = y;
      layer.classList.add("is-in");
      kick();
    };
    const leave = () => layer.classList.remove("is-in");
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      layer.classList.add("is-down");
      // a dab: a short cross-band at the tip
      const t = performance.now();
      for (let i = 0; i < 5; i++) pts.push({ x: x + i * 1.6, y: y - i * 1.2, t: t + i, w: 12, c: colour, nx: 0.6, ny: 0.8 });
      kick();
    };
    const up = () => layer.classList.remove("is-down");

    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", down, { passive: true });
    addEventListener("pointerup", up, { passive: true });
    addEventListener("resize", size);
    document.addEventListener("mouseleave", leave);
    return () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", down);
      removeEventListener("pointerup", up);
      removeEventListener("resize", size);
      document.removeEventListener("mouseleave", leave);
      cancelAnimationFrame(raf);
      layer.remove();
      root.classList.remove("has-cb");
    };
  }, [paint]);
  return null;
}

