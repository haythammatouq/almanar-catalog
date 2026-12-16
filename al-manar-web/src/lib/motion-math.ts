/** Small, pure helpers shared by the V10 motion layer. */

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Progress of p inside [start, end], as 0..1 (clamped). A zero-length range counts as done once reached. */
export function progressIn(p: number, start: number, end: number): number {
  if (end <= start) return p >= start ? 1 : 0;
  return clamp((p - start) / (end - start), 0, 1);
}

/** The integer frame in [first, last] for progress p (0..1, clamped). */
export function frameAt(p: number, first: number, last: number): number {
  return Math.round(first + clamp(p, 0, 1) * (last - first));
}

const toRgb = (hex: string) => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};

/** Linear mix of two #rrggbb colours, t clamped to 0..1; returns lower-case #rrggbb. */
export function mixHex(a: string, b: string, t: number): string {
  const k = clamp(t, 0, 1);
  const A = toRgb(a), B = toRgb(b);
  return "#" + A.map((x, i) => Math.round(x + (B[i] - x) * k).toString(16).padStart(2, "0")).join("");
}
