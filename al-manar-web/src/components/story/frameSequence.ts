/**
 * Progressive image-sequence loader with a bounded concurrency queue.
 * Order: first frame, then a coarse-to-fine sweep (every 16th, 8th, 4th, 2nd,
 * then all), with frames near the current scroll position pulled forward.
 * The canvas always draws the nearest loaded frame, so fast scrolling never
 * shows a blank stage.
 */
export type Tier = "desktop" | "mobile";

export const frameUrl = (tier: Tier, n: number) =>
  `/media/v7/film/${tier}/f_${String(n).padStart(4, "0")}.webp`;

export function pickTier(): Tier {
  const w = Math.max(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio || 1, 2);
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conn?.saveData || /2g|3g/.test(conn?.effectiveType ?? "")) return "mobile";
  return w >= 1400 && window.innerWidth >= 900 ? "desktop" : "mobile";
}

export class FrameSequence {
  private images = new Map<number, HTMLImageElement>();
  private queue: number[] = [];
  private inflight = 0;
  private disposed = false;
  private readonly maxInflight = 6;
  onLoad: (n: number) => void = () => {};

  /** Frames are indexed 1..count; index n loads film frame first + n - 1 (V10 plays a sub-range). */
  constructor(private count: number, private tier: Tier, private first = 1) {
    const seen = new Set<number>();
    const push = (n: number) => { if (n >= 1 && n <= count && !seen.has(n)) { seen.add(n); this.queue.push(n); } };
    push(1);
    for (const step of [16, 8, 4, 2, 1]) for (let n = 1; n <= count; n += step) push(n);
  }

  start() { this.pump(); }

  prioritize(n: number) {
    const near = [];
    for (let d = 0; d <= 6; d++) near.push(n + d, n - d);
    const want = near.filter((x) => x >= 1 && x <= this.count && !this.images.has(x));
    if (!want.length) return;
    this.queue = [...want, ...this.queue.filter((x) => !want.includes(x))];
    this.pump();
  }

  nearest(n: number): HTMLImageElement | null {
    for (let d = 0; d < this.count; d++) {
      const a = this.images.get(n - d);
      if (a?.complete && a.naturalWidth) return a;
      const b = this.images.get(n + d);
      if (b?.complete && b.naturalWidth) return b;
    }
    return null;
  }

  private pump() {
    while (!this.disposed && this.inflight < this.maxInflight && this.queue.length) {
      const n = this.queue.shift()!;
      if (this.images.has(n)) continue;
      const img = new Image();
      img.decoding = "async";
      img.dataset.frame = String(n);
      this.inflight++;
      const done = (ok: boolean) => {
        this.inflight--;
        if (!ok) this.images.delete(n);
        else if (!this.disposed) this.onLoad(n);
        this.pump();
      };
      img.onload = () => {
        // decode off the main thread before first draw where supported
        (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).finally(() => done(true));
      };
      img.onerror = () => done(false);
      img.src = frameUrl(this.tier, this.first + n - 1);
      this.images.set(n, img);
    }
  }

  dispose() {
    this.disposed = true;
    this.queue = [];
    this.images.forEach((img) => { img.onload = img.onerror = null; img.src = ""; });
    this.images.clear();
  }
}
