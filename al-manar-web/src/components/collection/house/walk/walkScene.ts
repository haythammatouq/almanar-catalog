import * as THREE from "three";
import { paintTone } from "../tone";
import { asset } from "@/lib/asset";
import { createMix, disposeLight, lit, loadLight, loadModel, setTime, type Patch } from "../light";
import * as TEX from "../tex";
import { Paint, inside, makeSurface, type Coat, type Surface, type SurfaceKind, type ToolShape } from "./paint";
import { createTool, type ToolKind } from "./tools";
import { createOutside } from "./outside";

/**
 * Inside the house, at eye level. The visitor looks around by dragging, steps between spots, and paints by
 * dragging on a wall with the tool in hand: the stroke lands where the pointer is, wet, and dries. The rooms
 * are a Blender model with baked light (light.ts); the paint is paint.ts. React (WalkIn.tsx) only sends
 * choices and listens to events. The loop stops when nothing moves.
 */
export type Room = Surface["room"];
export type SpotId = "hall_in" | "hall_mid" | "living_a" | "living_b" | "living_c" | "bed_a" | "bed_b";
export type Brush = { coat: Coat; tool: ToolKind; kinds: SurfaceKind[] };
export type Stage = { coat: Coat; tool: ToolKind };
export type WalkEvents = {
  spot: (s: SpotId) => void;
  /** The tool is for another kind of surface. */ refuse: (kind: SurfaceKind) => void;
  progress: (s: { id: string; room: Room; kind: SurfaceKind; pct: number } | null) => void;
  done: (id: string) => void;
  changed: () => void;
  /** The browser took the GPU back (a phone low on memory). */ lost: () => void;
};
export type WalkScene = {
  go(s: SpotId): void;
  time(t: number): void;
  brush(b: Brush): void;
  /** Smart painting: a stroke stays within the edges of the surface it began on. */ smart(on: boolean): void;
  mode(m: "paint" | "look"): void;
  fill(): string | null;
  demo(stages: Stage[], onStage: (i: number) => void): Promise<void>;
  stopDemo(): void;
  undo(): void; reset(): void; canUndo(): boolean;
  /** Before | after: everything left of x (0..1 of the width) shows the bare walls; null = off. */ split(x: number | null): void;
  /** Surfaces with paint on them, and how much. */ painted(): { id: string; room: Room; kind: SurfaceKind; pct: number; tag: string }[];
  photo(): Promise<HTMLCanvasElement>;
  look(dx: number, dy: number): void;
  running(on: boolean): void; resize(): void; dispose(): void;
};

const EYE_FOV = { wide: 56, tall: 74 };
const BOX: Record<Room, [THREE.Vector3, THREE.Vector3]> = {
  living: [new THREE.Vector3(0, 0, -5.2), new THREE.Vector3(6.4, 2.95, 0)],
  hall: [new THREE.Vector3(-2.55, 0, -5.2), new THREE.Vector3(-0.15, 2.95, 0)],
  bed: [new THREE.Vector3(-7, 0, -5.2), new THREE.Vector3(-2.7, 2.95, 0)],
};
const ROOM_OF: Record<SpotId, Room> = { hall_in: "hall", hall_mid: "hall", living_a: "living", living_b: "living", living_c: "living", bed_a: "bed", bed_b: "bed" };
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Bare surfaces: the colour before any paint. */
const BARE: Record<SurfaceKind, string> = { wall: "#d9d0c1", ceiling: "#e9e4da", stone: "#ffffff", door: "#b98d62", floor: "#ffffff" };
const DRIFT = 0.00012;

/** How each material of the model looks: colour, sheen, and which drawn texture it wears. */
type Look = { c: string; r: number; m?: number; cloth?: number; wood?: number; marble?: boolean; env?: number; glow?: number };
const LOOKS: Record<string, Look> = {
  trim: { c: "#efebe3", r: 0.42 }, brass: { c: "#c79a58", r: 0.24, m: 1 }, oak: { c: "#b98a5c", r: 0.42, wood: 1.1 }, walnut: { c: "#78513a", r: 0.38, wood: 1.1 },
  frame_dark: { c: "#2d2a27", r: 0.42, m: 0.4 }, marble: { c: "#f2eee6", r: 0.12, marble: true }, fabric_cream: { c: "#e4dccf", r: 0.96, cloth: 1 }, fabric_rust: { c: "#a9573a", r: 0.96, cloth: 0.8 },
  fabric_olive: { c: "#6d7251", r: 0.9, cloth: 1 }, fabric_sand: { c: "#c4ae8b", r: 0.96, cloth: 1.2 }, fabric_blue: { c: "#4d6272", r: 0.9, cloth: 0.8 }, curtain: { c: "#d8ccb9", r: 0.96, cloth: 0.6 },
  linen: { c: "#f1ede6", r: 0.94, cloth: 0.5 }, ceramic_dark: { c: "#33322e", r: 0.22 }, ceramic_sand: { c: "#c7ae8b", r: 0.55 }, porcelain: { c: "#f7f4ee", r: 0.14 }, door_trim: { c: "#b98d62", r: 0.5 },
  wardrobe: { c: "#d6ccbc", r: 0.4 }, mirror: { c: "#f4f6f6", r: 0.02, m: 1, env: 1.0 }, leaf: { c: "#54703d", r: 0.42 }, leaf_olive: { c: "#7a8256", r: 0.6 }, stem: { c: "#5d4a35", r: 0.85 }, tv: { c: "#08080a", r: 0.08 },
  orange: { c: "#e08a2e", r: 0.45 }, book_a: { c: "#2f3d3d", r: 0.7 }, book_b: { c: "#b99e77", r: 0.7 }, book_c: { c: "#934d38", r: 0.7 }, book_d: { c: "#e8e1d4", r: 0.7 }, canvas: { c: "#ddd4c3", r: 1, cloth: 2 },
  mat: { c: "#7d6a50", r: 1, cloth: 3 }, pampas: { c: "#dcc9a5", r: 1 }, shade: { c: "#f7ead0", r: 0.9, glow: 1.15 }, globe: { c: "#fff5e2", r: 0.4, glow: 1.9 }, led: { c: "#fff0d4", r: 0.6, glow: 3.4 },
  rug: { c: "#ffffff", r: 1 }, rug_b: { c: "#ffffff", r: 1 }, runner: { c: "#ffffff", r: 1 },
};

export async function createWalk(canvas: HTMLCanvasElement, opts: { calm: boolean; small: boolean; start: SpotId; time: number; on: WalkEvents; onStep?: (k: number) => void }): Promise<WalkScene> {
  const { calm, small, on } = opts;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: false });
  const maxRatio = Math.min(devicePixelRatio, small ? 1.75 : 2);
  let ratio = Math.max(small ? 1.25 : 1, Math.min(maxRatio, small ? 1.5 : maxRatio));
  renderer.setPixelRatio(ratio);
  paintTone(renderer);
  renderer.autoClear = true;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { trash.push(x); return x; };
  const tick = () => new Promise((r) => setTimeout(r, 0));

  let loaded = 0;
  const step = <T,>(p: Promise<T>) => p.then((x) => { opts.onStep?.(++loaded / 5); return x; });
  const [gltf, data, shell, propsLight] = await Promise.all([
    step(loadModel("interior.glb")),
    step(fetch(asset("/media/house/interior.json")).then((r) => r.json())) as Promise<{ surfaces: Parameters<typeof makeSurface>[0][]; spots: Record<SpotId, { p: number[]; t: number[] }> }>,
    step(loadLight("shell", small, aniso)), step(loadLight("props", small, aniso)),
  ]);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(EYE_FOV.wide, 1, 0.05, 400);
  const mix = createMix();

  /* --- paint */
  const meshes = new Map<string, THREE.Mesh>(), arts: THREE.MeshBasicMaterial[] = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.set(o.name || o.parent!.name, o as THREE.Mesh); });
  const surfaces = data.surfaces.filter((d) => d.kind !== "floor").map((d) => makeSurface(d, meshes.get(d.id)!.geometry));
  const paint = keep(new Paint(renderer, surfaces, small ? 2048 : 4096));
  /** Each vertex's place in the paint atlas. */
  const paintUv = (g: THREE.BufferGeometry, pick: (p: THREE.Vector3) => Surface) => {
    const pos = g.getAttribute("position"), out = new Float32Array(pos.count * 2), p = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i); const s = pick(p); q.copy(p).sub(s.o);
      const x = THREE.MathUtils.clamp(q.dot(s.u), 0, s.w), y = THREE.MathUtils.clamp(q.dot(s.v), 0, s.h);
      out[i * 2] = s.at.x + x * s.at.z; out[i * 2 + 1] = s.at.y + y * s.at.w;
    }
    g.setAttribute("puv", new THREE.BufferAttribute(out, 2));
  };

  /* --- drawn textures, a few at a time so the loading screen keeps moving */
  const T = { plaster: keep(TEX.plaster()), nap: keep(TEX.nap()), wear: keep(TEX.wear()) };
  await tick();
  const floor = TEX.herringbone(); keep(floor.map); keep(floor.relief); await tick();
  const stone = TEX.ashlar(); keep(stone.map); keep(stone.relief); await tick();
  const weave = keep(TEX.weave()), grain = keep(TEX.grain()), marble = keep(TEX.marble()); await tick();
  const rugs = { rug: keep(TEX.rug("living")), runner: keep(TEX.rug("runner")), rug_b: keep(TEX.rug("bed")) };
  opts.onStep?.(1); await tick();

  /* --- materials */
  const uSplit = { value: -1 };
  const bounce = { uB0: { value: new THREE.Color(1, 1, 1) }, uB1: { value: new THREE.Color(1, 1, 1) }, uB2: { value: new THREE.Color(1, 1, 1) } };
  const room = { uMin: { value: new THREE.Vector3() }, uMax: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() } };
  const common = { ...bounce, ...room };
  const PARS = /* glsl */ `uniform vec3 uB0; uniform vec3 uB1; uniform vec3 uB2; uniform vec3 uMin; uniform vec3 uMax; uniform vec3 uMid;
vec3 bump3(vec3 n, vec3 U, vec3 V, vec3 t, float k) { vec2 d = (t.xy * 2.0 - 1.0) * k; return normalize(n + (viewMatrix * vec4(U * d.x + V * d.y, 0.0)).xyz); }`;
  // painted walls tint the light they send back into their room
  // (the hall has no window of its own: its lamp stays on all day)
  const LIGHT = "if (vWp.x < -0.075 && vWp.x > -2.62) lm += lampLight(texture2D(uLmLamps, vLm).rgb) * uLmRange.z * PI * max(0.0, 0.62 - uLamps.r); lm *= vWp.x > -0.075 ? uB0 : vWp.x > -2.62 ? uB1 : uB2;";
  // reflections are taken from a capture of this room: aim them at its walls, not at infinity
  const REFLECT = /* glsl */ `{ vec3 inv = 1.0 / (reflectVec + vec3(1e-5)); vec3 hi = max((uMax - vWp) * inv, (uMin - vWp) * inv); float far = min(min(hi.x, hi.y), hi.z);
if (all(greaterThan(vWp, uMin - 0.4)) && all(lessThan(vWp, uMax + 0.4))) reflectVec = normalize(vWp + reflectVec * max(far, 0.0) - uMid); }`;
  const patch = (p: Patch): Patch => ({ ...p, uniforms: { ...common, ...p.uniforms }, pars: PARS + (p.pars ?? ""), light: LIGHT + (p.light ?? ""), reflect: REFLECT });

  const PAINTED = (k: SurfaceKind): Patch => patch({
    uniforms: {
      uPA: { value: paint.A.texture }, uPB: { value: paint.B.texture }, uPW: { value: paint.W.texture }, uSplit, uWear: { value: T.wear }, uPlaster: { value: T.plaster }, uNap: { value: T.nap },
      uBare: { value: new THREE.Color(BARE[k]) }, uTex: { value: k === "stone" ? stone.map : grain }, uRel: { value: k === "stone" ? stone.relief : T.plaster },
    },
    vertexPars: "attribute vec2 puv; attribute vec3 aU; attribute vec3 aV; attribute float aCrack; varying vec2 vPuv; varying vec2 vM; varying vec3 vU; varying vec3 vV; varying float vCrack;",
    vertexMain: "vPuv = puv; vM = uv; vU = aU; vV = aV; vCrack = aCrack;",
    pars: /* glsl */ `varying vec2 vPuv; varying vec2 vM; varying vec3 vU; varying vec3 vV; varying float vCrack;
uniform sampler2D uPA; uniform sampler2D uPB; uniform sampler2D uPW; uniform sampler2D uWear; uniform sampler2D uPlaster; uniform sampler2D uNap; uniform sampler2D uTex; uniform sampler2D uRel; uniform vec3 uBare; uniform float uSplit;
vec4 pA; vec4 pB; float pWet; float pCrk;
vec3 toLin(vec3 c) { return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, step(c, vec3(0.04045))); }
vec3 toGam(vec3 c) { return mix(1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, c * 12.92, step(c, vec3(0.0031308))); }`,
    color: /* glsl */ `{
  float off = step(gl_FragCoord.x, uSplit);
  pA = texture2D(uPA, vPuv) * (1.0 - off); pB = texture2D(uPB, vPuv) * (1.0 - off); pWet = texture2D(uPW, vPuv).r * (1.0 - off);
  vec3 bare = uBare; vec3 wr = texture2D(uWear, vM / 2.6).rgb; float crk = texture2D(uWear, vM / 2.9 + 0.13).r;
  ${k === "stone" ? "vec3 tx = texture2D(uTex, vM / 2.4).rgb; bare = tx;" : k === "door" ? "vec3 tx = texture2D(uTex, vM / vec2(0.9, 2.2)).rgb; bare *= tx;" : `vec3 tx = vec3(1.0); bare *= 0.95 + 0.1 * wr.b; bare *= mix(vec3(1.0), vec3(0.86, 0.79, 0.68), wr.g * ${k === "wall" ? "(0.35 + 0.65 * vCrack)" : "0.2"});`}
  pCrk = ${k === "wall" ? "crk * vCrack * (1.0 - pB.a) * (1.0 - 0.45 * pA.a)" : "0.0"};
  vec3 coat = pA.a > 0.002 ? pA.rgb / pA.a : vec3(0.0); float gr = pA.a > 0.002 ? clamp(pB.g / pA.a, 0.0, 1.0) : 0.0;
  coat = mix(coat, coat * toGam(tx), gr);
  vec3 g = mix(toGam(bare), coat, pA.a);
  diffuseColor.rgb = toLin(g) * (1.0 - 0.75 * pCrk) * (1.0 - 0.13 * pWet);
}`,
    rough: `{ float r = pA.a > 0.002 ? pB.r / pA.a : 1.0; roughnessFactor = mix(${k === "door" ? "0.5" : k === "stone" ? "0.82" : "0.94"}, r, pA.a); roughnessFactor = mix(roughnessFactor, 0.16, 0.8 * smoothstep(0.05, 0.9, pWet)); }`,
    normal: k === "door" ? "normal = bump3(normal, vU, vV, texture2D(uNap, vM * 3.0).xyz, 0.03);" : `normal = bump3(normal, vU, vV, texture2D(uRel, vM / ${k === "stone" ? "2.4" : "1.1"}).xyz, ${k === "stone" ? "0.42" : "0.09"} * (1.0 - 0.35 * pA.a));
normal = bump3(normal, vU, vV, texture2D(uNap, vM * 3.4).xyz, 0.07 * pA.a);${k === "wall" ? " normal = bump3(normal, vU, vV, vec3(0.5 + dFdx(pCrk) * 2.0, 0.5 + dFdy(pCrk) * 2.0, 1.0), 0.5);" : ""}`,
    // the stone's relief catches the lamps and the window
    light: k === "stone" ? "{ vec3 rn = texture2D(uRel, vM / 2.4).xyz * 2.0 - 1.0; float ht = texture2D(uRel, vM / 2.4).a; lm *= (0.86 + 0.16 * smoothstep(0.05, 0.5, ht)) * (1.0 + 0.4 * rn.y); }" : "",
  });
  const std = (o: THREE.MeshStandardMaterialParameters) => keep(new THREE.MeshStandardMaterial(o));
  const surfMat: Partial<Record<SurfaceKind, THREE.Material>> = {};
  for (const k of ["wall", "ceiling", "stone", "door"] as const) surfMat[k] = lit(std({ roughness: 1 }), shell, mix, `walk-${k}`, PAINTED(k));
  surfMat.floor = lit(std({ roughness: 0.42 }), shell, mix, "walk-floor", patch({
    uniforms: { uTex: { value: floor.map }, uRel: { value: floor.relief } }, vertexPars: "varying vec2 vM;", vertexMain: "vM = uv;",
    pars: "varying vec2 vM; uniform sampler2D uTex; uniform sampler2D uRel;",
    color: "diffuseColor.rgb = texture2D(uTex, vM / 1.45).rgb;", rough: "roughnessFactor = 0.24 + 0.22 * (1.0 - diffuseColor.g);",
    normal: "normal = bump3(normal, vec3(1, 0, 0), vec3(0, 0, -1), texture2D(uRel, vM / 1.45).xyz, 0.3);",
  }));
  const V3 = (v: THREE.Vector3, n: number) => { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) v.toArray(a, i * 3); return new THREE.BufferAttribute(a, 3); };
  for (const s of surfaces) {
    const m = meshes.get(s.id)!, n = m.geometry.getAttribute("position").count;
    paintUv(m.geometry, () => s);
    m.geometry.setAttribute("aU", V3(s.u, n)); m.geometry.setAttribute("aV", V3(s.v, n)); m.geometry.setAttribute("aCrack", new THREE.BufferAttribute(new Float32Array(n).fill(s.crack), 1));
    m.material = surfMat[s.kind]!;
  }
  for (const d of data.surfaces) if (d.kind === "floor") meshes.get(d.id)!.material = surfMat.floor!;

  // where the rugs lie in the model (metres), so their drawing covers them once
  const RUGS: Record<string, [number, number, number, number]> = { rug: [1.4, 1.95, 3.5, 2.4], runner: [-1.825, 0.9, 0.95, 3.1], rug_b: [-6.45, 1.0, 2.5, 2.7] };
  const doorFaces = surfaces.filter((s) => s.kind === "door");
  const nearestDoor = (p: THREE.Vector3) => doorFaces.reduce((b, s) => { const d = Math.abs(p.clone().sub(s.o).dot(s.n)) + (Math.abs(p.x - (s.o.x + s.u.x * s.w * 0.5)) > 1 ? 10 : 0); return d < b.d ? { s, d } : b; }, { s: doorFaces[0], d: 1e9 }).s;
  for (const [name, m] of meshes) {
    const matName = (m.material as THREE.Material).name;
    const L = LOOKS[matName];
    if (matName.startsWith("art_")) {
      m.material = keep(new THREE.MeshBasicMaterial({ map: keep(TEX.art(matName === "art_a" ? 1 : 2)) }));
      arts.push(m.material as THREE.MeshBasicMaterial); continue;
    }
    if (!L || surfaces.some((s) => s.id === name)) continue;
    const r = RUGS[matName];
    const base = std({ color: L.c, roughness: L.r, metalness: L.m ?? 0, envMapIntensity: L.env ?? 1, side: matName === "curtain" || matName.startsWith("leaf") || L.cloth ? THREE.DoubleSide : THREE.FrontSide });
    const P: Patch = { uniforms: {}, vertexPars: "varying vec2 vM;", vertexMain: "vM = uv;", pars: "varying vec2 vM;" };
    if (r) { P.uniforms = { uTex: { value: rugs[matName as keyof typeof rugs] }, uAt: { value: new THREE.Vector4(...r) }, uRel: { value: weave } }; P.pars += "uniform sampler2D uTex; uniform sampler2D uRel; uniform vec4 uAt;"; P.color = "diffuseColor.rgb = texture2D(uTex, (vM - uAt.xy) / uAt.zw).rgb * (0.8 + 0.35 * texture2D(uRel, vM * 14.0).a);"; }
    else if (L.cloth) { P.uniforms = { uRel: { value: weave }, uK: { value: L.cloth } }; P.pars += "uniform sampler2D uRel; uniform float uK;"; P.color = "diffuseColor.rgb *= 0.86 + 0.26 * texture2D(uRel, vM * 11.0 / uK).a; { float fz = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.0); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + 0.03, fz); }"; }
    else if (L.wood) { P.uniforms = { uTex: { value: grain } }; P.pars += "uniform sampler2D uTex;"; P.color = "diffuseColor.rgb *= texture2D(uTex, vM.yx * vec2(1.6, 0.7)).rgb;"; }
    else if (L.marble) { P.uniforms = { uTex: { value: marble } }; P.pars += "uniform sampler2D uTex;"; P.color = "diffuseColor.rgb = texture2D(uTex, vM / 1.1).rgb;"; }
    else if (L.glow) { P.uniforms = { uG: { value: L.glow } }; P.pars += "uniform float uG;"; P.emissive = "totalEmissiveRadiance = vec3(1.0, 0.78, 0.5) * uG * " + (matName === "globe" ? "max(uLampsOn, 0.5)" : "uLampsOn") + ";"; }
    else if (matName === "door_trim") {
      paintUv(m.geometry, nearestDoor);
      P.uniforms = { uPA: { value: paint.A.texture }, uPB: { value: paint.B.texture }, uTex: { value: grain }, uSplit };
      P.vertexPars += "attribute vec2 puv; varying vec2 vPuv;"; P.vertexMain += "vPuv = puv;";
      P.pars += "varying vec2 vPuv; uniform sampler2D uPA; uniform sampler2D uPB; uniform sampler2D uTex; uniform float uSplit; vec4 pA; vec4 pB;";
      P.color = "{ float off = step(gl_FragCoord.x, uSplit); pA = texture2D(uPA, vPuv) * (1.0 - off); pB = texture2D(uPB, vPuv); vec3 tx = texture2D(uTex, vM * vec2(1.1, 0.5)).rgb; vec3 c = pA.a > 0.002 ? pow(pA.rgb / pA.a, vec3(2.2)) : vec3(0.0); float gr = pA.a > 0.002 ? clamp(pB.g / pA.a, 0.0, 1.0) : 0.0; diffuseColor.rgb = mix(diffuseColor.rgb * tx, mix(c, c * tx, gr), pA.a); }";
      P.rough = "roughnessFactor = mix(roughnessFactor, pA.a > 0.002 ? pB.r / pA.a : 1.0, pA.a);";
    }
    const kind = r ? "rug" : L.cloth ? "cloth" : L.wood ? "wood" : L.marble ? "marble" : L.glow ? (matName === "globe" ? "globe" : "glow") : matName === "door_trim" ? "dtrim" : "plain";
    m.material = lit(base, propsLight, mix, `walk-p-${kind}`, patch(P));
  }
  scene.add(gltf.scene);
  const out = keep(createOutside(mix, small));
  scene.add(out.group);

  // window glass: hardly there by day, a mirror of the room by night
  const glass = std({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.07, depthWrite: false, envMapIntensity: 1.6 });
  for (const [x0, x1, y0, y1] of [[1.3, 5.1, 0, 2.5], [-6.1, -3.8, 0.85, 2.4]]) {
    const g = new THREE.Mesh(keep(new THREE.PlaneGeometry(x1 - x0, y1 - y0)), glass);
    g.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.16); g.rotation.y = Math.PI; scene.add(g);
  }

  /* --- reflections: the room seen from its middle */
  const pmrem = keep(new THREE.PMREMGenerator(renderer));
  const cubeRT = keep(new THREE.WebGLCubeRenderTarget(small ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
  const cube = new THREE.CubeCamera(0.05, 300, cubeRT);
  let env: THREE.WebGLRenderTarget | null = null, envDue = 0, curRoom: Room = ROOM_OF[opts.start];
  const capture = () => {
    const [lo, hi] = BOX[curRoom];
    const c = new THREE.Vector3().addVectors(lo, hi).multiplyScalar(0.5); c.y = 1.5;
    cube.position.copy(c);
    const hid = [tool.group, rings, dust].filter((o) => o.visible); hid.forEach((o) => { o.visible = false; });
    const sp = uSplit.value; uSplit.value = -1;
    cube.update(renderer, scene);
    uSplit.value = sp; hid.forEach((o) => { o.visible = true; });
    const next = pmrem.fromCubemap(cubeRT.texture);
    scene.environment = next.texture; env?.dispose(); env = next;
    room.uMin.value.copy(lo); room.uMax.value.copy(hi); room.uMid.value.copy(c);
  };

  /* --- sun motes in the living room */
  const motes = small ? 70 : 160, mp = new Float32Array(motes * 3), R = TEX.rng(19);
  for (let i = 0; i < motes; i++) { mp[i * 3] = 1 + R() * 5; mp[i * 3 + 1] = 0.2 + R() * 2.4; mp[i * 3 + 2] = -R() * 4; }
  const dustGeo = keep(new THREE.BufferGeometry()); dustGeo.setAttribute("position", new THREE.BufferAttribute(mp, 3));
  const dustMat = keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uS: mix.uSun, uPx: { value: 1 } },
    vertexShader: "uniform float uT; uniform float uPx; varying float a; void main() { vec3 p = position; float s = p.x * 7.0 + p.z * 3.0; p += vec3(sin(uT * 0.11 + s), sin(uT * 0.17 + s * 1.7) * 0.6, cos(uT * 0.09 + s)) * 0.22; vec2 e = p.xy - vec2(0.578, -0.84) * (-p.z); a = step(1.35, e.x) * step(e.x, 5.05) * step(e.y, 2.45) * step(0.0, e.y); vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = uPx * (4.5 + 3.0 * sin(s * 5.0)) / -m.z; }",
    fragmentShader: "uniform vec3 uS; varying float a; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uS * a * 0.55 * smoothstep(0.5, 0.0, d), 1.0); }",
  }));
  const dust = new THREE.Points(dustGeo, dustMat); dust.frustumCulled = false; dust.visible = !calm; scene.add(dust);
  // and the shafts the sun draws in the air: one thin sheet along each window post
  const shaftMat = keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uS: mix.uSun },
    vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 uS; varying vec2 v; void main() { float a = smoothstep(0.0, 0.12, v.y) * smoothstep(1.0, 0.8, v.y) * (1.0 - v.x) * smoothstep(0.0, 0.06, v.x); gl_FragColor = vec4(uS * a * 0.028, 1.0); }",
  }));
  const sunDir = new THREE.Vector3(0.405, -0.588, -0.7);
  const shaftPos: number[] = [], shaftUv: number[] = [], shaftIdx: number[] = [];
  const shafts = small ? 12 : 24;
  for (const [x0, x1, y0, y1, L] of [[1.35, 5.05, 0.05, 2.45, 4], [-6.05, -3.85, 0.9, 2.35, 3.4]]) for (let i = 0; i < shafts; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / shafts, k = shaftPos.length / 3, e = sunDir.clone().multiplyScalar(L);
    shaftPos.push(x, y0, -0.02, x, y1, -0.02, x + e.x, y0 + e.y, e.z, x + e.x, y1 + e.y, e.z); shaftUv.push(0, 0, 0, 1, 1, 0, 1, 1); shaftIdx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  const shaftGeo = keep(new THREE.BufferGeometry());
  shaftGeo.setAttribute("position", new THREE.Float32BufferAttribute(shaftPos, 3)); shaftGeo.setAttribute("uv", new THREE.Float32BufferAttribute(shaftUv, 2)); shaftGeo.setIndex(shaftIdx);
  const shaft = new THREE.Mesh(shaftGeo, shaftMat); shaft.frustumCulled = false; scene.add(shaft);

  /* --- steps on the floor */
  const rings = new THREE.Group(); scene.add(rings);
  const ringGeo = keep(new THREE.RingGeometry(0.15, 0.185, 48)), dotGeo = keep(new THREE.CircleGeometry(0.09, 32));
  const ringMat = keep(new THREE.MeshBasicMaterial({ color: 0xf2c069, transparent: true, opacity: 0.9, depthWrite: false }));
  const spots = Object.fromEntries(Object.entries(data.spots).map(([k, s]) => [k, { p: new THREE.Vector3(...(s.p as [number, number, number])), t: new THREE.Vector3(...(s.t as [number, number, number])) }])) as Record<SpotId, { p: THREE.Vector3; t: THREE.Vector3 }>;
  const ringOf = new Map<SpotId, THREE.Group>();
  for (const id of Object.keys(spots) as SpotId[]) {
    const g = new THREE.Group(); g.add(new THREE.Mesh(ringGeo, ringMat), new THREE.Mesh(dotGeo, ringMat));
    g.rotation.x = -Math.PI / 2; g.position.set(spots[id].p.x, 0.035, spots[id].p.z); rings.add(g); ringOf.set(id, g);
  }

  /* --- the tool in hand */
  const tool = keep(createTool()); scene.add(tool.group);
  let brush: Brush = { coat: { color: "#b5523b", rough: 0.9, grain: 0, fill: false, tag: "" }, tool: "roller", kinds: ["wall", "ceiling"] };

  /* --- looking and walking */
  let w = 1, h = 1, spot: SpotId = opts.start, mode: "paint" | "look" = "paint";
  const view = { yaw: 0, pitch: 0, vy: 0, vp: 0 };
  const aim = (s: SpotId) => { const d = spots[s].t.clone().sub(spots[s].p); return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) }; };
  let walk: { path: THREE.CatmullRomCurve3; t: number; ms: number; from: { yaw: number; pitch: number }; to: { yaw: number; pitch: number } } | null = null;
  const DOORS: Record<string, THREE.Vector3> = { "hall-living": new THREE.Vector3(-0.075, 1.58, -2.45), "bed-hall": new THREE.Vector3(-2.625, 1.58, -3.35) };
  const go = (to: SpotId) => {
    if (to === spot && !walk) return;
    const a = ROOM_OF[spot], b = ROOM_OF[to], pts = [camera.position.clone()];
    const via = (x: Room, y: Room) => { const d = DOORS[[x, y].sort().join("-")]; if (d) pts.push(d.clone()); };
    if (a !== b) { if (a !== "hall" && b !== "hall") { via(a, "hall"); pts.push(new THREE.Vector3(-1.35, 1.58, -2.9)); via("hall", b); } else via(a, b); }
    pts.push(spots[to].p.clone());
    const t = aim(to); t.yaw = view.yaw + Math.atan2(Math.sin(t.yaw - view.yaw), Math.cos(t.yaw - view.yaw));
    const path = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    walk = { path, t: 0, ms: calm ? 1 : 900 + path.getLength() * 420, from: { yaw: view.yaw, pitch: view.pitch }, to: t };
    spot = to; view.vy = view.vp = 0; endStroke(); tool.hide(); on.spot(to); wake();
  };
  const setRoom = (r: Room) => { if (r === curRoom) return; curRoom = r; envDue = performance.now(); };

  /* --- where the pointer meets a wall */
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), hp = new THREE.Vector3();
  type Hit = { s: Surface; x: number; y: number; d: number };
  const hitAt = (px: number, py: number): Hit | null => {
    nd.set((px / w) * 2 - 1, -(py / h) * 2 + 1); ray.setFromCamera(nd, camera);
    const { origin: o, direction: d } = ray.ray;
    let best: Hit | null = null;
    for (const s of surfaces) {
      const k = d.dot(s.n); if (k > -1e-4) continue;
      const t = hp.copy(s.o).sub(o).dot(s.n) / k; if (t < 0.05 || (best && t > best.d)) continue;
      hp.copy(o).addScaledVector(d, t).sub(s.o);
      const x = hp.dot(s.u), y = hp.dot(s.v);
      if (x >= 0 && y >= 0 && x <= s.w && y <= s.h && inside(s, x, y)) best = { s, x, y, d: t };
    }
    return best;
  };

  /**
   * Smart painting, when it is on: a stroke belongs to the surface it began on. Past that surface's edge the tool runs along the edge, so a wall
   * can be painted right up to the ceiling, the corner and the skirting without touching what lies beyond.
   */
  const hitOn = (s: Surface, px: number, py: number): (Hit & { offX: boolean; offY: boolean }) | null => {
    nd.set((px / w) * 2 - 1, -(py / h) * 2 + 1); ray.setFromCamera(nd, camera);
    const { origin: o, direction: d } = ray.ray, k = d.dot(s.n); if (k > -0.02) return null;
    const t = hp.copy(s.o).sub(o).dot(s.n) / k; if (t < 0.05) return null;
    hp.copy(o).addScaledVector(d, t).sub(s.o);
    const rx = hp.dot(s.u), ry = hp.dot(s.v), x = THREE.MathUtils.clamp(rx, 0, s.w), y = THREE.MathUtils.clamp(ry, 0, s.h);
    return { s, x, y, d: t, offX: x !== rx, offY: y !== ry };
  };

  /** Furniture between the visitor and a wall: a press there looks around instead of painting behind it. */
  const furniture: THREE.Mesh[] = [];
  for (const m of meshes.values()) if (!data.surfaces.some((s) => meshes.get(s.id) === m)) furniture.push(m);
  const blocked = (px: number, py: number, d: number) => { nd.set((px / w) * 2 - 1, -(py / h) * 2 + 1); ray.setFromCamera(nd, camera); ray.far = d - 0.06; const hit = ray.intersectObjects(furniture, false).length > 0; ray.far = Infinity; return hit; };

  /* --- strokes */
  const pointer = { x: 0, y: 0, down: false, painting: false, looking: false, moved: 0, id: -1 };
  let cur: { s: Surface; x: number; y: number; ang: number; dist: number } | null = null, target: Hit | null = null, flood: { s: Surface; at: [number, number]; coat: Coat; t: number; ms: number; max: number; done: () => void } | null = null;
  let smart = false;
  const celebrated = new Set<string>();
  let lastPct = -1;
  const report = (s: Surface | null) => {
    if (!s) { lastPct = -1; on.progress(null); return; }
    const pct = Math.round((s.done / Math.max(1, s.total)) * 100);
    if (pct !== lastPct) { lastPct = pct; on.progress({ id: s.id, room: s.room, kind: s.kind, pct }); }
  };
  const shape = (): ToolShape => (brush.tool === "roller" ? { half: 0.15, reach: 0.035, load: 1 } : brush.tool === "knife" ? { half: 0.15, reach: 0.012, load: 1.15 } : { half: 0.075, reach: 0.04, load: 0.95 });
  const endStroke = () => {
    if (!cur) { pointer.painting = false; return; }
    const s = cur.s; cur = null; pointer.painting = false;
    tintRooms(); envDue = performance.now() + 500; on.changed();
    // nearly there: the last gaps close by themselves
    if (s.done / Math.max(1, s.total) > 0.8 && !celebrated.has(s.id)) { celebrated.add(s.id); pour(s, [s.w / 2, s.h / 2], brush.coat, calm ? 1 : 900).then(() => on.done(s.id)); }
  };
  const pour = (s: Surface, at: [number, number], coat: Coat, ms: number) => {
    finishFlood();
    return new Promise<void>((done) => { flood = { s, at, coat, t: 0, ms: calm ? 1 : ms, max: Math.hypot(Math.max(at[0], s.w - at[0]), Math.max(at[1], s.h - at[1])) + 0.5, done }; wake(); });
  };
  const finishFlood = () => {
    if (!flood) return;
    const f = flood; flood = null; paint.settle(f.s, f.at, f.coat); tintRooms(); envDue = performance.now() + 250; report(f.s); on.changed(); f.done();
  };

  /** The painted walls colour the light in their room: each room's mean paint, gently. */
  const tintRooms = () => {
    const sum: Record<Room, { c: THREE.Color; a: number }> = { living: { c: new THREE.Color(0, 0, 0), a: 0 }, hall: { c: new THREE.Color(0, 0, 0), a: 0 }, bed: { c: new THREE.Color(0, 0, 0), a: 0 } };
    const bare = new THREE.Color(BARE.wall), c = new THREE.Color();
    for (const s of surfaces) {
      if (s.kind === "door" || s.kind === "stone") continue;
      const k = s.done / Math.max(1, s.total), coat = paint.last(s), area = s.w * s.h;
      c.copy(bare); if (coat) c.lerp(new THREE.Color(coat.color), k);
      sum[s.room].c.add(c.multiplyScalar(area)); sum[s.room].a += area;
    }
    (["living", "hall", "bed"] as const).forEach((r, i) => {
      const m = sum[r].c.multiplyScalar(1 / sum[r].a), L = (x: THREE.Color) => 0.2126 * x.r + 0.7152 * x.g + 0.0722 * x.b, k = 0.28;
      const u = [bounce.uB0, bounce.uB1, bounce.uB2][i].value;
      u.setRGB(m.r / bare.r, m.g / bare.g, m.b / bare.b); const l = L(u); u.multiplyScalar(1 / Math.max(0.2, l)).lerp(new THREE.Color(1, 1, 1), 1 - k).multiplyScalar(0.72 + 0.28 * Math.min(1.1, l));
    });
  };

  const at = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  const touches = new Map<number, [number, number]>();
  const onDown = (e: PointerEvent) => {
    const [x, y] = at(e); touches.set(e.pointerId, [x, y]);
    canvas.setPointerCapture(e.pointerId); wake();
    if (touches.size > 1) { endStroke(); pointer.looking = true; pointer.x = x; pointer.y = y; pointer.id = e.pointerId; return; }    // two fingers always look
    Object.assign(pointer, { x, y, down: true, id: e.pointerId, moved: 0, looking: e.button === 2 || e.button === 1 || mode === "look", painting: false });
    if (pointer.looking || walk || demo) { pointer.looking = true; return; }
    const seen = hitAt(x, y), hit = seen && !blocked(x, y, seen.d) ? seen : null;
    if (hit && !nearRing(x, y) && brush.kinds.includes(hit.s.kind)) { pointer.painting = true; paint.mark(); target = hit; cur = { s: hit.s, x: hit.x, y: hit.y, ang: cur?.ang ?? 0, dist: 0 }; celebrated.delete(hit.s.done >= hit.s.total ? "" : hit.s.id); }
    else { pointer.looking = true; refused = hit && !nearRing(x, y) ? hit.s.kind : null; }
  };
  let refused: SurfaceKind | null = null;
  const onMove = (e: PointerEvent) => {
    const [x, y] = at(e);
    if (e.pointerId !== pointer.id && pointer.down) return;
    const dx = x - pointer.x, dy = y - pointer.y; pointer.x = x; pointer.y = y; wake();
    if (pointer.down || pointer.looking) {
      pointer.moved += Math.hypot(dx, dy);
      if (pointer.looking) { turn(dx, dy); return; }
    }
    if (pointer.painting) { const hit = smart && cur ? hitOn(cur.s, x, y) : hitAt(x, y); if (hit) target = hit; return; }
    if (e.pointerType === "mouse" && !pointer.down) hoverAt(x, y);
  };
  let looked = 0, behind = false;
  const hoverAt = (x: number, y: number) => {
    if (walk || demo || flood) return;
    const ring = nearRing(x, y);
    canvas.style.cursor = ring ? "pointer" : mode === "look" ? "grab" : "default";
    target = mode === "paint" && !ring ? hitAt(x, y) : null;
    if (target && !brush.kinds.includes(target.s.kind)) target = null;
    if (target) { const now = performance.now(); if (now - looked > 90) { looked = now; behind = blocked(x, y, target.d); } if (behind) target = null; }
    if (target) canvas.style.cursor = "none";
    if (!target) tool.hide();
  };
  const onUp = (e: PointerEvent) => {
    touches.delete(e.pointerId);
    if (e.pointerId !== pointer.id) return;
    const tap = pointer.moved < 8;
    if (tap && pointer.looking && !walk) { const r = nearRing(pointer.x, pointer.y); if (r) go(r); else if (refused && mode === "paint" && e.type === "pointerup") on.refuse(refused); }
    refused = null;
    if (pointer.painting) endStroke();
    pointer.down = pointer.looking = false; pointer.id = -1;
    if (e.pointerType !== "mouse") tool.hide();
    wake();
  };
  const onLeave = () => { if (!pointer.down) tool.hide(); target = pointer.down ? target : null; wake(); };
  const nope = (e: Event) => e.preventDefault();
  const pr = new THREE.Vector3();
  const nearRing = (x: number, y: number): SpotId | null => {
    for (const [id, g] of ringOf) {
      if (!g.visible) continue;
      pr.copy(g.position).project(camera); if (pr.z > 1) continue;
      const d = g.position.distanceTo(camera.position), px = (h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d)) * 0.24;
      const sx = ((pr.x + 1) / 2) * w - x, sy = ((1 - pr.y) / 2) * h - y;
      if (Math.abs(sx) < Math.max(20, px) && Math.abs(sy) < Math.max(16, px * 0.6)) return id;
    }
    return null;
  };
  const turn = (dx: number, dy: number) => {
    const k = THREE.MathUtils.degToRad(camera.fov) / h;
    view.yaw += dx * k * 1.15; view.pitch = THREE.MathUtils.clamp(view.pitch + dy * k * 1.15, -0.95, 0.95); view.vy = dx * k * 22; view.vp = 0;
  };
  const listeners: [string, (e: never) => void][] = [["pointerdown", onDown], ["pointermove", onMove], ["pointerup", onUp], ["pointercancel", onUp], ["pointerleave", onLeave], ["contextmenu", nope], ["webglcontextlost", () => on.lost()]];
  listeners.forEach(([t, f]) => canvas.addEventListener(t, f as EventListener));

  /* --- the loop */
  let raf = 0, running = false, last = performance.now(), idleAt = performance.now(), demo = 0, slow = 0, frames = 0, spent = 0;
  const wake = () => { idleAt = performance.now(); if (running && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  /** Asked to paint while still walking: be there. */
  const arrive = () => {
    if (!walk) return;
    walk.path.getPointAt(1, camera.position); view.yaw = walk.to.yaw; view.pitch = walk.to.pitch; walk = null; setRoom(ROOM_OF[spot]); aimCamera();
  };
  const frame = (now: number) => {
    raf = 0;
    const raw = now - last, dt = Math.min(0.05, raw / 1000); last = now;
    // slow device: step the resolution down after a second of slow frames
    frames++; spent += raw; if (frames === 30) { if (spent / 30 > 30) { if (++slow >= 2 && ratio > 1) { slow = 0; ratio = Math.max(1, ratio - 0.25); renderer.setPixelRatio(ratio); size(); } } else slow = 0; frames = 0; spent = 0; }
    // walking and filling keep to the clock, so a slow device drops frames instead of moving in slow motion
    const clock = Math.min(250, raw);
    if (walk) {
      walk.t = Math.min(1, walk.t + clock / walk.ms); const e = ease(walk.t);
      walk.path.getPointAt(e, camera.position); if (!calm) camera.position.y += Math.sin(e * walk.path.getLength() * 4.2) * 0.012 * Math.sin(Math.PI * e);
      view.yaw = walk.from.yaw + (walk.to.yaw - walk.from.yaw) * e; view.pitch = walk.from.pitch + (walk.to.pitch - walk.from.pitch) * e;
      if (walk.t > 0.55) setRoom(ROOM_OF[spot]);
      if (walk.t >= 1) walk = null;
    } else if (!pointer.looking) { view.yaw += view.vy * dt; view.vy *= Math.pow(0.004, dt); }
    // painting near the edge of the view: turn that way, so a long wall is one stroke
    if (pointer.painting && cur) {
      const ex = pointer.x / w, ey = pointer.y / h, z = 0.1;
      const ax = ex < z ? z - ex : ex > 1 - z ? 1 - z - ex : 0, ay = ey < z ? z - ey : ey > 1 - z ? 1 - z - ey : 0;
      const on = !(ax || ay) ? null : smart ? hitOn(cur.s, pointer.x, pointer.y) : { offX: false, offY: false };   // smart: no further than the wall itself goes
      if (on) { if (!on.offX) view.yaw += ax * 7 * dt; if (!on.offY) view.pitch = THREE.MathUtils.clamp(view.pitch + ay * 5 * dt, -0.9, 0.9); aimCamera(); target = (smart ? hitOn(cur.s, pointer.x, pointer.y) : hitAt(pointer.x, pointer.y)) ?? target; }
    }
    aimCamera(); expose(1 - Math.exp(-dt * 2.6));

    const showTool = target && !walk && mode === "paint" && !flood;
    if (showTool && target) {
      if (!cur || cur.s !== target.s) cur = { s: target.s, x: target.x, y: target.y, ang: cur?.ang ?? 0, dist: 0 };
      const k = 1 - Math.pow(pointer.painting ? 1e-9 : 1e-7, dt), px = cur.x, py = cur.y;
      cur.x += (target.x - cur.x) * k; cur.y += (target.y - cur.y) * k;
      const mx = cur.x - px, my = cur.y - py, L = Math.hypot(mx, my);
      if (L > 0.002) {   // the roller's axle turns across the way it is pulled
        const want = Math.atan2(my, mx) - Math.PI / 2; let d = want - cur.ang; d -= Math.PI * Math.round(d / Math.PI);
        cur.ang += d * (1 - Math.exp(-L * 14));
      }
      if (pointer.painting && L > 0.0008) { paint.stroke(cur.s, [px, py], [cur.x, cur.y], cur.ang, brush.coat, shape(), cur.dist); report(cur.s); }
      else if (pointer.painting && cur.dist === 0) paint.stroke(cur.s, [cur.x, cur.y], [cur.x, cur.y + 0.004], cur.ang, brush.coat, shape(), 0);
      cur.dist += L;
      tool.place(brush.tool, brush.coat.color, cur.s, cur.x, cur.y, cur.ang, L, pointer.painting, camera);
    }
    if (flood) {
      flood.t += clock / flood.ms; const e = Math.min(1, flood.t);
      if (e >= 1) finishFlood(); else paint.flood(flood.s, flood.at, flood.coat, e * e * (3 - 2 * e) * flood.max);
    }
    paint.tick(dt);
    if (envDue && now >= envDue && !walk) { envDue = 0; capture(); }
    if (!calm) dustMat.uniforms.uT.value += dt;
    for (const [id, g] of ringOf) { g.visible = id !== spot && !pointer.painting; if (!calm) { const s = 1 + Math.sin(now / 600) * 0.06; g.scale.set(s, s, 1); } }
    renderer.render(scene, camera);
    // at rest: keep going only while something can still move (motes, drying paint)
    if (running && (!calm || now - idleAt < 2500 || flood || walk || envDue)) raf = requestAnimationFrame(frame);
  };
  const e3 = new THREE.Euler(0, 0, 0, "YXZ");
  const aimCamera = () => { e3.set(view.pitch + (calm ? 0 : Math.sin(last * DRIFT * 4) * 0.002), view.yaw, 0); camera.quaternion.setFromEuler(e3); camera.updateMatrixWorld(); };

  const size = () => {
    const r = canvas.getBoundingClientRect(); w = Math.max(1, r.width); h = Math.max(1, r.height);
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? EYE_FOV.tall : THREE.MathUtils.lerp(EYE_FOV.tall - 6, EYE_FOV.wide, Math.min(1, (camera.aspect - 1) / 0.6));
    camera.updateProjectionMatrix(); dustMat.uniforms.uPx.value = h * ratio / 900;
  };

  // like the eye, the picture adapts to how bright the room it stands in is
  const EYE: Record<Room, number> = { living: 3.2, hall: 2.1, bed: 3.5 }, eye: Record<Room, number> = { ...EYE };
  let expo = 0;
  const expose = (k: number) => {
    const want = eye[ROOM_OF[spot]]; expo = expo ? expo + (want - expo) * k : want;
    if (Math.abs(want - expo) < 0.004) expo = want;
    renderer.toneMappingExposure = expo; out.exposure(expo); arts.forEach((m) => m.color.setScalar(0.62 / expo));
  };
  const applyTime = (t: number) => {
    const look = setTime(mix, t); out.look(look);
    const n = mix.uLampsOn.value, morning = 1 + 0.35 * Math.max(0, 1 - t / 0.3);
    for (const r of ["living", "hall", "bed"] as const) eye[r] = THREE.MathUtils.lerp(EYE[r] * morning, 1.7, Math.pow(n, 0.45));
    expose(1);
    envDue = performance.now() + 160; wake();
  };

  /** The wall straight ahead that this tool can paint (for "paint the whole wall" and the steps). */
  const ahead = (kinds: SurfaceKind[]): Hit | null => {
    for (const [fx, fy] of [[0.5, 0.45], [0.35, 0.4], [0.65, 0.4], [0.5, 0.25], [0.2, 0.4], [0.8, 0.4], [0.1, 0.4], [0.9, 0.4]]) { const q = hitAt(w * fx, h * fy); if (q && kinds.includes(q.s.kind)) return q; }
    return null;
  };

  // first light, first frame, shaders compiled off the main thread where the GPU allows
  camera.position.copy(spots[spot].p); Object.assign(view, aim(spot)); size(); aimCamera(); applyTime(opts.time); tintRooms();
  scene.environment = pmrem.fromScene(new THREE.Scene()).texture;
  for (const s of [shell, propsLight]) for (const u of [s.uLmSky, s.uLmSun, s.uLmLamps]) { renderer.initTexture(u.value!); await tick(); }
  await renderer.compileAsync(scene, camera);
  capture(); envDue = 0;

  return {
    go, time: applyTime,
    brush(b) { brush = b; tool.hide(); wake(); },
    smart(on) { smart = on; },
    mode(m) { mode = m; endStroke(); tool.hide(); target = null; canvas.style.cursor = m === "look" ? "grab" : "default"; wake(); },
    fill() {
      arrive(); finishFlood();
      const q = ahead(brush.kinds); if (!q) return null;
      paint.mark(); celebrated.add(q.s.id); pour(q.s, [q.x, q.y], brush.coat, 1700).then(() => on.done(q.s.id)); return q.s.id;
    },
    async demo(stages, onStage) {
      arrive(); const my = ++demo; const q = ahead(brush.kinds); if (!q) { demo = 0; return; }
      tool.hide(); paint.mark(); paint.clear(q.s);
      for (let i = 0; i < stages.length; i++) { if (demo !== my) return; onStage(i); await pour(q.s, [i % 2 ? q.s.w * 0.9 : q.s.w * 0.1, q.s.h * 0.5], stages[i].coat, 1900); await new Promise((r) => setTimeout(r, calm ? 600 : 900)); }
      if (demo === my) { demo = 0; celebrated.add(q.s.id); }
    },
    stopDemo() { demo = 0; },
    undo() { finishFlood(); endStroke(); paint.undo(); celebrated.clear(); tintRooms(); envDue = performance.now() + 200; report(null); on.changed(); wake(); },
    reset() { finishFlood(); endStroke(); paint.reset(); celebrated.clear(); tintRooms(); envDue = performance.now() + 200; report(null); on.changed(); wake(); },
    canUndo: () => paint.canUndo(),
    split(x) { uSplit.value = x === null ? -1 : x * w * ratio; wake(); },
    painted: () => surfaces.filter((s) => s.done / Math.max(1, s.total) > 0.03 && paint.last(s)).map((s) => ({ id: s.id, room: s.room, kind: s.kind, pct: Math.round((s.done / s.total) * 100), tag: paint.last(s)!.tag })),
    async photo() {
      const vis = tool.group.visible; tool.group.visible = false; rings.visible = false; const sp = uSplit.value; uSplit.value = -1;
      renderer.render(scene, camera);
      const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height; c.getContext("2d")!.drawImage(canvas, 0, 0);
      tool.group.visible = vis; rings.visible = true; uSplit.value = sp; wake(); return c;
    },
    look(dx, dy) { turn(dx, dy); wake(); },
    running(v) { if (v === running) return; running = v; if (v) wake(); else { cancelAnimationFrame(raf); raf = 0; } },
    resize() { size(); if (!raf) { aimCamera(); renderer.render(scene, camera); } wake(); },
    dispose() {
      running = false; demo = 0; cancelAnimationFrame(raf); listeners.forEach(([t, f]) => canvas.removeEventListener(t, f as EventListener));
      gltf.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
      disposeLight(shell); disposeLight(propsLight); env?.dispose(); trash.forEach((t) => t.dispose()); renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
