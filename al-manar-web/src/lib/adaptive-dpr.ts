/**
 * Keeps a live 3D scene smooth on weaker machines: when a run of frames is slow, the canvas is drawn at a lower
 * pixel ratio (never below `min`). Call tick() once per drawn frame with the frame's timestamp.
 */
export function adaptiveDpr(get: () => number, set: (ratio: number) => void, min = 0.85) {
  let last = 0, n = 0, slow = 0;
  return {
    tick(now: number) {
      const dt = now - last;
      last = now;
      if (dt <= 0 || dt > 250) return; // the first frame, or back from a pause
      n++;
      if (dt > 24) slow++;
      if (n < 40) return;
      if (slow > 20 && get() > min) set(Math.max(min, get() * 0.8));
      n = slow = 0;
    },
  };
}
