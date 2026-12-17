import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/**
 * The paint lab: a modern villa on a turntable, built from code (no downloaded models). In the overview it
 * spins slowly and turns under a drag; every paintable part is a "surface group" (one shared material) the
 * visitor can click. go(part) flies the camera to that part (it then rides with the house, and a drag orbits a
 * little); go(null) returns to the whole house.
 *
 * Every surface group draws two finishes, A (now) and B (next), and a sweep that lays B over A across the
 * group like a roller pass (house-space axis, a slightly wavy edge). A finish is a colour, roughness,
 * metalness, how much of the crack pattern shows and how much rust. sweep(part, finish, ms) animates it while a
 * tool (roller, brush or knife) rides the edge. All finishes are illustrative.
 * The render loop runs only while running(true) and the tab is visible.
 */
export type PartId = "inside" | "prep" | "feature" | "facade" | "roof" | "door" | "metal";
export type Finish = { color: string; rough: number; metal: number; crack: number; rust: number };
export type Tool = "roller" | "brush" | "knife" | "none";
export type HouseScene = {
  go(part: PartId | null): void;
  set(part: PartId, f: Finish): void;
  sweep(part: PartId, f: Finish, ms: number, tool: Tool): Promise<void>;
  stop(): void;
  hover(x: number, y: number): PartId | null;
  pick(x: number, y: number): PartId | null;
  drag(dx: number, dy: number): void;
  running(on: boolean): void;
  resize(): void;
  dispose(): void;
};

type U = { value: unknown };
type Group = {
  mat: THREE.MeshStandardMaterial;
  u: Record<string, U>;
  a: Finish;
  axis: { o: THREE.Vector3; d: THREE.Vector3; len: number };
  tool: { from: THREE.Vector3; to: THREE.Vector3; up: THREE.Vector3; face: THREE.Vector3 };
};

const ALL: PartId[] = ["inside", "prep", "feature", "facade", "roof", "door", "metal"];

/** Where the camera stands for each part, in house space (the front of the house faces +z). */
const VIEWS: Record<PartId, { pos: [number, number, number]; at: [number, number, number] }> = {
  inside: { pos: [2.35, 1.75, 5.3], at: [1.7, 1.45, -1.4] },
  prep: { pos: [2.85, 1.6, 2.6], at: [0.2, 1.45, -0.2] },
  facade: { pos: [-8.6, 4.4, 12.6], at: [-0.8, 2.9, 0.4] },
  roof: { pos: [-5.2, 11.4, 6.4], at: [-1.1, 6.1, -0.6] },
  feature: { pos: [-0.6, 1.9, 8.6], at: [-1.0, 1.2, 3.4] },
  door: { pos: [-0.7, 1.75, 4.4], at: [-1.75, 1.45, 2.3] },
  metal: { pos: [1.6, 2.9, 9.4], at: [-0.8, 1.5, 4.2] },
};

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/* ------------------------------------------------------------ procedural textures */
function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, srgb = false) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function rnd(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

/** Branching hairline cracks (red channel = crack). */
const crackTex = () => canvasTex(512, (g, s) => {
  g.fillStyle = "#000"; g.fillRect(0, 0, s, s);
  const r = rnd(7);
  g.strokeStyle = "#fff"; g.lineCap = "round";
  const walk = (x: number, y: number, a: number, n: number, w: number) => {
    g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < n; i++) {
      a += (r() - 0.5) * 0.9; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y);
      if (r() < 0.07 && w > 0.8) { g.stroke(); walk(x, y, a + (r() < 0.5 ? 0.9 : -0.9), n / 2.4, w * 0.6); g.beginPath(); g.moveTo(x, y); g.lineWidth = w; }
    }
    g.stroke();
  };
  for (let k = 0; k < 7; k++) walk(r() * s, r() * s, r() * Math.PI * 2, 26 + r() * 20, 2.2 + r() * 1.4);
  // stains: soft blots
  for (let k = 0; k < 14; k++) {
    const x = r() * s, y = r() * s, rad = 20 + r() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(255,255,255,0.18)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
});

/** Rust: orange-brown blotches with dark pits. */
const rustTex = () => canvasTex(256, (g, s) => {
  const r = rnd(3);
  g.fillStyle = "#6b3a1f"; g.fillRect(0, 0, s, s);
  for (let k = 0; k < 900; k++) {
    const x = r() * s, y = r() * s, rad = 2 + r() * 14;
    const c = r() < 0.5 ? `rgba(${150 + r() * 60},${70 + r() * 40},${20 + r() * 20},0.5)` : `rgba(${40 + r() * 30},${22 + r() * 14},${12},0.5)`;
    g.fillStyle = c; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  }
}, true);

/** Local limestone: ashlar blocks with mortar joints. */
const stoneTex = () => canvasTex(512, (g, s) => {
  const r = rnd(11);
  g.fillStyle = "#b7a88f"; g.fillRect(0, 0, s, s);
  const rows = 6, h = s / rows;
  for (let j = 0; j < rows; j++) {
    let x = j % 2 ? -h * 0.8 : 0;
    while (x < s) {
      const w = h * (1.3 + r() * 1.1);
      const t = 205 + r() * 30;
      g.fillStyle = `rgb(${t},${t - 10 - r() * 8},${t - 32 - r() * 10})`;
      g.fillRect(x + 3, j * h + 3, w - 6, h - 6);
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(90,70,40,${r() * 0.08})`; g.fillRect(x + r() * w, j * h + r() * h, 2 + r() * 6, 2 + r() * 4); }
      x += w;
    }
  }
}, true);

/** Wood grain for the door. */
const woodTex = () => canvasTex(256, (g, s) => {
  const r = rnd(5);
  g.fillStyle = "#c9a37a"; g.fillRect(0, 0, s, s);
  for (let k = 0; k < 120; k++) {
    g.strokeStyle = `rgba(${90 + r() * 40},${55 + r() * 25},${30},${0.12 + r() * 0.2})`; g.lineWidth = 1 + r() * 2.5;
    const x = r() * s; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 20, s / 3, x + (r() - 0.5) * 20, (2 * s) / 3, x + (r() - 0.5) * 10, s); g.stroke();
  }
}, true);

/* ------------------------------------------------------------ the paintable material */
function paintable(shared: { houseInv: U; crack: U; rust: U }, a: Finish, map: THREE.Texture | null, uvScale: [number, number]): { mat: THREE.MeshStandardMaterial; u: Record<string, U> } {
  const u: Record<string, U> = {
    uHouseInv: shared.houseInv, uCrack: shared.crack, uRust: shared.rust,
    uACol: { value: new THREE.Color(a.color) }, uARough: { value: a.rough }, uAMetal: { value: a.metal }, uACrack: { value: a.crack }, uARust: { value: a.rust },
    uBCol: { value: new THREE.Color(a.color) }, uBRough: { value: a.rough }, uBMetal: { value: a.metal }, uBCrack: { value: a.crack }, uBRust: { value: a.rust },
    uP: { value: 0 }, uO: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3(1, 0, 0) }, uUv: { value: new THREE.Vector2(...uvScale) },
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, map });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform mat4 uHouseInv; varying vec3 vHP; varying vec2 vPUv;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvHP = (uHouseInv * modelMatrix * vec4(transformed, 1.0)).xyz; vPUv = uv;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vHP; varying vec2 vPUv;
uniform sampler2D uCrack; uniform sampler2D uRust; uniform vec2 uUv;
uniform vec3 uACol; uniform float uARough; uniform float uAMetal; uniform float uACrack; uniform float uARust;
uniform vec3 uBCol; uniform float uBRough; uniform float uBMetal; uniform float uBCrack; uniform float uBRust;
uniform float uP; uniform vec3 uO; uniform vec3 uD;
float pmM;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
{
  float t = dot(vHP - uO, uD);
  float edge = t + sin(vHP.y * 9.0 + vHP.z * 4.0) * 0.012 + sin(vHP.y * 31.0) * 0.004;
  float p = uP * 1.12 - 0.05;
  pmM = smoothstep(edge - 0.012, edge + 0.012, p);
  vec2 tuv = vPUv * uUv;
  float crk = texture2D(uCrack, tuv).r;
  vec3 rst = texture2D(uRust, tuv * 1.7).rgb;
  vec3 cA = mix(uACol, rst, uARust) * (1.0 - crk * uACrack * 0.8);
  vec3 cB = mix(uBCol, rst, uBRust) * (1.0 - crk * uBCrack * 0.8);
  // the wet band just behind the edge is a little darker and shinier
  float wet = smoothstep(0.0, 0.06, p - edge) * (1.0 - smoothstep(0.06, 0.2, p - edge)) * step(0.001, uP) * step(uP, 0.999);
  diffuseColor.rgb *= mix(cA, cB, pmM) * (1.0 - wet * 0.12);
}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(uARough, uBRough, pmM);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(uAMetal, uBMetal, pmM);");
  };
  return { mat, u };
}

function setFinish(u: Record<string, U>, k: "A" | "B", f: Finish) {
  (u[`u${k}Col`].value as THREE.Color).set(f.color);
  u[`u${k}Rough`].value = f.rough; u[`u${k}Metal`].value = f.metal; u[`u${k}Crack`].value = f.crack; u[`u${k}Rust`].value = f.rust;
}

/* ------------------------------------------------------------ the scene */
export function createHouse(canvas: HTMLCanvasElement, opts: { initial: Record<PartId, Finish>; calm: boolean }): HouseScene {
  const narrow = matchMedia("(max-width: 899px)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, narrow ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);

  // light: warm low sun, cool sky
  scene.add(new THREE.HemisphereLight(0xdfe8f2, 0x3a2f24, 0.9));
  const sun = new THREE.DirectionalLight(0xffe2b8, 2.6);
  sun.position.set(-7, 12, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(narrow ? 1024 : 2048, narrow ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun);

  // turntable (spins) and the house on it
  const table = new THREE.Group();
  scene.add(table);
  const house = new THREE.Group();
  table.add(house);

  const shared = { houseInv: { value: new THREE.Matrix4() } as U, crack: { value: crackTex() } as U, rust: { value: rustTex() } as U };
  const textures: THREE.Texture[] = [shared.crack.value as THREE.Texture, shared.rust.value as THREE.Texture];
  const stone = stoneTex(); const wood = woodTex(); textures.push(stone, wood);

  const groups = {} as Record<PartId, Group>;
  const meshesOf = {} as Record<PartId, THREE.Mesh[]>;
  const make = (part: PartId, map: THREE.Texture | null, uv: [number, number]) => {
    const { mat, u } = paintable(shared, opts.initial[part], map, uv);
    groups[part] = { mat, u, a: { ...opts.initial[part] }, axis: { o: new THREE.Vector3(), d: new THREE.Vector3(1, 0, 0), len: 1 }, tool: { from: new THREE.Vector3(), to: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), face: new THREE.Vector3(0, 0, 1) } };
    meshesOf[part] = [];
  };
  ALL.forEach((p) => make(p, p === "feature" ? stone : p === "door" ? wood : null, p === "roof" ? [1.6, 1.6] : p === "feature" ? [1, 1] : [1.2, 1.2]));

  const plain = (color: number, rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const M = {
    slab: plain(0xe9e4da, 0.85), floor: plain(0x8a6a4c, 0.55), grass: plain(0x4f5a39, 1), path: plain(0xcfc4b2, 0.9),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9fb4bf, roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.55, envMapIntensity: 1.4 }),
    sofa: plain(0xe3dccf, 0.95), cushion: plain(0xa3593d, 0.95), wood: plain(0x6b4b33, 0.6), brass: plain(0xc99a4e, 0.3, 1),
    tank: plain(0xf2f0ea, 0.5), plinth: plain(0x15110d, 0.35), gold: plain(0xc99a4e, 0.25, 1), rug: plain(0xcfc4b2, 1), dark: plain(0x2a2622, 0.6),
    leaf: plain(0x5f6b45, 0.7), pot: plain(0xb59b78, 0.7),
  };
  const ownMats = Object.values(M);

  const geos: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number], part?: PartId, parent: THREE.Object3D = house, rotY = 0) => {
    geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos); m.rotation.y = rotY;
    m.castShadow = true; m.receiveShadow = true;
    if (part) { m.userData.part = part; meshesOf[part].push(m); }
    parent.add(m);
    return m;
  };
  /** A box from two corners, in house space. */
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, mat: THREE.Material, part?: PartId) =>
    add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], part);
  /** A wall in the x–y plane (z0..z1 thick) with rectangular openings, cut into boxes. */
  const wallX = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, holes: [number, number, number, number][], mat: THREE.Material, part?: PartId) => {
    const xs = [...new Set([x0, x1, ...holes.flatMap(([a, b]) => [a, b])])].sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) {
      const [a, b] = [xs[i], xs[i + 1]];
      const hs = holes.filter(([h0, h1]) => h0 <= a && h1 >= b).sort((p, q) => p[2] - q[2]);
      let y = y0;
      for (const [, , hy0, hy1] of hs) { if (hy0 > y) box(a, y, z0, b, hy0, z1, mat, part); y = hy1; }
      if (y < y1) box(a, y, z0, b, y1, z1, mat, part);
    }
  };
  /** A flat panel facing +z (or turned), used for paintable inner faces. */
  const panel = (w: number, h: number, pos: [number, number, number], rotY: number, part: PartId) => {
    const m = add(new THREE.PlaneGeometry(w, h), groups[part].mat, pos, part, house, rotY);
    m.castShadow = false;
    return m;
  };

  /* --- ground: a lacquer turntable with a gold rim, lawn, a path */
  add(new THREE.CylinderGeometry(6.4, 6.5, 0.36, 96), M.plinth, [0, -0.18, 0], undefined, table);
  const rim = add(new THREE.TorusGeometry(6.45, 0.035, 8, 160), M.gold, [0, 0, 0], undefined, table);
  rim.rotation.x = Math.PI / 2;
  const lawn = add(new THREE.CylinderGeometry(6.3, 6.3, 0.04, 96), M.grass, [0, 0.02, 0]);
  lawn.castShadow = false;
  box(-1.75, 0.04, 2.4, -0.45, 0.06, 4.7, M.path);

  /* --- ground floor: a cutaway living room on the right (open to the front) */
  const G = 3.0, T = 0.2;
  const facade = groups.facade.mat;
  box(-3.2, 0, -2.4, 3.2, G, -2.2, facade, "facade");                 // back
  box(-3.2, 0, -2.2, -3.0, G, 2.4, facade, "facade");                  // left side
  box(3.0, 0, -2.2, 3.2, G, 2.4, facade, "facade");                    // right side
  box(0.0, 0, -2.2, T, G, 2.4, facade, "facade");                      // partition
  // front wall of the left half: the door (x -1.6..-0.6) and a window (x -2.9..-2.0)
  wallX(-3.2, 0.2, 0, G, 2.2, 2.4, [[-1.6, -0.6, 0, 2.25], [-2.9, -2.0, 1.0, 2.3], [-0.5, 0.2, 0, G]], facade, "facade");
  // a strip of local stone beside the door (the decorative surface)
  box(-0.5, 0, 2.2, 0.2, G, 2.45, groups.feature.mat, "feature");
  // slab, floor
  box(-3.3, G, -2.5, 3.3, G + 0.2, 2.5, M.slab);
  box(T, 0.04, -2.2, 3.0, 0.08, 2.4, M.floor);
  // the paintable inner faces
  panel(2.8, G - 0.08, [1.6, G / 2 + 0.04, -2.19], 0, "inside");
  panel(4.6, G - 0.08, [2.99, G / 2 + 0.04, 0.1], -Math.PI / 2, "inside");
  panel(4.6, G - 0.08, [T + 0.01, G / 2 + 0.04, 0.1], Math.PI / 2, "prep");
  // furniture
  box(0.9, 0.08, -2.05, 2.6, 0.5, -1.25, M.sofa); box(0.9, 0.5, -2.1, 2.6, 0.95, -1.85, M.sofa);
  box(0.75, 0.08, -2.1, 0.95, 0.7, -1.25, M.sofa); box(2.55, 0.08, -2.1, 2.75, 0.7, -1.25, M.sofa);
  box(2.0, 0.5, -1.95, 2.45, 0.85, -1.75, M.cushion);
  box(0.8, 0.081, -1.1, 2.7, 0.09, 0.6, M.rug);
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 48), M.wood, [1.75, 0.42, -0.5]);
  add(new THREE.CylinderGeometry(0.1, 0.14, 0.36, 24), M.wood, [1.75, 0.21, -0.5]);
  add(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 8), M.brass, [2.75, 0.83, -1.6]);
  add(new THREE.CylinderGeometry(0.14, 0.2, 0.26, 32, 1, true), plain(0xfff1d8, 0.9), [2.75, 1.62, -1.6]);
  const lamp = new THREE.PointLight(0xffd7a0, 2.2, 5, 1.6); lamp.position.set(2.75, 1.55, -1.6); house.add(lamp);
  add(new THREE.CylinderGeometry(0.16, 0.12, 0.4, 24), M.pot, [0.55, 0.28, -1.9]);
  add(new THREE.SphereGeometry(0.32, 16, 12), M.leaf, [0.55, 0.78, -1.9]);
  box(1.25, 1.35, -2.18, 2.15, 2.0, -2.14, M.wood);                    // a frame
  box(1.3, 1.4, -2.17, 2.1, 1.95, -2.135, plain(0xe8e0d0, 0.9));

  /* --- door and windows (gloss on wood) */
  const doorMat = groups.door.mat;
  box(-1.55, 0.02, 2.27, -0.65, 2.2, 2.33, doorMat, "door");
  add(new THREE.SphereGeometry(0.04, 12, 8), M.brass, [-0.78, 1.1, 2.36]);
  const winFrame = (x0: number, x1: number, y0: number, y1: number, z: number) => {
    const f = 0.07;
    box(x0, y0, z, x1, y0 + f, z + 0.08, doorMat, "door"); box(x0, y1 - f, z, x1, y1, z + 0.08, doorMat, "door");
    box(x0, y0, z, x0 + f, y1, z + 0.08, doorMat, "door"); box(x1 - f, y0, z, x1, y1, z + 0.08, doorMat, "door");
    box((x0 + x1) / 2 - 0.025, y0, z, (x0 + x1) / 2 + 0.025, y1, z + 0.06, doorMat, "door");
    box(x0, y0 - 0.06, z, x1, y0, z + 0.22, M.slab);
    box(x0 + f, y0 + f, z + 0.03, x1 - f, y1 - f, z + 0.04, M.glass).castShadow = false;
  };
  winFrame(-2.9, -2.0, 1.0, 2.3, 2.24);

  /* --- upper floor */
  const U0 = G + 0.2, U1 = U0 + 2.7;
  box(-3.2, U0, -2.4, 1.0, U1, -2.2, facade, "facade");
  box(-3.2, U0, -2.2, -3.0, U1, 1.2, facade, "facade");
  box(0.8, U0, -2.2, 1.0, U1, 1.2, facade, "facade");
  wallX(-3.2, 1.0, U0, U1, 1.0, 1.2, [[-2.6, -0.4, U0 + 0.7, U0 + 2.2]], facade, "facade");
  winFrame(-2.6, -0.4, U0 + 0.7, U0 + 2.2, 1.04);
  box(-3.3, U1, -2.5, 1.1, U1 + 0.2, 1.3, M.slab);
  // the roof surface and its parapet
  const roof = add(new THREE.PlaneGeometry(4.2, 3.6), groups.roof.mat, [-1.1, U1 + 0.205, -0.6], "roof");
  roof.rotation.x = -Math.PI / 2; roof.castShadow = false;
  box(-3.3, U1 + 0.2, -2.5, 1.1, U1 + 0.5, -2.35, facade, "facade"); box(-3.3, U1 + 0.2, 1.15, 1.1, U1 + 0.5, 1.3, facade, "facade");
  box(-3.3, U1 + 0.2, -2.35, -3.15, U1 + 0.5, 1.15, facade, "facade"); box(0.95, U1 + 0.2, -2.35, 1.1, U1 + 0.5, 1.15, facade, "facade");
  // a water tank on legs, as on so many roofs here
  const tank = add(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 32), M.tank, [-2.4, U1 + 1.0, -1.6]); tank.rotation.z = Math.PI / 2;
  for (const dx of [-0.25, 0.25]) box(-2.4 + dx - 0.03, U1 + 0.2, -1.63, -2.4 + dx + 0.03, U1 + 0.6, -1.57, M.dark);

  /* --- balcony railing on the ground-floor roof, and the iron gate */
  const metal = groups.metal.mat;
  const rail = (x0: number, x1: number, z: number, y: number, h: number) => {
    box(x0, y + h - 0.05, z - 0.03, x1, y + h, z + 0.03, metal, "metal");
    box(x0, y + 0.08, z - 0.02, x1, y + 0.12, z + 0.02, metal, "metal");
    for (let x = x0; x <= x1 + 1e-6; x += 0.13) box(x - 0.012, y + 0.08, z - 0.012, x + 0.012, y + h, z + 0.012, metal, "metal");
  };
  rail(1.15, 3.25, 2.42, G + 0.2, 1.0);
  rail(-2.0, -0.2, 4.62, 0.04, 1.5);
  for (const x of [-1.55, -0.65]) add(new THREE.TorusGeometry(0.16, 0.014, 8, 32), metal, [x, 1.0, 4.62], "metal");
  // boundary wall and stone pillars
  box(-4.1, 0, 4.5, -2.5, 1.0, 4.74, facade, "facade");
  box(0.3, 0, 4.5, 4.1, 1.0, 4.74, facade, "facade");
  box(-2.5, 0, 4.42, -2.0, 1.75, 4.82, groups.feature.mat, "feature");
  box(-0.2, 0, 4.42, 0.3, 1.75, 4.82, groups.feature.mat, "feature");
  box(-2.55, 1.75, 4.37, -1.95, 1.83, 4.87, M.slab); box(-0.25, 1.75, 4.37, 0.35, 1.83, 4.87, M.slab);

  /* --- sweep axes and tool paths, in house space */
  house.updateMatrixWorld(true);
  const bounds = (part: PartId) => {
    const b = new THREE.Box3();
    for (const m of meshesOf[part]) b.expandByObject(m);
    return b;
  };
  const setAxis = (part: PartId, axis: "x" | "z", reverse: boolean, tool: [THREE.Vector3, THREE.Vector3], face: THREE.Vector3) => {
    const b = bounds(part); const g = groups[part];
    const lo = b.min[axis], hi = b.max[axis], len = hi - lo;
    const o = new THREE.Vector3(); o[axis] = reverse ? hi : lo;
    const d = new THREE.Vector3(); d[axis] = (reverse ? -1 : 1) / len;
    g.axis = { o, d, len };
    (g.u.uO.value as THREE.Vector3).copy(o); (g.u.uD.value as THREE.Vector3).copy(d);
    g.tool.from.copy(tool[0]); g.tool.to.copy(tool[1]); g.tool.face.copy(face);
  };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // sweeps run right to left as seen by the visitor, with the tool along the wall the camera looks at
  setAxis("inside", "x", true, [V(2.95, 1.5, -2.05), V(0.25, 1.5, -2.05)], V(0, 0, 1));
  setAxis("prep", "z", true, [V(0.35, 1.5, 2.3), V(0.35, 1.5, -2.1)], V(1, 0, 0));
  setAxis("facade", "x", false, [V(-3.3, 2.0, 2.55), V(0.2, 2.0, 2.55)], V(0, 0, 1));
  setAxis("roof", "x", false, [V(-3.1, U1 + 0.32, -0.6), V(0.9, U1 + 0.32, -0.6)], V(0, 1, 0));
  setAxis("feature", "x", false, [V(-2.5, 1.0, 4.95), V(0.3, 1.0, 4.95)], V(0, 0, 1));
  setAxis("door", "x", false, [V(-2.9, 1.5, 2.5), V(-0.65, 1.5, 2.5)], V(0, 0, 1));
  setAxis("metal", "x", false, [V(-2.0, 0.9, 4.78), V(3.25, 0.9, 4.78)], V(0, 0, 1));

  /* --- tools */
  const toolMat = plain(0xffffff, 0.6);
  const handleMat = plain(0x2a2622, 0.5);
  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number], parent: THREE.Object3D, rot?: [number, number, number]) => {
    geos.push(geo); const m = new THREE.Mesh(geo, mat); m.position.set(...pos); if (rot) m.rotation.set(...rot); m.castShadow = true; parent.add(m); return m;
  };
  const tools: Record<Exclude<Tool, "none">, THREE.Group> = { roller: new THREE.Group(), brush: new THREE.Group(), knife: new THREE.Group() };
  mk(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 24), toolMat, [0, 0, 0], tools.roller, [0, 0, Math.PI / 2]);
  mk(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), M.brass, [0.22, -0.25, 0.02], tools.roller);
  mk(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 12), handleMat, [0.22, -0.7, 0.06], tools.roller);
  mk(new THREE.BoxGeometry(0.16, 0.12, 0.04), toolMat, [0, 0, 0], tools.brush);
  mk(new THREE.BoxGeometry(0.18, 0.08, 0.06), M.brass, [0, -0.1, 0], tools.brush);
  mk(new THREE.CylinderGeometry(0.022, 0.03, 0.34, 12), M.wood, [0, -0.3, 0.02], tools.brush);
  mk(new THREE.BoxGeometry(0.26, 0.16, 0.01), plain(0xd9dde0, 0.25, 1), [0, 0, 0], tools.knife);
  mk(new THREE.BoxGeometry(0.06, 0.24, 0.05), handleMat, [0, -0.2, 0.03], tools.knife);
  for (const t of Object.values(tools)) { t.visible = false; house.add(t); }
  const wetMat = toolMat;

  /* --- state */
  let w = 1, h = 1;
  let spin = 0.55, spinV = 0;
  let mode: PartId | null = null;
  let orbit = 0, orbitT = 0, lift = 0;
  const cam = { pos: new THREE.Vector3(), at: new THREE.Vector3(), from: { pos: new THREE.Vector3(), at: new THREE.Vector3() }, t: 1, dur: 1400 };
  const overview = () => {
    const far = (narrow ? 16.5 : 15.5) / Math.min(1, camera.aspect / 1.25);
    return { pos: V(0, 6.6 + lift * 3, far), at: V(0, 2.4, 0) };
  };
  const target = () => {
    if (!mode) return overview();
    const v = VIEWS[mode];
    const at = V(...v.at); const pos = V(...v.pos).sub(at).applyAxisAngle(V(0, 1, 0), orbit).add(at);
    if (camera.aspect < 1.25) pos.sub(at).multiplyScalar(Math.min(1.7, 1.3 / camera.aspect)).add(at);  // square or portrait: step back to keep the part in frame
    house.updateMatrixWorld(true);
    return { pos: pos.applyMatrix4(house.matrixWorld), at: at.applyMatrix4(house.matrixWorld) };
  };
  const startFlight = () => { cam.from.pos.copy(camera.position); cam.from.at.copy(cam.at); cam.t = 0; };

  let sweepJob: { part: PartId; b: Finish; t0: number; ms: number; tool: Tool; done: () => void } | null = null;
  const finishSweep = () => {
    if (!sweepJob) return;
    const g = groups[sweepJob.part];
    setFinish(g.u, "A", sweepJob.b); g.a = { ...sweepJob.b }; g.u.uP.value = 0;
    for (const t of Object.values(tools)) t.visible = false;
    const done = sweepJob.done; sweepJob = null; done();
  };

  /* --- loop */
  let raf = 0, on = false, last = performance.now();
  const ray = new THREE.Raycaster();
  const hoverGlow = new THREE.Color(0xc99a4e);
  let hovered: PartId | null = null;

  const frame = (now: number) => {
    raf = on ? requestAnimationFrame(frame) : 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!mode) {
      if (!opts.calm) spin += (0.12 + spinV) * dt;
      spinV *= Math.pow(0.04, dt);
      if (Math.abs(spinV) < 0.002) spinV = 0;
      if (opts.calm) { spin += spinV * dt; }
    } else {
      orbit += (orbitT - orbit) * Math.min(1, dt * 6);
    }
    table.rotation.y = spin;
    table.updateMatrixWorld(true);
    (shared.houseInv.value as THREE.Matrix4).copy(house.matrixWorld).invert();

    const tg = target();
    if (cam.t < 1) {
      cam.t = Math.min(1, cam.t + (dt * 1000) / (opts.calm ? 1 : cam.dur));
      const e = ease(cam.t);
      camera.position.lerpVectors(cam.from.pos, tg.pos, e);
      cam.at.lerpVectors(cam.from.at, tg.at, e);
    } else { camera.position.copy(tg.pos); cam.at.copy(tg.at); }
    camera.lookAt(cam.at);

    if (sweepJob) {
      const g = groups[sweepJob.part];
      const k = Math.min(1, (now - sweepJob.t0) / sweepJob.ms);
      const p = opts.calm ? 1 : k;
      g.u.uP.value = p;
      if (sweepJob.tool !== "none") {
        const tool = tools[sweepJob.tool];
        tool.visible = !opts.calm;
        const edge = p * 1.12 - 0.05;
        tool.position.lerpVectors(g.tool.from, g.tool.to, Math.max(0, Math.min(1, edge)));
        tool.position.addScaledVector(g.tool.face, 0.09);
        if (g.tool.face.y > 0.5) { tool.rotation.set(-Math.PI / 2, 0, 0); tool.position.z += Math.sin(now / 160) * 0.5; }
        else { tool.position.y += Math.sin(now / 170) * 0.55; tool.rotation.set(0, Math.atan2(g.tool.face.x, g.tool.face.z), sweepJob.tool === "roller" ? 0 : -0.3); }
      }
      if (k >= 1) finishSweep();
    }
    renderer.render(scene, camera);
  };

  const ndc = (x: number, y: number) => new THREE.Vector2((x / w) * 2 - 1, -(y / h) * 2 + 1);
  const partAt = (x: number, y: number): PartId | null => {
    ray.setFromCamera(ndc(x, y), camera);
    const hit = ray.intersectObjects(house.children, false).find((i) => i.object.visible);
    return (hit?.object.userData.part as PartId | undefined) ?? null;
  };
  const glow = (p: PartId | null) => {
    if (hovered === p) return;
    if (hovered) groups[hovered].mat.emissive.setRGB(0, 0, 0);
    hovered = p;
    if (p) groups[p].mat.emissive.copy(hoverGlow).multiplyScalar(0.22);
  };

  const api: HouseScene = {
    go(part) {
      glow(null);
      mode = part; orbit = orbitT = 0;
      startFlight();
    },
    set(part, f) { const g = groups[part]; setFinish(g.u, "A", f); setFinish(g.u, "B", f); g.a = { ...f }; g.u.uP.value = 0; },
    sweep(part, f, ms, tool) {
      finishSweep();
      return new Promise<void>((resolve) => {
        const g = groups[part];
        setFinish(g.u, "B", f);
        if (tool !== "none") (wetMat.color as THREE.Color).set(f.color);
        sweepJob = { part, b: f, t0: performance.now(), ms: opts.calm ? 1 : ms, tool, done: resolve };
      });
    },
    stop() { finishSweep(); },
    hover(x, y) { if (mode) { glow(null); return null; } const p = partAt(x, y); glow(p); return p; },
    pick(x, y) { return partAt(x, y); },
    drag(dx, dy) {
      if (!mode) { spin += dx * 0.008; spinV = dx * 0.4; lift = Math.max(-0.3, Math.min(0.6, lift + dy * 0.004)); }
      else { orbitT = Math.max(-0.7, Math.min(0.7, orbitT + dx * 0.005)); }
    },
    running(v) {
      if (v === on) return;
      on = v;
      if (on) { last = performance.now(); raf = requestAnimationFrame(frame); }
      else cancelAnimationFrame(raf);
    },
    resize() {
      const r = canvas.getBoundingClientRect();
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = camera.aspect < 1 ? 46 : 38;
      camera.updateProjectionMatrix();
      if (!on) frame(performance.now());
    },
    dispose() {
      on = false; cancelAnimationFrame(raf);
      geos.forEach((g) => g.dispose());
      ownMats.forEach((m) => m.dispose());
      Object.values(groups).forEach((g) => g.mat.dispose());
      [toolMat, handleMat].forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      env.dispose(); pmrem.dispose(); renderer.dispose();
    },
  };

  // first frame: overview
  api.resize();
  const ov = overview();
  camera.position.copy(ov.pos); cam.at.copy(ov.at);
  return api;
}
