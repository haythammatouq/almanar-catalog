"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/i18n/config";
import { ui } from "@/content/ui";
import { brushColours, getBrush, onBrush, setBrush } from "@/lib/brush-pref";

/**
 * The header's brush button (fine pointers only): turns the paint-brush cursor on or off and picks its
 * colour, from six house colours or any colour. Off by default; the choice is remembered.
 */
export function BrushToggle({ locale: l }: { locale: Locale }) {
  const colour = useSyncExternalStore(onBrush, getBrush, () => null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const t = ui.brush;

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("pointerdown", away);
    addEventListener("keydown", esc);
    return () => { removeEventListener("pointerdown", away); removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div className="brush-tg" ref={box}>
      <button type="button" className={`brush-tg__btn${colour ? " is-on" : ""}`} aria-expanded={open} aria-haspopup="true"
        aria-label={t.label[l]} title={t.label[l]} style={{ "--paint": colour ?? "currentColor" } as React.CSSProperties} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 3.5l6 6-7.8 7.8-6-6z" /><path d="M6.7 11.3 4 14c-1.3 1.3-1 3.2-.5 4.5.6 1.4-.2 2.5-.9 3 2.6.3 5.2-.4 6.6-1.8l2.5-2.5" className="brush-tg__tip" /></svg>
      </button>
      {open && (
        <div className="brush-tg__panel" role="group" aria-label={t.label[l]}>
          <button type="button" className="brush-tg__off" aria-pressed={!colour} onClick={() => setBrush(null)}>{t.off[l]}</button>
          <div className="brush-tg__sw">
            {brushColours.map((c) => (
              <button key={c} type="button" aria-pressed={colour === c} aria-label={`${t.colour[l]} ${c}`} style={{ "--paint": c } as React.CSSProperties} onClick={() => setBrush(c)} />
            ))}
            <label className="brush-tg__any" title={t.any[l]}>
              <input type="color" value={colour ?? "#E9A23B"} aria-label={t.any[l]} onChange={(e) => setBrush(e.target.value)} />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
