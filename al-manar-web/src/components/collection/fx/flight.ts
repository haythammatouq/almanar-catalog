/**
 * The pack that flies: clicking a pack in the catalog lifts a copy of its image off the card; the copy lives
 * on <body>, so it survives the client-side navigation, and the product page lands it exactly on its stage.
 * If no page claims it (a new tab, a slow load), it simply fades away. No-ops with reduced motion.
 */
type Flight = { id: string; el: HTMLImageElement; from: DOMRect; timer: number };
let current: Flight | null = null;

const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

function drop(f: Flight) {
  clearTimeout(f.timer);
  f.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: "forwards" }).onfinish = () => f.el.remove();
}

/** Lift a copy of `img` and keep it in the air until `land` is called for `packId`. */
export function launch(img: HTMLImageElement | null, packId: string) {
  if (!img || reduced()) return;
  if (current) drop(current);
  const r = img.getBoundingClientRect();
  if (!r.width) return;
  const el = img.cloneNode() as HTMLImageElement;
  el.removeAttribute("style");
  el.className = "fx-flight";
  el.alt = "";
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.append(el);
  el.animate([{ transform: "none" }, { transform: "translateY(-14px) scale(1.05)" }], { duration: 320, easing: EASE, fill: "forwards" });
  const f: Flight = { id: packId, el, from: r, timer: 0 };
  f.timer = window.setTimeout(() => { if (current === f) { current = null; drop(f); } }, 2600);
  current = f;
}

/** Land the flying copy on `target` if it is the same pack. Returns whether a flight was landed. */
export function land(packId: string, target: HTMLImageElement | null) {
  const f = current;
  if (!f) return false;
  current = null;
  if (!target || f.id !== packId) { drop(f); return false; }
  clearTimeout(f.timer);
  target.style.visibility = "hidden";
  // The target's image, decoded, so the stage is never shown empty once the copy lets go.
  const decoded = target.complete && target.naturalWidth ? Promise.resolve() : target.decode().catch(() => undefined);
  // Measure after the page (or the popup's entrance) has settled.
  const settling = target.closest(".pm__panel, .pm")?.getAnimations({ subtree: false }) ?? [];
  const settled = Promise.all([...settling, ...(target.closest(".pm")?.getAnimations() ?? [])].map((a) => a.finished.catch(() => undefined)));
  settled.then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
    const to = target.getBoundingClientRect();
    const a = f.from;
    const anim = f.el.animate([
      { left: `${a.left}px`, top: `${a.top - 14}px`, width: `${a.width * 1.05}px`, height: `${a.height * 1.05}px`, transform: "none", offset: 0 },
      { left: `${(a.left + to.left) / 2}px`, top: `${Math.min(a.top, to.top) - 60}px`, width: `${(a.width + to.width) / 2}px`, height: `${(a.height + to.height) / 2}px`, transform: "rotate(-4deg)", offset: 0.45 },
      { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, transform: "none", offset: 1 },
    ], { duration: 900, easing: EASE, fill: "forwards" });
    anim.onfinish = () => decoded.then(() => {
      target.style.visibility = "";
      f.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }).onfinish = () => f.el.remove();
    });
  })));
  return true;
}

/** Toss a copy of `img` in an arc into `target` (the pail), then call `done`. */
export function toss(img: HTMLImageElement | null, target: Element | null, done: () => void) {
  if (!img || !target || reduced()) { done(); return; }
  const a = img.getBoundingClientRect(), b = target.getBoundingClientRect();
  if (!a.width) { done(); return; }
  const el = img.cloneNode() as HTMLImageElement;
  el.removeAttribute("style");
  el.className = "fx-flight";
  el.alt = "";
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  document.body.append(el);
  const s = Math.min(b.width / a.width, 0.35);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height * 0.35 - (a.top + a.height / 2);
  el.animate([
    { transform: "translate(0, 0) scale(1) rotate(0deg)", opacity: 1 },
    { transform: `translate(${dx * 0.5}px, ${Math.min(dy * 0.5, -120)}px) scale(${(1 + s) / 2}) rotate(${dx > 0 ? 18 : -18}deg)`, opacity: 1, offset: 0.45 },
    { transform: `translate(${dx}px, ${dy}px) scale(${s * 0.6}) rotate(${dx > 0 ? 30 : -30}deg)`, opacity: 0.2 },
  ], { duration: 820, easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "forwards" }).onfinish = () => { el.remove(); done(); };
}
