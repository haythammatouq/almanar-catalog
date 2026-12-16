"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import {
  bodyFonts, colorTokens, cssVar, defaultTheme, displayFonts, scales, themes,
  type ColorToken, type Mode, type Palette, type ScaleKey,
} from "@/config/themes";
import { setTheme, useTheme } from "@/lib/theme";
import "./studio.css";

/**
 * AL MANAR DESIGN STUDIO (development / preview only).
 * Edits the homepage's navy design tokens live: presets, every colour token for the
 * dark AND the light mode (written as html[data-theme=...] rules in one <style>),
 * font pairings and scale controls (grid density, radius, shadow, spacing, motion).
 * Undo, reset, save to this browser, export and import validated JSON.
 */

type State = {
  theme: string;
  dark: Palette;
  light: Palette;
  display: string;
  body: string;
  scales: Record<ScaleKey, number>;
};

const STORE = "am-studio";
const STYLE_ID = "am-studio-css";
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const palette = z.object(Object.fromEntries(colorTokens.map((k) => [k, hex])) as Record<ColorToken, typeof hex>);
const schema = z.object({
  v: z.literal(2),
  theme: z.string().max(40),
  dark: palette,
  light: palette,
  display: z.enum(displayFonts.map((f) => f.id) as [string, ...string[]]),
  body: z.enum(bodyFonts.map((f) => f.id) as [string, ...string[]]),
  scales: z.object(Object.fromEntries(Object.entries(scales).map(([k, s]) => [k, z.number().min(s.min).max(s.max)])) as Record<ScaleKey, z.ZodNumber>),
});

const defaults = (): State => ({
  theme: defaultTheme.id,
  dark: { ...defaultTheme.dark },
  light: { ...defaultTheme.light },
  display: displayFonts[0].id,
  body: bodyFonts[0].id,
  scales: Object.fromEntries(Object.entries(scales).map(([k, s]) => [k, s.value])) as Record<ScaleKey, number>,
});

const labels: Record<ColorToken, string> = {
  bg: "Background", bg2: "Secondary background", surface: "Elevated surface", interactive: "Interactive surface",
  card: "Product card", well: "Product stage", light: "Stage light", gold: "Gold accent", goldMuted: "Muted gold",
  heading: "Headings", text: "Body text", muted: "Secondary text", border: "Borders", button: "Button", buttonText: "Button text",
};
const scaleLabels: Record<ScaleKey, string> = {
  headingScale: "Heading scale", contentWidth: "Content width", sectionSpace: "Section spacing", cardMin: "Product grid density (min card width)",
  radius: "Card radius", shadow: "Shadow intensity", motion: "Animation intensity",
};

/** The stylesheet for a state (also what is saved for the head boot script). */
function cssOf(s: State) {
  const block = (p: Palette) => colorTokens.map((k) => `${cssVar[k]}:${p[k]}`).join(";");
  const root = [
    `--font-display:${displayFonts.find((f) => f.id === s.display)?.stack ?? displayFonts[0].stack}`,
    `--font-body:${bodyFonts.find((f) => f.id === s.body)?.stack ?? bodyFonts[0].stack}`,
    ...(Object.keys(scales) as ScaleKey[]).map((k) => `${scales[k].var}:${s.scales[k]}${scales[k].unit}`),
  ].join(";");
  return `:root,html[data-theme="dark"]{${block(s.dark)}}html[data-theme="light"]{${block(s.light)}}:root{${root}}`;
}
function applyCss(css: string) {
  let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!el) { el = document.createElement("style"); el.id = STYLE_ID; document.head.appendChild(el); }
  el.textContent = css;
}

export function DesignStudio() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State>(defaults);
  const [history, setHistory] = useState<State[]>([]);
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const ready = useRef(false);
  const mode = useTheme();

  // load saved state and the URL override (?theme=...) once
  useEffect(() => {
    let s = defaults();
    try {
      const saved = schema.safeParse(JSON.parse(localStorage.getItem(STORE) ?? "null")?.state);
      if (saved.success) { const { v: _v, ...rest } = saved.data; void _v; s = rest; }
    } catch { /* nothing saved */ }
    const t = themes.find((x) => x.id === new URLSearchParams(location.search).get("theme"));
    if (t) s = { ...s, theme: t.id, dark: { ...t.dark }, light: { ...t.light } };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from browser-only storage and URL
    setState(s);
    ready.current = true;
  }, []);

  // apply every change live
  useEffect(() => { if (ready.current) applyCss(cssOf(state)); }, [state]);

  const change = useCallback((next: State | ((s: State) => State)) => {
    setState((prev) => {
      const n = typeof next === "function" ? next(prev) : next;
      setHistory((h) => [...h.slice(-49), prev]);
      return n;
    });
  }, []);

  const undo = () => {
    setHistory((h) => {
      if (!h.length) return h;
      setState(h[h.length - 1]);
      return h.slice(0, -1);
    });
  };
  const reset = () => { change(defaults()); setMessage("Reset to the proposed defaults (not saved yet)."); };
  const save = () => {
    localStorage.setItem(STORE, JSON.stringify({ v: 2, css: cssOf(state), state: { v: 2, ...state } }));
    setMessage("Saved in this browser. It loads on every visit until you reset and save.");
  };
  const clearSaved = () => { localStorage.removeItem(STORE); setMessage("Saved design removed from this browser."); };
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ v: 2, ...state }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `al-manar-design-tokens-${state.theme}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const importJson = async (file: File) => {
    try {
      const parsed = schema.safeParse(JSON.parse(await file.text()));
      if (!parsed.success) { setMessage(`Import refused: ${parsed.error.issues[0]?.path.join(".") || "format"} is not valid.`); return; }
      const { v: _v, ...rest } = parsed.data;
      void _v;
      change(rest);
      setMessage("Imported. Press Save to keep it.");
    } catch { setMessage("Import refused: the file is not valid JSON."); }
  };

  const setColor = (m: Mode, k: ColorToken, v: string) => {
    if (!/^#[0-9a-fA-F]{6}$/.test(v)) return;
    change((s) => ({ ...s, theme: "custom", [m]: { ...s[m], [k]: v.toUpperCase() } }));
  };
  const pal = state[mode];

  return (
    <div className="studio" dir="ltr" lang="en">
      <button type="button" className="studio__toggle" aria-expanded={open} aria-controls="am-studio" onClick={() => setOpen((o) => !o)}>
        {open ? "Close studio" : "Design Studio"}
      </button>
      {open && (
        <aside id="am-studio" className="studio__panel" aria-label="Al Manar Design Studio">
          <header className="studio__head">
            <p className="studio__brand">AL MANAR DESIGN STUDIO</p>
            <p className="studio__sub">Development preview only. Proposed navy tokens, not approved brand colours.</p>
            <div className="studio__row">
              <button type="button" onClick={undo} disabled={!history.length}>Undo</button>
              <button type="button" onClick={reset}>Reset</button>
              <button type="button" className="is-main" onClick={save}>Save</button>
            </div>
            {message && <p className="studio__msg" role="status">{message}</p>}
          </header>

          <section>
            <h2>Mode being edited</h2>
            <div className="studio__seg" role="group" aria-label="Mode">
              {(["dark", "light"] as const).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setTheme(m)}>{m === "dark" ? "Midnight dark" : "Platinum light"}</button>
              ))}
            </div>
          </section>

          <section>
            <h2>Presets</h2>
            <ul className="studio__themes">
              {themes.map((t) => (
                <li key={t.id}>
                  <button type="button" aria-pressed={state.theme === t.id} onClick={() => change((s) => ({ ...s, theme: t.id, dark: { ...t.dark }, light: { ...t.light } }))}>
                    <span className="studio__swatches" aria-hidden="true">
                      {(["bg", "surface", "gold"] as const).map((k) => <i key={k} style={{ background: t.dark[k] }} />)}
                      {(["bg", "heading"] as const).map((k) => <i key={`l${k}`} style={{ background: t.light[k] }} />)}
                    </span>
                    <span>{t.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2>Colours ({mode === "dark" ? "dark mode" : "light mode"})</h2>
            <ul className="studio__colors">
              {colorTokens.map((k) => (
                <li key={k}>
                  <label htmlFor={`st-${k}`}>{labels[k]}</label>
                  <input type="color" aria-label={`${labels[k]} picker`} value={pal[k].toLowerCase()} onChange={(e) => setColor(mode, k, e.target.value)} />
                  <HexInput id={`st-${k}`} value={pal[k]} onCommit={(v) => setColor(mode, k, v)} />
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2>Typography</h2>
            <label className="studio__field">Display font
              <select value={state.display} onChange={(e) => change((s) => ({ ...s, display: e.target.value }))}>
                {displayFonts.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </label>
            <label className="studio__field">Body font
              <select value={state.body} onChange={(e) => change((s) => ({ ...s, body: e.target.value }))}>
                {bodyFonts.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </label>
          </section>

          <section>
            <h2>Layout and motion</h2>
            {(Object.keys(scales) as ScaleKey[]).map((k) => (
              <label key={k} className="studio__field">
                <span>{scaleLabels[k]} <output>{state.scales[k]}{scales[k].unit}</output></span>
                <input type="range" min={scales[k].min} max={scales[k].max} step={scales[k].step} value={state.scales[k]}
                  onChange={(e) => change((s) => ({ ...s, scales: { ...s.scales, [k]: Number(e.target.value) } }))} />
              </label>
            ))}
          </section>

          <section>
            <h2>Tokens file</h2>
            <div className="studio__row">
              <button type="button" onClick={exportJson}>Export JSON</button>
              <button type="button" onClick={() => fileRef.current?.click()}>Import JSON</button>
              <button type="button" onClick={clearSaved}>Forget saved</button>
            </div>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importJson(f); e.target.value = ""; }} />
          </section>
        </aside>
      )}
    </div>
  );
}

function HexInput({ id, value, onCommit }: { id: string; value: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [prev, setPrev] = useState(value);
  if (prev !== value) { setPrev(value); setDraft(value); }
  const valid = /^#[0-9a-fA-F]{6}$/.test(draft);
  return (
    <input id={id} className="studio__hex" value={draft} maxLength={7} spellCheck={false} aria-invalid={!valid || undefined}
      onChange={(e) => { const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`; setDraft(v); if (/^#[0-9a-fA-F]{6}$/.test(v)) onCommit(v); }} />
  );
}
