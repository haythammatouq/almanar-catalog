"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { brand } from "@/config/brand";
import { collection as C } from "@/content/collection";
import { colorById, palette } from "@/content/palette";
import { whatsappUrl } from "@/lib/whatsapp";
import { PackFigure } from "../../PackFigure";
import type { Room, SpotId, WalkScene } from "./walkScene";
import { GROUPS, brushFor, firstColour, groupOf, hasColour, listOf, productBySlug, stagesFor, type GroupId } from "./products";
import "./walk.css";

const W = C.walk;
const ROOMS: { id: Room; spot: SpotId }[] = [{ id: "hall", spot: "hall_in" }, { id: "living", spot: "living_a" }, { id: "bed", spot: "bed_a" }];
const TIMES = [{ id: "morning", t: 0 }, { id: "noon", t: 0.3 }, { id: "sunset", t: 0.55 }, { id: "night", t: 1 }] as const;
const timeName = (t: number) => (t < 0.15 ? "morning" : t < 0.45 ? "noon" : t < 0.74 ? "sunset" : "night");
const ICON: Record<string, string> = {
  back: "M14.5 5.5L8 12l6.5 6.5", next: "M9.5 5.5L16 12l-6.5 6.5",
  close: "M6 6l12 12M18 6L6 18", paint: "M4 5h13v5H4zM17 7h3v6h-8v3M10.5 16h3v5h-3z", smart: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8.5h7v3H8zM15 10h1.5v3.3H12V17", look: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 100 6 3 3 0 000-6z",
  fill: "M4 4h16v16H4zM4 14c3-3 5 2 8 0s5-3 8 0M8 4v5M12 4v7M16 4v5", undo: "M9 7L4 12l5 5M4 12h10a6 6 0 016 6", compare: "M12 3v18M4 6h5v12H4zM15 6h5v12h-5z", steps: "M5 4l14 8-14 8z", stop: "M6 6h12v12H6z",
  reset: "M4 12a8 8 0 108-8 8.5 8.5 0 00-6 2.5L4 8.5M4 4v4.5h4.5", house: "M4 11l8-7 8 7v9h-5v-6H9v6H4z", photo: "M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 100 7 3.5 3.5 0 000-7z", sun: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2", moon: "M19 14.5A8 8 0 019.5 5a8 8 0 109.5 9.5z",
};
const Icon = ({ n }: { n: keyof typeof ICON }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[n]} /></svg>;

function ToolButton({ n, label, onClick, pressed, off, cls = "" }: { n: string; label: string; onClick: () => void; pressed?: boolean; off?: boolean; cls?: string }) {
  return <button type="button" className={`wk__tool ${cls}`} aria-label={label} title={label} aria-pressed={pressed} disabled={off} onClick={onClick}><Icon n={n} /><span>{label}</span></button>;
}

/** A row that scrolls sideways, with an arrow at each end whenever it holds more than it shows. */
function Strip({ label, locale: l, className, children }: { label: string; locale: Locale; className: string; children: React.ReactElement }) {
  const box = useRef<HTMLDivElement>(null), [ends, setEnds] = useState({ more: false, start: true, end: true });
  useEffect(() => {
    const el = box.current!.querySelector<HTMLElement>(".wk__scroll")!;
    const look = () => {
      const max = el.scrollWidth - el.clientWidth, at = Math.abs(el.scrollLeft);   // right-to-left counts down from 0
      // the arrows themselves take room: judge by the whole strip, so they never flicker in and out
      setEnds({ more: el.scrollWidth > box.current!.clientWidth + 1, start: at < 3, end: at > max - 3 });
    };
    const ro = new ResizeObserver(look); ro.observe(box.current!); ro.observe(el); el.addEventListener("scroll", look, { passive: true }); look();
    return () => { ro.disconnect(); el.removeEventListener("scroll", look); };
  }, []);
  const turn = (way: 1 | -1) => {
    const el = box.current!.querySelector<HTMLElement>(".wk__scroll")!;
    el.scrollBy({ left: way * (getComputedStyle(el).direction === "rtl" ? -1 : 1) * el.clientWidth * 0.85, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <div ref={box} className={`wk__strip ${className}`} data-more={ends.more}>
      <button type="button" className="wk__arrow" aria-label={`${W.previous[l]}: ${label}`} disabled={ends.start} onClick={() => turn(-1)}><Icon n="back" /></button>
      {children}
      <button type="button" className="wk__arrow" aria-label={`${W.next[l]}: ${label}`} disabled={ends.end} onClick={() => turn(1)}><Icon n="next" /></button>
    </div>
  );
}

/**
 * The house from inside, full screen: a modal dialog with the 3D rooms (walkScene.ts), the paint and the
 * tools. Back, Escape and the cross all leave it. Everything the pointer does has a button too: "paint the
 * whole wall" for the stroke, the room buttons for walking, the arrow keys for looking.
 */
export function WalkIn({ locale: l, start, group: startGroup, onClose }: { locale: Locale; start: SpotId; group?: GroupId; onClose: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null), canvas = useRef<HTMLCanvasElement>(null), sheet = useRef<HTMLDialogElement>(null), scene = useRef<WalkScene | null>(null);
  const [load, setLoad] = useState(0), [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
  const [spot, setSpot] = useState<SpotId>(start), [time, setTimeState] = useState(0.3);
  const [group, setGroup] = useState<GroupId>(startGroup ?? "walls");
  const [slugs, setSlugs] = useState<Partial<Record<GroupId, string>>>({}), [colours, setColours] = useState<Partial<Record<GroupId, string>>>({});
  const [fam, setFam] = useState("earth"), [mode, setMode] = useState<"paint" | "look">("paint");
  const [toast, setToast] = useState(""), [pct, setPct] = useState<number | null>(null), [touched, setTouched] = useState(false), [undoable, setUndoable] = useState(false);
  const [split, setSplit] = useState<number | null>(null), [step, setStep] = useState(-1), [list, setList] = useState<{ room: Room; kind: "wall" | "ceiling" | "door" | "stone"; slug: string; colour: string }[]>([]);
  const [smart, setSmart] = useState(false);
  const toastAt = useRef(0);
  const say = (s: string) => { setToast(s); window.clearTimeout(toastAt.current); toastAt.current = window.setTimeout(() => setToast(""), 4200); };

  const items = useMemo(() => listOf(group), [group]);
  const product = items.find((p) => p.slug === slugs[group]) ?? items[0];
  const colourId = colours[group] ?? firstColour(group), colour = colorById(colourId)!;
  const coloured = hasColour(group, product.slug);
  const brush = useMemo(() => brushFor(group, product, colourId, colour.hex), [group, product, colourId, colour.hex]);
  const steps = product.howToUse[l], demo = step >= 0;

  /* --- open, build, leave */
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  const leave = () => { if ((window.history.state as { amWalk?: boolean } | null)?.amWalk) window.history.back(); else close.current(); };
  useEffect(() => {
    const d = dlg.current!, el = canvas.current!;
    let dead = false, s: WalkScene | null = null;
    if (!d.open) d.showModal();
    const before = window.history.state as Record<string, unknown> | null;
    if (!before?.amWalk) window.history.pushState({ ...(before ?? {}), amWalk: true }, "");
    const pop = () => { if (!(window.history.state as { amWalk?: boolean } | null)?.amWalk) close.current(); };
    window.addEventListener("popstate", pop);
    const vis = () => s?.running(document.visibilityState === "visible");
    const ro = new ResizeObserver(() => s?.resize());
    // the page under the dialog stays where it was
    const stay = (e: Event) => { if (!(e.target as Element).closest?.(".wk__scroll")) e.preventDefault(); };
    d.addEventListener("wheel", stay, { passive: false });
    d.addEventListener("touchmove", stay, { passive: false });
    (async () => {
      try {
        const { createWalk } = await import("./walkScene");
        if (dead) return;
        s = await createWalk(el, {
          calm: matchMedia("(prefers-reduced-motion: reduce)").matches, small: matchMedia("(max-width: 899px), (pointer: coarse)").matches, start, time: 0.3,
          onStep: (k) => { if (!dead) setLoad(k); },
          on: {
            spot: setSpot, refuse: (k) => { if (k !== "floor") say(W.refuse[k][l]); }, progress: (p) => { setPct(p ? p.pct : null); if (p && p.pct > 0) setTouched(true); },
            done: () => { say(W.done[l]); setPct(null); setTouched(true); },
            lost: () => { if (!dead) leave(); },
            changed: () => {
              if (!s) return;
              setUndoable(s.canUndo());
              const seen = new Set<string>();
              setList(s.painted().flatMap((p) => {
                const [slug, c] = p.tag.split("|"), key = `${p.room}|${p.kind}|${p.tag}`;
                if (p.kind === "floor" || seen.has(key)) return [];
                seen.add(key); return [{ room: p.room, kind: p.kind, slug, colour: c }];
              }));
            },
          },
        });
        if (dead) { s.dispose(); return; }
        scene.current = s; ro.observe(el); document.addEventListener("visibilitychange", vis);
        s.resize(); vis(); setReady(true);
      } catch (e) { console.error(e); if (!dead) setFailed(true); }
    })();
    return () => { dead = true; window.removeEventListener("popstate", pop); document.removeEventListener("visibilitychange", vis); d.removeEventListener("wheel", stay); d.removeEventListener("touchmove", stay); ro.disconnect(); scene.current?.dispose(); scene.current = null; window.clearTimeout(toastAt.current); };
    // the scene is built once per visit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (ready) scene.current?.brush(brush); }, [ready, brush]);

  const pickGroup = (g: GroupId) => {
    if (demo) stopDemo();
    setGroup(g); setMode("paint"); scene.current?.mode("paint");
    const id = colours[g] ?? firstColour(g), f = palette.find((x) => x.colors.some((c) => c.id === id)); if (f) setFam(f.id);
    const want = groupOf(g).spot; if (g !== "walls" && spot !== want) scene.current?.go(want);
  };
  const toggleSmart = () => { const on = !smart; setSmart(on); scene.current?.smart(on); if (on && mode !== "paint") hold("paint"); say(on ? W.smartOn[l] : W.smartOff[l]); };
  const hold = (m: "paint" | "look") => { setMode(m); scene.current?.mode(m); };
  const setClock = (t: number) => { setTimeState(t); scene.current?.time(t); };
  const toggleSplit = () => { const v = split === null ? 0.5 : null; setSplit(v); scene.current?.split(v); };
  const dragSplit = (e: React.PointerEvent) => {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = canvas.current!.getBoundingClientRect(), v = Math.min(0.97, Math.max(0.03, (e.clientX - r.left) / r.width)); setSplit(v); scene.current?.split(v);
  };
  const stopDemo = () => { scene.current?.stopDemo(); setStep(-1); };
  const runDemo = async () => {
    const run = stagesFor(group, product, colourId, colour.hex);
    setTouched(true); setStep(run[0]?.step ?? 0);
    await scene.current?.demo(run.map((r) => r.stage), (i) => setStep(run[i].step));
    setStep(-1);
  };
  const fill = () => { if (scene.current?.fill() === null) say(W.none[l]); else setTouched(true); };
  const keys = (e: React.KeyboardEvent) => {
    const k = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
    if (k) { e.preventDefault(); scene.current?.look(k[0], k[1]); }
  };

  const surface = (x: (typeof list)[number]) => `${W.rooms[x.room][l]} · ${W.surfaces[x.kind][l]}`;
  const line = (x: (typeof list)[number]) => { const c = x.colour ? colorById(x.colour) : undefined; return `${productBySlug(x.slug)?.name[l] ?? ""}${c ? ` · ${c.name[l]} (${c.hex})` : ""}`; };
  const message = [W.askIntro[l], "", ...list.map((x) => `- ${surface(x)}: ${line(x)}`), "", W.askOutro[l]].join("\n");
  /** The view as a picture, with the colours used written under it. */
  const photo = async () => {
    const shot = await scene.current?.photo(); if (!shot) return;
    const w = shot.width, u = Math.max(w, 900) / 1000, rows = list.slice(0, 6), strip = Math.round((74 + rows.length * 44) * u), c = document.createElement("canvas");
    c.width = w; c.height = shot.height + strip;
    const g = c.getContext("2d")!, rtl = l === "ar", font = getComputedStyle(dlg.current!).fontFamily;
    g.fillStyle = "#15110d"; g.fillRect(0, 0, w, c.height); g.drawImage(shot, 0, 0);
    g.fillStyle = "#e9a23b"; g.fillRect(0, shot.height, w, 3 * u); g.direction = rtl ? "rtl" : "ltr"; g.textAlign = "start"; g.textBaseline = "middle";
    const X = (v: number) => (rtl ? w - v : v);
    g.fillStyle = "#f6efe4"; g.font = `600 ${22 * u}px ${font}`; g.fillText(brand.name[l], X(28 * u), shot.height + 38 * u, w - 56 * u);
    rows.forEach((x, i) => {
      const y = shot.height + (84 + i * 44) * u, col = x.colour ? colorById(x.colour) : undefined;
      g.fillStyle = col?.hex ?? "#8d7f6c"; g.beginPath(); g.arc(X(42 * u), y, 13 * u, 0, Math.PI * 2); g.fill(); g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = u; g.stroke();
      g.fillStyle = "#d8cdbc"; g.font = `400 ${17 * u}px ${font}`; g.fillText(`${surface(x)}: ${line(x)}`, X(68 * u), y, w - 96 * u);
    });
    c.toBlob((b) => { if (!b) return; const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "al-manar-room.jpg"; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, "image/jpeg", 0.92);
  };
  const room = ROOMS.find((r) => spot.startsWith(r.id))!.id;

  return (
    <dialog ref={dlg} className="wk" aria-label={W.title[l]} data-ready={ready} data-mode={mode} data-demo={demo} onCancel={(e) => { e.preventDefault(); leave(); }}>
      <canvas ref={canvas} className="wk__canvas" tabIndex={0} role="img" aria-label={W.label[l]} onKeyDown={keys} />
      <div className="wk__vignette" aria-hidden="true" />

      {!ready && (
        <div className="wk__load" role="status">
          <div className="wk__door" style={{ "--k": load } as React.CSSProperties} aria-hidden="true"><i /></div>
          <p>{failed ? W.failed[l] : W.loading[l]}</p>
        </div>
      )}

      <div className="wk__top">
        <button type="button" className="wk__x" onClick={leave} aria-label={W.leave[l]} title={W.leave[l]}><Icon n="close" /></button>
        <div className="wk__rooms" role="group" aria-label={W.roomsLabel[l]}>
          {ROOMS.map((r) => <button key={r.id} type="button" aria-pressed={room === r.id} onClick={() => scene.current?.go(r.spot)}>{W.rooms[r.id][l]}</button>)}
        </div>
        <label className="wk__time" style={{ "--t": time } as React.CSSProperties}>
          <Icon n="sun" />
          <input type="range" min={0} max={1} step={0.01} value={time} aria-label={W.time[l]} aria-valuetext={W.times[timeName(time)][l]} onChange={(e) => setClock(+e.target.value)} list="wk-times" />
          <datalist id="wk-times">{TIMES.map((t) => <option key={t.id} value={t.t} />)}</datalist>
          <Icon n="moon" /><output>{W.times[timeName(time)][l]}</output>
        </label>
        <button type="button" className="wk__mine" aria-label={list.length ? `${W.project[l]} (${list.length})` : W.project[l]} onClick={() => sheet.current?.showModal()} aria-haspopup="dialog"><Icon n="house" /><span>{W.project[l]}</span>{list.length > 0 && <b>{list.length}</b>}</button>
      </div>

      {ready && !touched && <div className="wk__hint" aria-hidden="true"><i className="wk__hand" /><p>{W.hint[l]}</p><small>{W.hint2[l]}</small></div>}
      <p className="wk__toast" role="status" data-on={!!toast}>{toast}</p>
      {pct !== null && pct > 0 && !demo && <p className="wk__pct" style={{ "--p": pct } as React.CSSProperties} aria-hidden="true"><b>{pct}%</b></p>}
      {demo && steps[step] && <p className="wk__step" key={step} aria-live="polite"><span>{step + 1}</span>{steps[step]}</p>}
      {split !== null && (
        <div className="wk__split" style={{ left: `${split * 100}%` }} onPointerDown={dragSplit} onPointerMove={dragSplit}>
          <span>{W.before[l]}</span><i /><span>{W.after[l]}</span>
        </div>
      )}

      <div className="wk__tools" role="toolbar" aria-label={W.title[l]}>
        <ToolButton n="paint" label={W.tools.paint[l]} onClick={() => hold("paint")} pressed={mode === "paint"} off={demo} />
        <ToolButton n="smart" label={W.tools.smart[l]} onClick={toggleSmart} pressed={smart} off={demo || !ready} cls="wk__tool--smart" />
        <ToolButton n="look" label={W.tools.look[l]} onClick={() => hold("look")} pressed={mode === "look"} off={demo} />
        <ToolButton n="fill" label={W.tools.fill[l]} onClick={fill} off={demo || !ready} cls="wk__tool--fill" />
        <ToolButton n="undo" label={W.tools.undo[l]} onClick={() => scene.current?.undo()} off={demo || !undoable} />
        <ToolButton n="compare" label={W.tools.compare[l]} onClick={toggleSplit} pressed={split !== null} />
        {demo ? <ToolButton n="stop" label={W.tools.stop[l]} onClick={stopDemo} /> : <ToolButton n="steps" label={W.tools.steps[l]} onClick={runDemo} off={!ready} />}
      </div>

      <div className="wk__dock">
        <div className="wk__groups" role="group" aria-label={W.groupsLabel[l]}>
          {GROUPS.map((g) => <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => pickGroup(g.id)}>{W.groups[g.id][l]}</button>)}
        </div>
        <Strip key={group} label={W.product[l]} locale={l} className="wk__strip--products"><ul className="wk__products wk__scroll" role="radiogroup" aria-label={W.product[l]}>
          {items.map((p) => {
            const v = p.variants.find((x) => x.id === p.defaultVariantId) ?? p.variants[0];
            return (
              <li key={p.slug} role="none" style={{ "--s": 1, "--bw": v.box.w, "--bh": v.box.h } as React.CSSProperties}>
                <button type="button" role="radio" aria-checked={p.slug === product.slug} disabled={demo} onClick={() => setSlugs((o) => ({ ...o, [group]: p.slug }))}>
                  <span className="rg__fig"><PackFigure product={p} pack={v} locale={l} className="is-on" /></span><span>{p.name[l]}</span>
                </button>
              </li>
            );
          })}
        </ul></Strip>
        {coloured ? (
          <div className="wk__colours">
            <Strip label={W.family[l]} locale={l} className="wk__strip--fams"><div className="wk__fams wk__scroll" role="group" aria-label={W.family[l]}>
              {palette.map((f) => <button key={f.id} type="button" aria-pressed={fam === f.id} title={f.name[l]} aria-label={f.name[l]} style={{ "--a": f.colors[2].hex, "--b": f.colors[6].hex } as React.CSSProperties} onClick={() => setFam(f.id)} />)}
            </div></Strip>
            <div className="wk__shades" role="radiogroup" aria-label={W.colour[l]}>
              {(palette.find((f) => f.id === fam) ?? palette[0]).colors.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={c.id === colourId} aria-label={c.name[l]} title={c.name[l]} disabled={demo} style={{ "--c": c.hex } as React.CSSProperties} onClick={() => setColours((o) => ({ ...o, [group]: c.id }))} />
              ))}
            </div>
            <p className="wk__name"><i style={{ background: colour.hex }} />{colour.name[l]}</p>
          </div>
        ) : <p className="wk__own">{W.own[l]}</p>}
      </div>

      <dialog ref={sheet} className="wk__sheet" aria-label={W.projectTitle[l]} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} onCancel={(e) => e.stopPropagation()}>
        <div className="wk__sheetin wk__scroll">
          <button type="button" className="wk__x" onClick={() => sheet.current?.close()} aria-label={W.close[l]}><Icon n="close" /></button>
          <h2>{W.projectTitle[l]}</h2>
          {list.length === 0 ? <p className="wk__own">{W.empty[l]}</p> : (
            <ul>{list.map((x) => <li key={surface(x) + line(x)}><i style={{ background: x.colour ? colorById(x.colour)?.hex : "#e9e3d7" }} /><div><b>{surface(x)}</b><span>{line(x)}</span></div></li>)}</ul>
          )}
          <div className="wk__acts">
            {list.length > 0 && <a href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">{W.ask[l]}</a>}
            <button type="button" onClick={photo}><Icon n="photo" />{W.photo[l]}</button>
            {undoable && <button type="button" className="is-quiet" onClick={() => { scene.current?.reset(); sheet.current?.close(); }}>{W.tools.reset[l]}</button>}
          </div>
          <p className="wk__note">{W.note[l]}</p>
        </div>
      </dialog>
    </dialog>
  );
}
