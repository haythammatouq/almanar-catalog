/**
 * Result transitions for the catalog grid.
 *  - drip: cards that leave the results melt down like wet paint and drip away; cards that arrive fill
 *    up from the bottom like a tin being poured.
 *  - lid: switching category drops a paint-tin lid over the results, twists it and lifts it off.
 * A snapshot of the cards is taken before the filter changes; after React commits, the difference is
 * animated with copies on a fixed layer, so the real grid is never held back. No-ops with reduced motion.
 */
export type Snapshot = Map<string, { el: HTMLElement; rect: DOMRect }>;

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function snapshot(root: HTMLElement | null): Snapshot {
  const m: Snapshot = new Map();
  if (!root || reduced()) return m;
  for (const el of root.querySelectorAll<HTMLElement>(".pk-card")) {
    const id = el.getAttribute("aria-labelledby");
    if (id) m.set(id, { el, rect: el.getBoundingClientRect() });
  }
  return m;
}

function layer() {
  let l = document.querySelector<HTMLElement>(".fx-layer");
  if (!l) {
    l = document.createElement("div");
    l.className = "fx-layer";
    l.setAttribute("aria-hidden", "true");
    document.body.append(l);
  }
  return l;
}

/** Animate the change between `before` and what is now in `root`. */
export function drip(before: Snapshot, root: HTMLElement | null, { melt = true } = {}) {
  if (!root || !before.size || reduced()) return;
  const now = new Set([...root.querySelectorAll<HTMLElement>(".pk-card")].map((el) => el.getAttribute("aria-labelledby")));
  let k = 0;
  if (melt) {
    for (const [id, { el, rect }] of before) {
      if (now.has(id)) continue;
      if (rect.bottom < 0 || rect.top > innerHeight) continue;
      const c = el.cloneNode(true) as HTMLElement;
      c.classList.add("fx-melt");
      Object.assign(c.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
      layer().append(c);
      const delay = (k++ % 8) * 35;
      c.animate([
        { transform: "none", filter: "none", opacity: 1, clipPath: "inset(0 0 0 0 round 2px)" },
        { transform: "translateY(3%) scaleY(1.03)", filter: "saturate(1.2)", opacity: 1, offset: 0.25 },
        { transform: "translateY(42%) scaleY(0.35) scaleX(0.92)", filter: "blur(5px) saturate(0.4)", opacity: 0, clipPath: "inset(0 6% 0 6% round 40% 40% 2px 2px)" },
      ], { duration: 620, delay, easing: "cubic-bezier(0.55, 0, 0.75, 0.3)", fill: "forwards" }).onfinish = () => c.remove();
      // drops of paint running off the bottom edge
      for (let i = 0; i < 3; i++) {
        const d = document.createElement("span");
        d.className = "fx-drop";
        const x = rect.left + rect.width * (0.22 + i * 0.28 + Math.random() * 0.08);
        Object.assign(d.style, { left: `${x}px`, top: `${rect.bottom - 10}px` });
        layer().append(d);
        d.animate([
          { transform: "translateY(0) scale(0.4, 0.6)", opacity: 0 },
          { transform: "translateY(10px) scale(0.9, 1.4)", opacity: 0.9, offset: 0.3 },
          { transform: `translateY(${70 + Math.random() * 60}px) scale(0.7, 1.9)`, opacity: 0 },
        ], { duration: 700 + i * 90, delay: delay + 160 + i * 60, easing: "cubic-bezier(0.5, 0, 0.9, 0.4)", fill: "forwards" }).onfinish = () => d.remove();
      }
    }
  }
  // arrivals fill up like a tin being poured
  let j = 0;
  for (const el of root.querySelectorAll<HTMLElement>(".pk-card")) {
    const id = el.getAttribute("aria-labelledby");
    if (!id || before.has(id)) continue;
    el.classList.remove("is-filling");
    void el.offsetWidth;
    const d = (j++ % 10) * 55 + (melt ? 220 : 380);
    el.style.setProperty("--fill-d", `${d}ms`);
    el.classList.add("is-filling");
    setTimeout(() => el.classList.remove("is-filling"), d + 900);
  }
}
