import * as THREE from "three";

/**
 * Textures for the 3D house, drawn in code when the house opens (nothing to download). A "relief" is a height
 * drawing turned into a normal map: rgb = normal, a = height, tiled in metres by the materials that use it.
 */
type G = CanvasRenderingContext2D;
export const rng = (seed: number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };

function canvas(w: number, h: number, draw: (g: G, w: number, h: number) => void) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d", { willReadFrequently: true })!, w, h);
  return c;
}
function tile(src: HTMLCanvasElement | THREE.DataTexture, srgb: boolean, aniso = 8) {
  const t = src instanceof THREE.DataTexture ? src : new THREE.CanvasTexture(src);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
/** Grey drawing (white = high) to a tiling normal map. */
function relief(c: HTMLCanvasElement, strength: number) {
  const { width: w, height: h } = c;
  const src = c.getContext("2d")!.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  const k = strength / 255;
  for (let y = 0; y < h; y++) {
    const row = y * w, up = ((y + h - 1) % h) * w, down = ((y + 1) % h) * w;
    for (let x = 0; x < w; x++) {
      const dx = (src[(row + (x ? x - 1 : w - 1)) * 4] - src[(row + (x + 1 < w ? x + 1 : 0)) * 4]) * k;
      const dy = (src[(down + x) * 4] - src[(up + x) * 4]) * k;
      const l = 127.5 / Math.sqrt(dx * dx + dy * dy + 1), i = (row + x) * 4;
      out[i] = dx * l + 127.5; out[i + 1] = dy * l + 127.5; out[i + 2] = l + 127.5; out[i + 3] = src[i];
    }
  }
  return tile(new THREE.DataTexture(out, w, h, THREE.RGBAFormat), false);
}
/** One soft round blob, white or black, drawn once and stamped (a new gradient per blob was slow). */
const blob = (white: boolean) => canvas(128, 128, (g) => {
  const c = white ? "255,255,255" : "0,0,0", gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${c},1)`); gr.addColorStop(1, `rgba(${c},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
let blobs: [HTMLCanvasElement, HTMLCanvasElement] | null = null;
/** Soft tiling blobs, the base of plaster and roller nap. */
function speckle(g: G, w: number, h: number, n: number, r0: number, r1: number, a: number, seed: number) {
  const r = rng(seed), [black, white] = (blobs ??= [blob(false), blob(true)]);
  g.globalAlpha = a;
  for (let k = 0; k < n; k++) {
    const x = r() * w, y = r() * h, rad = r0 + r() * (r1 - r0), up = r() < 0.5;
    const sx = x < rad ? w : x > w - rad ? -w : 0, sy = y < rad ? h : y > h - rad ? -h : 0, d = rad * 2, img = up ? white : black;
    g.drawImage(img, x - rad, y - rad, d, d);
    if (sx) g.drawImage(img, x + sx - rad, y - rad, d, d);
    if (sy) g.drawImage(img, x - rad, y + sy - rad, d, d);
    if (sx && sy) g.drawImage(img, x + sx - rad, y + sy - rad, d, d);
  }
  g.globalAlpha = 1;
}

/** Old plaster: broad unevenness with a fine grain. */
export const plaster = () => relief(canvas(512, 512, (g, w, h) => {
  g.fillStyle = "#808080"; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 260, 20, 70, 0.12, 3); speckle(g, w, h, 2600, 2, 6, 0.16, 5);
}), 1.5);
/** The fine orange peel a roller leaves. */
export const nap = () => relief(canvas(256, 256, (g, w, h) => {
  g.fillStyle = "#808080"; g.fillRect(0, 0, w, h); speckle(g, w, h, 2400, 2, 5.5, 0.4, 9);
}), 1.3);

/** r: hairline cracks, g: stains, b: cloudy wear. */
export const wear = () => tile(canvas(1024, 1024, (g, s) => {
  const r = rng(7);
  const layer = (ch: 0 | 1 | 2, draw: (q: G) => void) => {
    const c = canvas(s, s, (q) => { q.fillStyle = "#000"; q.fillRect(0, 0, s, s); draw(q); q.globalCompositeOperation = "multiply"; q.fillStyle = ["#f00", "#0f0", "#00f"][ch]; q.fillRect(0, 0, s, s); });
    g.globalCompositeOperation = ch ? "lighter" : "source-over"; g.drawImage(c, 0, 0);
  };
  layer(0, (q) => {
    q.strokeStyle = "#fff"; q.lineCap = "round"; q.lineJoin = "round";
    const walk = (x: number, y: number, a: number, n: number, w: number) => {
      const bias = a;
      for (let i = 0; i < n; i++) {
        a += (r() - 0.5) * 1.1 + (bias - a) * 0.12;
        const L = 5 + r() * 9, nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L, wi = w * (1 - i / n) * (0.6 + r() * 0.7) + 0.35;
        for (const ox of [0, s, -s]) for (const oy of [0, s, -s]) {
          if (Math.abs(x + ox - s / 2) > s * 0.6 || Math.abs(y + oy - s / 2) > s * 0.6) continue;
          q.lineWidth = wi; q.globalAlpha = 0.55 + r() * 0.45; q.beginPath(); q.moveTo(x + ox, y + oy); q.lineTo(nx + ox, ny + oy); q.stroke();
        }
        x = nx; y = ny;
        if (r() < 0.06 && w > 0.9) walk(x, y, a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.7), n * 0.45, w * 0.55);
      }
    };
    for (const [x, y, a, n, w] of [[0.1, 0.9, -0.9, 110, 3.2], [0.92, 0.1, 2.3, 90, 2.6], [0.55, 0.62, 0.4, 60, 1.8], [0.3, 0.2, 1.2, 46, 1.4], [0.75, 0.85, -1.6, 40, 1.5]]) walk(x * s, y * s, a, n, w);
  });
  layer(1, (q) => speckle(q, s, s, 60, 60, 190, 0.22, 21));
  layer(2, (q) => { q.fillStyle = "#777"; q.fillRect(0, 0, s, s); speckle(q, s, s, 240, 30, 150, 0.1, 33); });
}), false);

/** Oak laid in a herringbone; tiles every 8 plank widths. rgb colour + relief. */
export const herringbone = () => {
  const s = 1024, W = 64, L = 256;                      // 64 px = one plank width
  const r = rng(5);
  const tones = ["#a9814f", "#b58b58", "#9d7647", "#ad8552", "#bb9463", "#a37b4b"];
  const hgt = canvas(s, s, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, s, s); });
  const hg = hgt.getContext("2d")!;
  const col = canvas(s, s, (g) => {
    const plank = (x: number, y: number, vert: boolean) => {
      const w = vert ? W : L, h = vert ? L : W, tone = tones[(r() * tones.length) | 0], seeds = Array.from({ length: 16 }, () => [r(), r(), r(), r()]);
      for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
        const X = x + ox, Y = y + oy;
        if (X > s || Y > s || X + w < 0 || Y + h < 0) continue;
        g.save(); g.beginPath(); g.rect(X, Y, w, h); g.clip();
        g.fillStyle = tone; g.fillRect(X, Y, w, h);
        for (const [a, b, c, d] of seeds) {
          g.strokeStyle = `rgba(${70 + c * 40},${42 + c * 20},20,${0.06 + d * 0.15})`; g.lineWidth = 0.8 + d * 2.4; g.beginPath();
          if (vert) { const gx = X + a * w; g.moveTo(gx, Y); g.bezierCurveTo(gx + (b - 0.5) * 16, Y + h * 0.33, gx + (c - 0.5) * 16, Y + h * 0.66, gx + (d - 0.5) * 8, Y + h); }
          else { const gy = Y + a * h; g.moveTo(X, gy); g.bezierCurveTo(X + w * 0.33, gy + (b - 0.5) * 16, X + w * 0.66, gy + (c - 0.5) * 16, X + w, gy + (d - 0.5) * 8); }
          g.stroke();
        }
        g.strokeStyle = "rgba(40,24,10,0.6)"; g.lineWidth = 1.6; g.strokeRect(X, Y, w, h); g.restore();
        hg.strokeStyle = "rgba(0,0,0,0.8)"; hg.lineWidth = 2; hg.strokeRect(X, Y, w, h);
      }
    };
    // the classic 4:1 herringbone repeats every 8 widths in both directions
    for (let k = 0; k < s / W; k++) for (let j = 0; j < 2; j++) { plank((k * W + j * 8 * W) % s, (k * W) % s, false); plank((k * W + j * 8 * W + L) % s, ((k - 3) * W + s) % s, true); }
  });
  return { map: tile(col, true, 16), relief: relief(hgt, 1.2) };
};

/** Straight wood grain (grey: the material's colour tints it); grain runs along v. */
export const grain = () => tile(canvas(512, 512, (g, s) => {
  const r = rng(15);
  g.fillStyle = "#e6e6e6"; g.fillRect(0, 0, s, s);
  for (let k = 0; k < 260; k++) {
    const x = r() * s, a = 0.05 + r() * 0.2, d = (r() - 0.5) * 26, e = (r() - 0.5) * 26;
    g.strokeStyle = `rgba(${60 + r() * 60},${40 + r() * 40},${30 + r() * 30},${a})`; g.lineWidth = 0.6 + r() * 2.6;
    for (const o of [-s, 0, s]) { g.beginPath(); g.moveTo(x + o, 0); g.bezierCurveTo(x + o + d, s * 0.33, x + o + e, s * 0.66, x + o, s); g.stroke(); }
  }
}), true);

/** Woven cloth. */
export const weave = () => relief(canvas(128, 128, (g, s) => {
  const r = rng(2), n = 16, c = s / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const over = (i + j) % 2, gr = over ? g.createLinearGradient(i * c, 0, (i + 1) * c, 0) : g.createLinearGradient(0, j * c, 0, (j + 1) * c), v = 150 + r() * 90;
    gr.addColorStop(0, "#222"); gr.addColorStop(0.5, `rgb(${v},${v},${v})`); gr.addColorStop(1, "#222");
    g.fillStyle = gr; g.fillRect(i * c, j * c, c, c);
  }
}), 1.6);

/** Local limestone in courses: colour and relief, tiling every 2.4 m. */
export const ashlar = () => {
  const s = 1024, rows = 8, h = s / rows, r = rng(11);
  const blocks: [number, number, number, number, number][] = [];
  for (let j = 0; j < rows; j++) {
    const cuts = [0]; let x = 0;
    while (x < s - h * 1.2) { x += h * (1.1 + r() * 1.3); cuts.push(Math.min(x, s)); }
    if (s - cuts[cuts.length - 1] < h * 0.8) cuts[cuts.length - 1] = s; else if (cuts[cuts.length - 1] < s) cuts.push(s);
    const off = (j * 0.37 * s) % s;
    for (let i = 0; i < cuts.length - 1; i++) blocks.push([(cuts[i] + off) % s, j * h, cuts[i + 1] - cuts[i], h, r()]);
  }
  const each = (g: G, f: (x: number, y: number, w: number, hh: number, t: number) => void) => { void g; for (const [x, y, w, hh, t] of blocks) { f(x, y, w, hh, t); if (x + w > s) f(x - s, y, w, hh, t); } };
  const map = canvas(s, s, (g) => {
    g.fillStyle = "#a99b82"; g.fillRect(0, 0, s, s);
    each(g, (x, y, w, hh, t) => { const v = 208 + t * 30; g.fillStyle = `rgb(${v},${v - 9 - t * 6},${v - 30 - t * 10})`; g.fillRect(x + 4, y + 4, w - 8, hh - 8); });
    const q = rng(44);
    for (let k = 0; k < 5200; k++) { g.fillStyle = `rgba(${q() < 0.5 ? "110,84,48" : "255,248,230"},${q() * 0.1})`; g.fillRect(q() * s, q() * s, 2 + q() * 12, 1 + q() * 5); }
  });
  const hgt = canvas(s, s, (g) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, s, s);
    each(g, (x, y, w, hh, t) => { for (let k = 0; k < 7; k++) { const v = 70 + k * 18 + t * 30; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 3 + k * 1.6, y + 3 + k * 1.6, w - 6 - k * 3.2, hh - 6 - k * 3.2); } });
    g.globalCompositeOperation = "overlay"; speckle(g, s, s, 3200, 4, 22, 0.35, 12);
  });
  return { map: tile(map, true, 16), relief: relief(hgt, 3.2) };
};

export const marble = () => tile(canvas(512, 512, (g, s) => {
  const r = rng(31);
  g.fillStyle = "#e9e5dc"; g.fillRect(0, 0, s, s); speckle(g, s, s, 90, 40, 120, 0.05, 3);
  for (let k = 0; k < 16; k++) {
    let x = r() * s, y = r() * s, a = 0.6 + r() * 0.5;
    for (let i = 0; i < 70; i++) {
      a += (r() - 0.5) * 0.5; const nx = x + Math.cos(a) * 11, ny = y + Math.sin(a) * 11;
      g.strokeStyle = `rgba(130,112,90,${0.06 + r() * 0.2})`; g.lineWidth = 0.5 + r() * 1.8; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = (nx + s) % s; y = (ny + s) % s;
      if (x !== nx || y !== ny) a += 0.01;
    }
  }
}), true);

/** A hand-knotted look: border bands and a lozenge field in the room's colours. */
export const rug = (kind: "living" | "runner" | "bed") => tile(canvas(kind === "runner" ? 320 : 1024, kind === "runner" ? 1024 : 704, (g, w, h) => {
  const P = kind === "runner" ? ["#7d3a28", "#e2cfa9", "#2f3d3d", "#b98f52", "#9a4c35"] : kind === "bed" ? ["#c4b39b", "#efe7d8", "#54697a", "#a78a66", "#b3a088"] : ["#d8ccb7", "#f1eadc", "#a65a3c", "#6c7050", "#c6b596"];
  g.fillStyle = P[0]; g.fillRect(0, 0, w, h);
  const band = (i: number, t: number, c: string) => { g.strokeStyle = c; g.lineWidth = t; g.strokeRect(i, i, w - 2 * i, h - 2 * i); };
  band(12, 10, P[2]); band(30, 6, P[1]); band(58, 34, P[4]); band(84, 5, P[1]);
  const u = 17;
  const dia = (x: number, y: number, a: number, b: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.lineTo(x - a, y); g.fill(); };
  for (let x = 46; x < w - 40; x += u * 2) { dia(x, 58, 9, 11, P[1]); dia(x, h - 58, 9, 11, P[1]); }
  for (let y = 46 + u; y < h - 40; y += u * 2) { dia(58, y, 11, 9, P[1]); dia(w - 58, y, 11, 9, P[1]); }
  g.save(); g.beginPath(); g.rect(92, 92, w - 184, h - 184); g.clip();
  const S = kind === "runner" ? 136 : 168, ny = Math.round((h - 184) / S), sy = (h - 184) / ny, nx = Math.max(1, Math.round((w - 184) / S)), sx = (w - 184) / nx;
  for (let j = 0; j <= ny * 2; j++) for (let i = 0; i <= nx; i++) {
    const x = 92 + (i + (j % 2 ? 0.5 : 0)) * sx, y = 92 + (j * sy) / 2, c = P[2 + ((i + j) % 2)];
    dia(x, y, sx * 0.47, sy * 0.47, P[4]); dia(x, y, sx * 0.4, sy * 0.4, P[1]); dia(x, y, sx * 0.32, sy * 0.32, c); dia(x, y, sx * 0.2, sy * 0.2, P[1]); dia(x, y, sx * 0.1, sy * 0.1, P[3]);
  }
  g.restore();
  const d = g.getImageData(0, 0, w, h), r = rng(6);       // wool: every knot a little different
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const n = (r() - 0.5) * 26; for (const o of [0, 1]) for (const q of [0, 1]) { const i = ((y + q) * w + x + o) * 4; for (let k = 0; k < 3; k++) d.data[i + k] += n; } }
  g.putImageData(d, 0, 0);
}), true);

/** Abstract shapes for the two frames. */
export const art = (seed: 1 | 2) => tile(canvas(384, 512, (g, w, h) => {
  g.fillStyle = "#efe8db"; g.fillRect(0, 0, w, h);
  const blob = (x: number, y: number, a: number, b: number, rot: number, c: string) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * w, y * h, a * w, b * h, rot, 0, Math.PI * 2); g.fill(); };
  if (seed === 1) { blob(0.5, 0.36, 0.26, 0.2, 0, "#b5613f"); blob(0.34, 0.68, 0.22, 0.2, 0.3, "#6c7050"); blob(0.68, 0.72, 0.18, 0.13, -0.3, "#c9a36a"); }
  else { blob(0.5, 0.72, 0.36, 0.2, 0, "#54697a"); blob(0.56, 0.34, 0.2, 0.15, 0, "#d2a45e"); blob(0.3, 0.5, 0.1, 0.19, 0.2, "#a65a3c"); }
  g.strokeStyle = "rgba(40,30,22,0.75)"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(w * 0.14, h * 0.86); g.bezierCurveTo(w * 0.4, h * 0.5, w * 0.6, h * 1.0, w * 0.88, h * 0.2); g.stroke();
  speckle(g, w, h, 900, 2, 6, 0.05, seed + 3);
}), true);

/** Rust: orange-brown blotches with dark pits. */
export const rust = () => tile(canvas(256, 256, (g, s) => {
  const r = rng(3);
  g.fillStyle = "#6b3a1f"; g.fillRect(0, 0, s, s);
  for (let k = 0; k < 1100; k++) {
    g.fillStyle = r() < 0.5 ? `rgba(${150 + r() * 60},${70 + r() * 40},${20 + r() * 20},0.5)` : `rgba(${40 + r() * 30},${22 + r() * 14},12,0.5)`;
    g.beginPath(); g.arc(r() * s, r() * s, 1.5 + r() * 10, 0, Math.PI * 2); g.fill();
  }
}), true);
/** Mown grass from above. */
export const turf = () => tile(canvas(512, 512, (g, s) => {
  const r = rng(8);
  g.fillStyle = "#59683a"; g.fillRect(0, 0, s, s);
  for (let k = 0; k < 9000; k++) { const x = r() * s, y = r() * s, a = r() * Math.PI * 2, t = r(); g.strokeStyle = `rgba(${70 + t * 70},${88 + t * 70},${40 + t * 36},0.5)`; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke(); }
}), true);
