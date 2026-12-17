"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Locale } from "@/i18n/config";
import { v10 } from "@/content/v10";
import { usePaint } from "@/lib/paint-store";
import { ColorDeck } from "./ColorDeck";

const L = v10.chapters.light;

/**
 * "Light reveals colour": a furnished living room (Blender render) in low light. Where the light
 * falls, the back wall shows the chosen colour, multiplied onto the render through a wall matte so
 * its real light and shadow stay on top. Pointer (or touch drag) moves the light; until then it
 * wanders by itself (CSS). Colours come from the shared colour library and are illustrative only.
 * Reduced motion: the light rests, larger.
 */
export function LightWall({ locale }: { locale: Locale }) {
  const room = useRef<HTMLDivElement>(null);
  const paint = usePaint();
  const [full, setFull] = useState(false);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    const el = room.current;
    if (!el) return;
    let raf = 0, x = 50, y = 45;
    const apply = () => { raf = 0; el.style.setProperty("--lx", `${x}%`); el.style.setProperty("--ly", `${y}%`); };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      x = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100));
      y = Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100));
      setHeld(true);
      if (!raf) raf = requestAnimationFrame(apply);
    };
    // On touch the room is a light pad: a finger on it moves the light in every direction instead of
    // scrolling the page (touch-action: none in CSS), and keeps steering it if it slides off the edge.
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") el.setPointerCapture?.(e.pointerId);
      move(e);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", down);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerdown", down); cancelAnimationFrame(raf); };
  }, []);

  return (
    <section id="light" className="v-light" aria-labelledby="light-title" style={{ "--paint": paint.hex } as CSSProperties}>
      <div className="wrap v-light__head" data-reveal data-stagger>
        <p className="v-label"><span aria-hidden="true">05</span>{L.label[locale]}</p>
        <h2 id="light-title" className="v-light__title">{L.title[locale]}</h2>
        <p className="v-light__intro">{L.intro[locale]}</p>
      </div>

      <div className="v-light__frame" data-wipe>
        <div ref={room} className="v-room" data-held={held} data-full={full} role="img" aria-label={`${L.alt[locale]} ${paint.name[locale]}.`}>
          <span className="v-room__base" aria-hidden="true" />
          {/* the Luxses stand in the right corner keeps its own light while the room sleeps */}
          <span className="v-room__stand" aria-hidden="true" />
          <span className="v-room__lit" aria-hidden="true">
            <span className="v-room__img" />
            <span className="v-room__paint" />
          </span>
          <span className="v-room__glow" aria-hidden="true" />
        </div>
        <p className="v-light__touch">{L.touch[locale]}</p>
      </div>

      <div className="wrap">
        <div className="v-light__tools">
          <p className="v-label">{v10.chapters.deck.label[locale]}</p>
          <button type="button" className="lux-link" aria-pressed={full} onClick={() => setFull((f) => !f)}>
            {full ? L.unfill[locale] : L.fill[locale]}
          </button>
        </div>
        <ColorDeck locale={locale} />
        <p className="v-light__note">{L.note[locale]}</p>
      </div>
    </section>
  );
}
