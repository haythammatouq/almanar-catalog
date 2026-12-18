import * as THREE from "three";

/**
 * Real paint on the walls. Every paintable surface is a flat rectangle with its own place in one atlas, and
 * three textures hold what is on it: A = colour (gamma, premultiplied) + how much covers the wall, B = sheen
 * and "shows the grain" (premultiplied) + how much of the cracks is filled, W = how wet it still is.
 * Strokes and floods are small shader draws into those textures, in metres on the wall. Every one is kept in
 * a list, so undo simply paints the list again.
 */
export type SurfaceKind = "wall" | "stone" | "door" | "ceiling" | "floor";
export type Surface = {
  id: string; room: "living" | "hall" | "bed"; kind: SurfaceKind; crack: number;
  o: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3; n: THREE.Vector3; w: number; h: number;
  /** Triangles in (u, v) metres, for hit tests that respect doors and windows. */ tris: Float32Array;
  /** Place in the atlas: offset and scale from metres to 0..1. */ at: THREE.Vector4;
  /** Coverage on a 12 cm grid: -1 = opening, 0 = bare, 1 = painted. */ grid: Int8Array; gx: number; gy: number; total: number; done: number;
};
export type Coat = {
  color: string; rough: number;
  /** 1 = the surface's own grain shows through (oils, clear coats on stone). */ grain: number;
  /** Fills the cracks (putty); paint leaves them as they are. */ fill: boolean;
  /** What it was (product|colour), for the visitor's list. */ tag: string;
};
export type ToolShape = { half: number; reach: number; load: number };
type Op =
  | { k: "stroke"; s: Surface; a: [number, number]; b: [number, number]; ang: number; coat: Coat; tool: ToolShape; dist: number }
  | { k: "flood"; s: Surface; at: [number, number]; coat: Coat }
  | { k: "clear"; s: Surface };
const CELL = 0.12;

const VERT = /* glsl */ `
uniform vec4 uAt; uniform vec4 uBox; varying vec2 vM;
void main() { vM = mix(uBox.xy, uBox.zw, uv); vec2 p = uAt.xy + vM * uAt.zw; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const NOISE = /* glsl */ `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
const FRAG = /* glsl */ `
precision highp float;
varying vec2 vM; uniform int uMode; uniform int uOut; uniform vec3 uCol; uniform float uRough; uniform float uGrain;
uniform vec2 uA; uniform vec2 uB; uniform vec2 uAxis; uniform vec3 uTool; uniform float uDist; uniform float uR;
${NOISE}
void main() {
  float a = 1.0;
  if (uMode == 0) {
    vec2 d = uB - uA; float L = length(d); vec2 along = vec2(-uAxis.y, uAxis.x);
    float side = dot(vM - uA, uAxis), fwd = dot(vM - uA, along);
    float end = dot(d, along), lo = min(0.0, end), hi = max(0.0, end);
    // the roller may also slide a little sideways: follow the line between both positions
    float k = clamp(abs(end) > 1e-4 ? fwd / end : 0.0, 0.0, 1.0); side -= dot(d, uAxis) * k;
    float rag = (vn(vM * 90.0) - 0.5) * 0.012 + (vn(vM * 23.0) - 0.5) * 0.008;
    float w = 1.0 - smoothstep(uTool.x - 0.007, uTool.x + 0.004, abs(side) + rag);
    float e = smoothstep(lo - uTool.y - 0.004, lo - uTool.y + 0.012, fwd + rag) * (1.0 - smoothstep(hi + uTool.y - 0.012, hi + uTool.y + 0.004, fwd + rag));
    float streak = 0.74 + 0.36 * vn(vec2(side * 150.0, (uDist + fwd) * 3.0)) ;
    a = w * e * clamp(streak * uTool.z, 0.0, 1.0);
  } else if (uMode == 1) {
    float r = distance(vM, uA) + (vn(vM * 3.1) - 0.5) * 0.5 + (vn(vM * 11.0) - 0.5) * 0.12;
    a = 1.0 - smoothstep(uR - 0.05, uR + 0.01, r);
  }
  if (a < 0.003) discard;
  if (uOut == 0) gl_FragColor = vec4(uCol * a, a);
  else if (uOut == 1) gl_FragColor = vec4(uRough * a, uGrain * a, 0.0, a);
  else if (uOut == 2) gl_FragColor = vec4(a, 0.0, 0.0, 1.0);
  else gl_FragColor = vec4(0.0);
}`;

export class Paint {
  readonly A: THREE.WebGLRenderTarget; readonly B: THREE.WebGLRenderTarget; readonly W: THREE.WebGLRenderTarget;
  readonly ops: Op[] = [];
  private marks: number[] = [];
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private mats: THREE.ShaderMaterial[] = [];
  private dry: THREE.ShaderMaterial;
  private wetUntil = 0;

  constructor(private r: THREE.WebGLRenderer, readonly surfaces: Surface[], size: number) {
    const rt = (s: number, type: THREE.TextureDataType) => new THREE.WebGLRenderTarget(s, s, { type, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.A = rt(size, THREE.UnsignedByteType); this.B = rt(size, THREE.UnsignedByteType); this.W = rt(Math.min(1024, size / 2), THREE.HalfFloatType);
    Paint.layout(surfaces, size);
    const base = {
      uAt: { value: new THREE.Vector4() }, uBox: { value: new THREE.Vector4() }, uMode: { value: 0 }, uCol: { value: new THREE.Vector3() }, uRough: { value: 1 }, uGrain: { value: 0 },
      uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uAxis: { value: new THREE.Vector2(1, 0) }, uTool: { value: new THREE.Vector3() }, uDist: { value: 0 }, uR: { value: 0 },
    };
    const mk = (out: number, o: Partial<THREE.ShaderMaterialParameters>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...base, uOut: { value: out } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, ...o });
    const over = { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation } as const;
    this.mats = [
      mk(0, over),
      mk(1, over),                                                                                      // sheen, and the cracks filled
      mk(2, { blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.MaxEquation }), // wet
      mk(3, { blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendEquation: THREE.AddEquation }), // back to bare
      mk(1, { ...over, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }),               // sheen; the cracks stay as they were
    ];
    this.dry = new THREE.ShaderMaterial({
      vertexShader: "void main() { gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }", fragmentShader: "uniform float k; void main() { gl_FragColor = vec4(k, 0.0, 0.0, 0.0); }",
      uniforms: { k: { value: 0 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.ReverseSubtractEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mats[0]);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.wipe();
  }

  /** Rectangles on shelves, tallest first, at one scale. */
  private static layout(list: Surface[], size: number) {
    const pad = 6;
    let lo = 10, hi = 900, best = 0, pos = new Map<Surface, [number, number]>();
    const sorted = [...list].sort((a, b) => b.h - a.h || b.w - a.w);
    for (let i = 0; i < 22; i++) {
      const s = (lo + hi) / 2, p = new Map<Surface, [number, number]>();
      let x = pad, y = pad, row = 0, ok = true;
      for (const q of sorted) {
        const w = q.w * s, h = q.h * s;
        if (x + w + pad > size) { x = pad; y += row + 2 * pad; row = 0; }
        if (y + h + pad > size || x + w + pad > size) { ok = false; break; }
        p.set(q, [x, y]); x += w + 2 * pad; row = Math.max(row, h);
      }
      if (ok) { best = s; pos = p; lo = s; } else hi = s;
    }
    for (const q of list) { const [x, y] = pos.get(q)!; q.at.set(x / size, y / size, best / size, best / size); }
  }

  private draw(m: number, s: Surface, box: [number, number, number, number], target: THREE.WebGLRenderTarget) {
    const mat = this.mats[m];
    mat.uniforms.uAt.value.copy(s.at); mat.uniforms.uBox.value.set(...box);
    this.quad.material = mat;
    this.r.setRenderTarget(target); this.r.render(this.scene, this.cam);
  }
  private begin() { const a = this.r.autoClear; this.r.autoClear = false; const t = this.r.getRenderTarget(); return () => { this.r.autoClear = a; this.r.setRenderTarget(t); }; }
  private static gamma = new THREE.Color();

  private run(op: Op, radius?: number, wet = true) {
    const s = op.s, pad = 4 / (s.at.z * this.A.width);      // a few texels past the edge, so corners never show a bare line
    const whole: [number, number, number, number] = [-pad, -pad, s.w + pad, s.h + pad];
    const u = this.mats[0].uniforms;
    if (op.k === "clear") { u.uMode.value = 2; this.draw(3, s, whole, this.A); this.draw(3, s, whole, this.B); this.draw(3, s, whole, this.W); return; }
    const c = Paint.gamma.set(op.coat.color).convertLinearToSRGB();
    u.uCol.value.set(c.r, c.g, c.b); u.uRough.value = op.coat.rough; u.uGrain.value = op.coat.grain;
    let box = whole;
    if (op.k === "stroke") {
      const m = Math.hypot(op.tool.half, op.tool.reach) + 0.03;
      box = [Math.max(-pad, Math.min(op.a[0], op.b[0]) - m), Math.max(-pad, Math.min(op.a[1], op.b[1]) - m), Math.min(s.w + pad, Math.max(op.a[0], op.b[0]) + m), Math.min(s.h + pad, Math.max(op.a[1], op.b[1]) + m)];
      u.uMode.value = 0; u.uA.value.set(...op.a); u.uB.value.set(...op.b); u.uAxis.value.set(Math.cos(op.ang), Math.sin(op.ang)); u.uTool.value.set(op.tool.half, op.tool.reach, op.tool.load); u.uDist.value = op.dist;
    } else { u.uMode.value = radius === undefined ? 2 : 1; u.uA.value.set(...op.at); u.uR.value = radius ?? 0; }
    this.draw(0, s, box, this.A);
    this.draw(op.coat.fill ? 1 : 4, s, box, this.B);
    if (wet) { this.draw(2, s, box, this.W); this.wetUntil = performance.now() + 9000; }
  }

  stroke(s: Surface, a: [number, number], b: [number, number], ang: number, coat: Coat, tool: ToolShape, dist: number) {
    const op: Op = { k: "stroke", s, a, b, ang, coat, tool, dist };
    this.ops.push(op);
    const end = this.begin(); this.run(op); end();
    // coverage: the cells the tool passed over
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL / 2))), ax = Math.cos(ang), ay = Math.sin(ang);
    for (let i = 0; i <= n; i++) for (let j = -2; j <= 2; j++) this.cell(s, a[0] + ((b[0] - a[0]) * i) / n + ax * tool.half * 0.45 * j, a[1] + ((b[1] - a[1]) * i) / n + ay * tool.half * 0.45 * j);
  }
  private cell(s: Surface, x: number, y: number) {
    const i = Math.floor((x / s.w) * s.gx), j = Math.floor((y / s.h) * s.gy);
    if (i < 0 || j < 0 || i >= s.gx || j >= s.gy || s.grid[j * s.gx + i] !== 0) return;
    s.grid[j * s.gx + i] = 1; s.done++;
  }
  /** A flood in progress: redraw it at each radius, then settle(). */
  flood(s: Surface, at: [number, number], coat: Coat, radius: number) { const end = this.begin(); this.run({ k: "flood", s, at, coat }, radius); end(); }
  settle(s: Surface, at: [number, number], coat: Coat) {
    const op: Op = { k: "flood", s, at, coat };
    this.ops.push(op);
    const end = this.begin(); this.run(op); end();
    this.full(s);
  }
  private full(s: Surface) { for (let i = 0; i < s.grid.length; i++) if (s.grid[i] === 0) s.grid[i] = 1; s.done = s.total; }
  clear(s: Surface) { const op: Op = { k: "clear", s }; this.ops.push(op); const end = this.begin(); this.run(op); end(); this.bare(s); }
  private bare(s: Surface) { for (let i = 0; i < s.grid.length; i++) if (s.grid[i] === 1) s.grid[i] = 0; s.done = 0; }

  /** Start of one action (a drag, a flood): what undo takes back. */
  mark() { this.marks.push(this.ops.length); if (this.marks.length > 200) this.marks.shift(); }
  canUndo() { return this.ops.length > 0; }
  undo() {
    let at = this.marks.pop() ?? 0;
    while (at === this.ops.length && this.marks.length) at = this.marks.pop()!;
    this.ops.length = Math.min(at, this.ops.length);
    this.replay();
  }
  reset() { this.ops.length = 0; this.marks.length = 0; this.replay(); }
  private replay() {
    this.wipe();
    for (const s of this.surfaces) this.bare(s);
    const keep = [...this.ops];
    const end = this.begin();
    for (const op of keep) {
      this.run(op, undefined, false);
      if (op.k === "flood") this.full(op.s); else if (op.k === "clear") this.bare(op.s);
      else { const n = 4; for (let i = 0; i <= n; i++) for (let j = -2; j <= 2; j++) this.cell(op.s, op.a[0] + ((op.b[0] - op.a[0]) * i) / n + Math.cos(op.ang) * op.tool.half * 0.45 * j, op.a[1] + ((op.b[1] - op.a[1]) * i) / n + Math.sin(op.ang) * op.tool.half * 0.45 * j); }
    }
    end();
  }
  private wipe() {
    const c = new THREE.Color(); this.r.getClearColor(c); const al = this.r.getClearAlpha(), t = this.r.getRenderTarget();
    this.r.setClearColor(0x000000, 0);
    for (const x of [this.A, this.B, this.W]) { this.r.setRenderTarget(x); this.r.clear(true, false, false); }
    this.r.setRenderTarget(t); this.r.setClearColor(c, al);
  }
  /** Drying: wetness fades over about seven seconds. */
  tick(dt: number) {
    if (performance.now() > this.wetUntil) return;
    const end = this.begin();
    this.dry.uniforms.k.value = dt / 7; this.quad.material = this.dry;
    this.r.setRenderTarget(this.W); this.r.render(this.scene, this.cam); end();
  }
  /** What covers a surface now: its last full coat or most recent stroke, for the list and the bounced colour. */
  last(s: Surface): Coat | null {
    for (let i = this.ops.length - 1; i >= 0; i--) { const o = this.ops[i]; if (o.s !== s) continue; return o.k === "clear" ? null : o.coat; }
    return null;
  }
  dispose() { [this.A, this.B, this.W].forEach((t) => t.dispose()); this.mats.forEach((m) => m.dispose()); this.dry.dispose(); this.quad.geometry.dispose(); }
}

/** Builds the surface record: hit-test triangles and the coverage grid. */
export function makeSurface(d: { id: string; room: Surface["room"]; kind: SurfaceKind; crack: number; o: number[]; u: number[]; v: number[]; n: number[]; w: number; h: number }, geo: THREE.BufferGeometry): Surface {
  const pos = geo.getAttribute("position"), idx = geo.getIndex();
  const count = idx ? idx.count : pos.count, tris = new Float32Array(count * 2);
  const V = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
  const o = V(d.o), u = V(d.u), v = V(d.v), p = new THREE.Vector3();
  for (let i = 0; i < count; i++) { p.fromBufferAttribute(pos, idx ? idx.getX(i) : i).sub(o); tris[i * 2] = p.dot(u); tris[i * 2 + 1] = p.dot(v); }
  const gx = Math.max(2, Math.round(d.w / CELL)), gy = Math.max(2, Math.round(d.h / CELL));
  const s: Surface = { id: d.id, room: d.room, kind: d.kind, crack: d.crack, o, u, v, n: V(d.n), w: d.w, h: d.h, tris, at: new THREE.Vector4(), grid: new Int8Array(gx * gy), gx, gy, total: 0, done: 0 };
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const on = inside(s, ((i + 0.5) / gx) * s.w, ((j + 0.5) / gy) * s.h); s.grid[j * gx + i] = on ? 0 : -1; if (on) s.total++; }
  return s;
}
export function inside(s: Surface, x: number, y: number) {
  const t = s.tris;
  for (let i = 0; i < t.length; i += 6) {
    const a = (t[i + 2] - t[i]) * (y - t[i + 1]) - (t[i + 3] - t[i + 1]) * (x - t[i]);
    const b = (t[i + 4] - t[i + 2]) * (y - t[i + 3]) - (t[i + 5] - t[i + 3]) * (x - t[i + 2]);
    const c = (t[i] - t[i + 4]) * (y - t[i + 5]) - (t[i + 1] - t[i + 5]) * (x - t[i + 4]);
    if ((a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0)) return true;
  }
  return false;
}
