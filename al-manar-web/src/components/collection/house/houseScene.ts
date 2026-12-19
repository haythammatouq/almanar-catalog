import * as THREE from "three";
import { paintTone } from "./tone";
import { asset } from "@/lib/asset";
import { createMix, disposeLight, lit, loadLight, loadModel, setTime, type Patch } from "./light";
import * as TEX from "./tex";
import { createTool, type ToolKind } from "./walk/tools";

/**
 * The villa on its plot: a Blender model with baked light (light.ts) that turns under a drag and goes from
 * morning to night with one slider. Every paintable part is a "surface group" (one shared material) the
 * visitor can tap. go(part) flies the camera there (it rides with the house, and a drag orbits a little);
 * go(null) returns to the whole house; enter() opens the front door and flies in (WalkIn.tsx takes over).
 *
 * Every group draws two finishes, A (now) and B (next), and a sweep that lays B over A along one axis like a
 * roller pass. sweep(part, finish, ms) animates it while the tool rides the edge. All finishes are illustrative.
 * The render loop runs only while running(true) and the tab is visible.
 */
export type PartId = "inside" | "prep" | "feature" | "facade" | "roof" | "door" | "metal";
/** The parts painted on this model; the rooms are painted by hand inside (walk/). */
export type OutPart = Exclude<PartId, "inside" | "prep">;
export type Finish = { color: string; rough: number; metal: number; crack: number; rust: number };
export type Tool = "roller" | "brush" | "knife" | "none";
export type HouseScene = {
  go(part: OutPart | null): void;
  set(part: OutPart, f: Finish): void;
  sweep(part: OutPart, f: Finish, ms: number, tool: Tool): Promise<void>;
  stop(): void;
  time(t: number): void;
  enter(): Promise<void>;
  hover(x: number, y: number): PartId | null;
  pick(x: number, y: number): PartId | null;
  drag(dx: number, dy: number): void;
  running(on: boolean): void;
  resize(): void;
  dispose(): void;
};

type U = { value: unknown };
type V3 = [number, number, number];
type Group = { mat: THREE.MeshStandardMaterial; u: Record<string, U> };
const ALL: OutPart[] = ["facade", "feature", "roof", "door", "metal"];

/** Where the camera stands for each part, in the model's metres (the street side faces +z). */
const VIEWS: Record<OutPart, { pos: V3; at: V3 }> = {
  facade: { pos: [-9.5, 4.2, 15.5], at: [-0.6, 2.7, -0.5] },
  roof: { pos: [-9.5, 14.5, 7.5], at: [-1.0, 6.2, -3.2] },
  feature: { pos: [-3.6, 1.7, 4.3], at: [-1.2, 1.75, 0.2] },
  door: { pos: [-0.75, 1.5, 3.3], at: [-1.35, 1.2, 0] },
  metal: { pos: [-3.5, 1.3, 9.4], at: [-1.3, 0.55, 5.1] },
};
/** The line each sweep runs along (x0..x1), and the plane its tool moves on. */
const SWEEP: Record<OutPart, { x: [number, number]; o: V3; v: V3; n: V3; y: [number, number]; big: number }> = {
  facade: { x: [-7.4, 6.8], o: [0, 0, 0.32], v: [0, 1, 0], n: [0, 0, 1], y: [0.5, 3.0], big: 2.6 },
  roof: { x: [-7.3, 6.7], o: [0, 6.67, 0], v: [0, 0, -1], n: [0, 1, 0], y: [1.6, 5.1], big: 2.6 },
  feature: { x: [-2.8, 0.2], o: [0, 0, 0.41], v: [0, 1, 0], n: [0, 0, 1], y: [0.4, 2.9], big: 1.3 },
  door: { x: [-1.9, -0.8], o: [0, 0, 0.2], v: [0, 1, 0], n: [0, 0, 1], y: [0.3, 2.0], big: 1 },
  metal: { x: [-2.35, -0.35], o: [0, 0, 5.15], v: [0, 1, 0], n: [0, 0, 1], y: [-0.2, 1.0], big: 1.2 },
};
/** Everything that is not painted: colour, sheen, texture. */
const LOOKS: Record<string, { c: string; r: number; m?: number; wood?: boolean; glow?: number; turf?: boolean; two?: boolean }> = {
  slab: { c: "#e9e3d8", r: 0.8 }, room_glow: { c: "#cfb890", r: 1, glow: 1.15 }, frame_dark: { c: "#2b2825", r: 0.42, m: 0.5 }, brass: { c: "#c79a58", r: 0.25, m: 1 }, cedar: { c: "#a06c44", r: 0.55, wood: true },
  grass: { c: "#ffffff", r: 1, turf: true, two: true }, pave: { c: "#d6cdbd", r: 0.88 }, gravel: { c: "#b9ae9c", r: 1 }, lamp: { c: "#ffe9c6", r: 0.8, glow: 3 }, curtain: { c: "#e4dac9", r: 0.95, glow: 0.5, two: true }, white: { c: "#efede7", r: 0.45 },
  bark: { c: "#6b5a45", r: 0.95 }, leaf: { c: "#76845a", r: 0.6, two: true }, cypress: { c: "#40543a", r: 0.75, two: true }, lavender: { c: "#8574ad", r: 0.9, two: true }, pot: { c: "#bf9069", r: 0.75 }, fabric_cream: { c: "#e6ddcf", r: 0.95 },
  plinth: { c: "#15110d", r: 0.3 }, gold: { c: "#d0a256", r: 0.25, m: 1 }, solar: { c: "#16233a", r: 0.08 }, mortar: { c: "#a39681", r: 1 }, blue: { c: "#3d6f93", r: 0.5 },
};
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export async function createHouse(canvas: HTMLCanvasElement, opts: { initial: Record<PartId, Finish>; calm: boolean; time: number }): Promise<HouseScene> {
  const { calm } = opts;
  const narrow = matchMedia("(max-width: 899px), (pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, narrow ? 1.75 : 2));
  paintTone(renderer);
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { trash.push(x); return x; };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const [gltf, light] = await Promise.all([loadModel("exterior.glb"), loadLight("exterior", narrow, Math.min(8, renderer.capabilities.getMaxAnisotropy()))])
    .catch((e) => { renderer.dispose(); throw e; });

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 120), mix = createMix();
  // the plot turns about its own middle
  const table = new THREE.Group(), house = new THREE.Group();
  house.position.set(0.3, 0.42, 1.7); table.add(house); house.add(gltf.scene); scene.add(table);

  /* --- textures */
  // one per step, so the page can scroll between them
  const step = async <X,>(make: () => X) => { const x = make(); await tick(); return x; };
  const T = { wear: await step(() => keep(TEX.wear())), plaster: await step(() => keep(TEX.plaster())), rust: await step(() => keep(TEX.rust())) };
  const grain = await step(() => keep(TEX.grain())), turf = await step(() => keep(TEX.turf()));

  /* --- the painted parts */
  const houseInv = { value: new THREE.Matrix4() };
  const groups = {} as Record<OutPart, Group>;
  const BUMP = "vec3 bump3(vec3 n, vec3 wn, vec3 t, float k) { vec3 U = abs(wn.y) > 0.7 ? vec3(1, 0, 0) : normalize(cross(vec3(0, 1, 0), wn)); vec3 V = cross(wn, U); vec2 d = (t.xy * 2.0 - 1.0) * k; return normalize(n + (viewMatrix * vec4(U * d.x + V * d.y, 0.0)).xyz); }";
  const painted = (part: OutPart): Group => {
    const f = opts.initial[part], s = SWEEP[part];
    const u: Record<string, U> = {
      uHouseInv: houseInv, uWear: { value: T.wear }, uRustT: { value: T.rust }, uRel: { value: T.plaster }, uGrain: { value: grain }, uP: { value: 0 }, uX: { value: new THREE.Vector2(s.x[0], 1 / (s.x[1] - s.x[0])) },
    };
    for (const k of ["A", "B"]) Object.assign(u, { [`u${k}Col`]: { value: new THREE.Color(f.color) }, [`u${k}Rough`]: { value: f.rough }, [`u${k}Metal`]: { value: f.metal }, [`u${k}Crack`]: { value: f.crack }, [`u${k}Rust`]: { value: f.rust } });
    const mat = keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }));
    lit(mat, light, mix, `house-${part}`, {
      uniforms: u,
      vertexPars: "uniform mat4 uHouseInv; varying vec3 vHP; varying vec2 vM; varying vec3 vWn;",
      vertexMain: "vHP = (uHouseInv * modelMatrix * vec4(transformed, 1.0)).xyz; vM = uv; vWn = normalize(mat3(modelMatrix) * objectNormal);",
      pars: /* glsl */ `varying vec3 vHP; varying vec2 vM; varying vec3 vWn;
uniform sampler2D uWear; uniform sampler2D uRustT; uniform sampler2D uRel; uniform sampler2D uGrain; uniform float uP; uniform vec2 uX;
uniform vec3 uACol; uniform float uARough; uniform float uAMetal; uniform float uACrack; uniform float uARust;
uniform vec3 uBCol; uniform float uBRough; uniform float uBMetal; uniform float uBCrack; uniform float uBRust;
float pmM; float pmWet; ${BUMP}`,
      color: /* glsl */ `{
  float t = (vHP.x - uX.x) * uX.y;
  float edge = clamp(t, 0.0, 1.0) + sin(vHP.y * 7.0 + vHP.z * 3.0) * 0.010 + sin(vHP.y * 29.0) * 0.003;
  float p = uP * 1.16 - 0.08; pmM = smoothstep(edge - 0.010, edge + 0.010, p);
  vec3 wr = texture2D(uWear, vM / 3.4).rgb; vec3 rst = texture2D(uRustT, vM * 1.3).rgb;
  ${part === "door" ? "float gr = texture2D(uGrain, vM * vec2(1.3, 0.5)).r;" : "float gr = 1.0;"}
  float st = mix(1.0, 0.82 + 0.18 * wr.b, 1.0); vec3 stain = mix(vec3(1.0), vec3(0.84, 0.76, 0.64), wr.g);
  vec3 cA = mix(uACol, rst, uARust) * (1.0 - wr.r * uACrack * 0.75) * mix(vec3(1.0), stain * st, min(1.0, uACrack * 1.6)) * mix(1.0, gr, smoothstep(0.02, 0.1, uACrack));
  vec3 cB = mix(uBCol, rst, uBRust) * (1.0 - wr.r * uBCrack * 0.75) * mix(vec3(1.0), stain * st, min(1.0, uBCrack * 1.6)) * mix(1.0, gr, smoothstep(0.02, 0.1, uBCrack));
  pmWet = smoothstep(0.0, 0.05, p - edge) * (1.0 - smoothstep(0.08, 0.45, p - edge)) * step(0.001, uP) * step(uP, 0.999);
  diffuseColor.rgb = mix(cA, cB, pmM) * (1.0 - pmWet * 0.12);
}`,
      rough: "roughnessFactor = mix(mix(uARough, uBRough, pmM), 0.2, pmWet * 0.7);",
      metal: "metalnessFactor = mix(uAMetal, uBMetal, pmM);",
      normal: part === "facade" || part === "roof" ? "normal = bump3(normal, vWn, texture2D(uRel, vM / 1.3).xyz, 0.16);" : part === "feature" ? "normal = bump3(normal, vWn, texture2D(uRel, vM / 0.45).xyz, 0.55);" : "",
    });
    return { mat, u };
  };
  ALL.forEach((p) => { groups[p] = painted(p); });

  /* --- everything else */
  const deco = new Map<string, THREE.Material>();
  const decoMat = (name: string) => {
    const L = LOOKS[name] ?? LOOKS.slab, kind = L.turf ? "turf" : L.wood ? "wood" : L.glow ? "glow" : "plain";
    const m = keep(new THREE.MeshStandardMaterial({ color: L.c, roughness: L.r, metalness: L.m ?? 0, side: L.two ? THREE.DoubleSide : THREE.FrontSide }));
    const P: Patch = { vertexPars: "varying vec2 vM;", vertexMain: "vM = uv;", pars: "varying vec2 vM;" };
    if (kind === "turf") { P.uniforms = { uTex: { value: turf } }; P.pars += "uniform sampler2D uTex;"; P.color = "diffuseColor.rgb = texture2D(uTex, vM / 1.7).rgb * (0.8 + 0.4 * texture2D(uTex, vM / 9.0).g);"; }
    if (kind === "wood") { P.uniforms = { uTex: { value: grain } }; P.pars += "uniform sampler2D uTex;"; P.color = "diffuseColor.rgb *= texture2D(uTex, vM.yx * vec2(1.5, 0.6)).rgb;"; }
    if (kind === "glow") { P.uniforms = { uG: { value: L.glow } }; P.pars += "uniform float uG;"; P.emissive = "totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.78, 0.5) * uG * uLampsOn;"; }
    return lit(m, light, mix, `house-d-${kind}`, P);
  };
  // the pane: the room behind it by day, the sky on it at a slant
  const glass = keep(new THREE.MeshStandardMaterial({ color: 0x24343c, roughness: 0.04, transparent: true, opacity: 0.34, depthWrite: false, envMapIntensity: 1.7 }));
  const hits: THREE.Mesh[] = [];
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
    const name = (mesh.material as THREE.Material).name;
    (mesh.material as THREE.Material).dispose();
    hits.push(mesh);
    if (name === "glass") { mesh.material = glass; mesh.userData.part = "inside"; return; }
    if ((ALL as string[]).includes(name)) { mesh.material = groups[name as OutPart].mat; mesh.userData.part = name; return; }
    if (!deco.has(name)) deco.set(name, decoMat(name));
    mesh.material = deco.get(name)!;
    if (name === "room_glow" || name === "curtain") mesh.userData.part = "inside";
  });
  const leaf = gltf.scene.getObjectByName("leaf")!;
  // what the open door shows: a picture of the hall from its threshold
  const hallTex = keep(await new THREE.TextureLoader().loadAsync(asset("/media/house/hall.webp"))); hallTex.colorSpace = THREE.SRGBColorSpace;
  const hall = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.02, 2.28)), keep(new THREE.MeshBasicMaterial({ map: hallTex, color: new THREE.Color().setScalar(1.25) })));
  hall.position.set(-1.35, 1.13, -0.012); hall.visible = false; gltf.scene.add(hall);

  /* --- the sky behind it, and what the glass reflects */
  const sky = { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uGk: { value: 0 }, uNight: mix.uLampsOn, uAsp: { value: 1 } };
  const back = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), keep(new THREE.ShaderMaterial({
    uniforms: sky, depthTest: false, depthWrite: false, vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: `varying vec2 v; uniform vec3 uTop; uniform vec3 uLow; uniform vec3 uGlow; uniform float uGk; uniform float uNight; uniform float uAsp;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main() { vec3 c = mix(uLow, uTop, smoothstep(0.28, 1.0, v.y)); vec2 p = (v - vec2(0.24, 0.5)) * vec2(uAsp, 1.0); c += uGlow * uGk * 0.45 * exp(-dot(p, p) * 5.0);
 float fl = smoothstep(0.42, 0.0, v.y); c = mix(c, c * 0.34 + vec3(0.012, 0.009, 0.006), fl);
 vec2 g = floor(v * vec2(uAsp, 1.0) * 230.0); c += step(0.9975, h(g)) * h(g + 3.0) * smoothstep(0.5, 0.8, v.y) * smoothstep(0.6, 1.0, uNight) * 0.7;
 c += (h(gl_FragCoord.xy) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
  })));
  back.frustumCulled = false; back.renderOrder = -10; scene.add(back);
  const pmrem = keep(new THREE.PMREMGenerator(renderer)), skyScene = new THREE.Scene();
  skyScene.add(new THREE.Mesh(keep(new THREE.SphereGeometry(10, 24, 16)), keep(new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: sky, vertexShader: "varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 d; uniform vec3 uTop; uniform vec3 uLow; uniform vec3 uGlow; uniform float uGk; void main() { vec3 n = normalize(d); vec3 c = mix(uLow, uTop, smoothstep(0.0, 0.8, n.y)); c += uGlow * uGk * 4.0 * pow(max(dot(n, normalize(vec3(-0.5, 0.5, 0.65))), 0.0), 40.0); c = mix(c * 0.2, c, smoothstep(-0.08, 0.06, n.y)); gl_FragColor = vec4(c, 1.0); }",
  }))));
  let env: THREE.WebGLRenderTarget | null = null, envDue = 0;
  const capture = () => { const next = pmrem.fromScene(skyScene, 0, 0.1, 50); scene.environment = next.texture; env?.dispose(); env = next; };
  const applyTime = (t: number) => {
    const s = setTime(mix, t);
    sky.uTop.value.copy(s.top); sky.uLow.value.copy(s.low); sky.uGlow.value.copy(s.glow); sky.uGk.value = s.glowK;
    renderer.toneMappingExposure = 1 + 0.35 * mix.uLampsOn.value; envDue = performance.now() + 90;
  };

  /* --- the tool that rides each sweep */
  const tool = keep(createTool()); house.add(tool.group);
  const planes = Object.fromEntries(ALL.map((p) => { const s = SWEEP[p]; return [p, { o: new THREE.Vector3(...s.o), u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(...s.v), n: new THREE.Vector3(...s.n) }]; })) as Record<OutPart, { o: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3; n: THREE.Vector3 }>;

  /* --- state */
  let w = 1, h = 1, spin = 0.42, spinV = 0, mode: OutPart | null = null, orbit = 0, orbitT = 0, lift = 0, liftT = 0, lastY = 0;
  const cam = { at: new THREE.Vector3(), from: { pos: new THREE.Vector3(), at: new THREE.Vector3() }, t: 1 };
  const V = (p: V3) => new THREE.Vector3(...p), UP = new THREE.Vector3(0, 1, 0);
  const overview = () => {
    const far = 28.5 / Math.min(1, camera.aspect / 1.2), a = 0.27 + lift;
    return { pos: new THREE.Vector3(0, 2.4 + Math.sin(a) * far, Math.cos(a) * far), at: new THREE.Vector3(0, 2.5, 0) };
  };
  const target = () => {
    if (!mode) return overview();
    const at = V(VIEWS[mode].at), pos = V(VIEWS[mode].pos).sub(at).applyAxisAngle(UP, orbit);
    if (camera.aspect < 1.2) pos.multiplyScalar(Math.min(1.6, 1.2 / camera.aspect));       // square or portrait: step back to keep the part in frame
    return { pos: pos.add(at).applyMatrix4(house.matrixWorld), at: at.applyMatrix4(house.matrixWorld) };
  };
  const startFlight = () => { cam.from.pos.copy(camera.position); cam.from.at.copy(cam.at); cam.t = 0; };
  let entry: { path: THREE.CatmullRomCurve3; from: THREE.Vector3; t: number; done: () => void } | null = null;

  const setFinish = (u: Record<string, U>, k: "A" | "B", f: Finish) => {
    (u[`u${k}Col`].value as THREE.Color).set(f.color);
    u[`u${k}Rough`].value = f.rough; u[`u${k}Metal`].value = f.metal; u[`u${k}Crack`].value = f.crack; u[`u${k}Rust`].value = f.rust;
  };
  let job: { part: OutPart; b: Finish; t0: number; ms: number; tool: Tool; done: () => void } | null = null;
  const finishSweep = () => {
    if (!job) return;
    const { u } = groups[job.part], done = job.done;
    setFinish(u, "A", job.b); u.uP.value = 0; tool.hide(); job = null; done();
  };

  /* --- loop */
  let raf = 0, on = false, last = performance.now(), slow = 0;
  const frame = (now: number) => {
    raf = on ? requestAnimationFrame(frame) : 0;
    const raw = now - last, dt = Math.min(0.05, raw / 1000); last = now;
    // slow device: step the resolution down
    if (on && raw > 34 && raw < 400) { if (++slow > 45 && renderer.getPixelRatio() > 1) { slow = 0; renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() - 0.25)); renderer.setSize(w, h, false); } } else slow = Math.max(0, slow - 1);
    if (!mode && !entry) { if (!calm) spin += (0.07 + spinV) * dt; else spin += spinV * dt; spinV *= Math.pow(0.04, dt); if (Math.abs(spinV) < 0.002) spinV = 0; }
    orbit += (orbitT - orbit) * Math.min(1, dt * 6); lift += (liftT - lift) * Math.min(1, dt * 6);
    table.rotation.y = spin; table.updateMatrixWorld(true);
    houseInv.value.copy(gltf.scene.matrixWorld).invert();

    if (entry) {
      entry.t = Math.min(1, entry.t + (dt * 1000) / (calm ? 1 : 2900));
      const e = ease(entry.t), door = THREE.MathUtils.smoothstep(entry.t, 0.42, 0.74);
      leaf.rotation.y = door * 1.5; hall.visible = door > 0;
      entry.path.getPointAt(e, camera.position); camera.position.applyMatrix4(house.matrixWorld);
      cam.at.lerpVectors(entry.from, V([-1.35, 1.45, -1]).applyMatrix4(house.matrixWorld), Math.min(1, e * 1.6));
      if (entry.t >= 1) { const d = entry.done; entry = null; d(); }
    } else {
      const tg = target();
      if (cam.t < 1) {
        cam.t = Math.min(1, cam.t + (dt * 1000) / (calm ? 1 : 1500)); const e = ease(cam.t);
        camera.position.lerpVectors(cam.from.pos, tg.pos, e); cam.at.lerpVectors(cam.from.at, tg.at, e);
        camera.position.y = Math.max(camera.position.y, 0.6);
      } else { camera.position.copy(tg.pos); cam.at.copy(tg.at); }
    }
    camera.lookAt(cam.at);

    if (job) {
      const s = SWEEP[job.part], k = Math.min(1, (now - job.t0) / job.ms), p = calm ? 1 : k;
      groups[job.part].u.uP.value = p;
      if (job.tool !== "none" && !calm) {
        const x = s.x[0] + (s.x[1] - s.x[0]) * THREE.MathUtils.clamp(p * 1.16 - 0.08, 0, 1), mid = (s.y[0] + s.y[1]) / 2, y = mid + Math.sin(now / 210) * (s.y[1] - s.y[0]) * 0.5;
        const pl = planes[job.part];
        if (job.part === "roof") pl.o.y = x > -5 && x < 2.7 ? 6.67 : 3.53;      // the side roofs are a floor lower
        tool.place(job.tool as ToolKind, job.b.color, pl, x, y, 0, y - lastY, true, null, s.big); lastY = y;
      }
      if (k >= 1) finishSweep();
    }
    if (envDue && now >= envDue) { envDue = 0; capture(); }
    renderer.render(scene, camera);
  };

  const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), glowC = new THREE.Color(0xc99a4e);
  const partAt = (x: number, y: number): PartId | null => {
    nd.set((x / w) * 2 - 1, -(y / h) * 2 + 1); ray.setFromCamera(nd, camera);
    return (ray.intersectObjects(hits, false)[0]?.object.userData.part as PartId | undefined) ?? null;
  };
  let hovered: OutPart | null = null;
  const glow = (p: PartId | null) => {
    const q = p && p in groups ? (p as OutPart) : null;
    if (hovered === q) return;
    if (hovered) groups[hovered].mat.emissive.setRGB(0, 0, 0);
    hovered = q; if (q) groups[q].mat.emissive.copy(glowC).multiplyScalar(0.16);
  };
  // a finger or pointer over 200k triangles: look at most every 60 ms
  let hoverAt = 0, hoverWas: PartId | null = null;

  const api: HouseScene = {
    go(part) { glow(null); mode = part; orbitT = orbit = 0; leaf.rotation.y = 0; hall.visible = false; startFlight(); },
    set(part, f) { const { u } = groups[part]; setFinish(u, "A", f); setFinish(u, "B", f); u.uP.value = 0; },
    sweep(part, f, ms, t) {
      finishSweep();
      return new Promise<void>((done) => { setFinish(groups[part].u, "B", f); job = { part, b: f, t0: performance.now(), ms: calm ? 1 : ms * (part === "facade" || part === "roof" ? 1.35 : 1), tool: t, done }; });
    },
    stop() { finishSweep(); },
    time: applyTime,
    enter() {
      finishSweep(); glow(null); mode = null;
      return new Promise((done) => {
        house.updateMatrixWorld(true);
        const from = camera.position.clone().applyMatrix4(house.matrixWorld.clone().invert()), side = Math.sign(from.x || 1), pts = [from];
        // from behind the house, come round it first; then over the gate, up the path and through the door
        if (from.z < 4) pts.push(new THREE.Vector3(side * 15, 5, Math.min(from.z + 8, 3)), new THREE.Vector3(side * 9, 4, 11));
        pts.push(V([-1.35, 2.5, 8.4]), V([-1.35, 1.9, 4.4]), V([-1.35, 1.6, 1.6]), V([-1.35, 1.58, 0.35]));
        entry = { path: new THREE.CatmullRomCurve3(pts, false, "centripetal"), from: cam.at.clone(), t: 0, done };
        if (!on) { entry = null; done(); }
      });
    },
    hover(x, y) { if (mode || entry) { glow(null); return null; } const now = performance.now(); if (now - hoverAt < 60) return hoverWas; hoverAt = now; hoverWas = partAt(x, y); glow(hoverWas); return hoverWas; },
    pick: partAt,
    drag(dx, dy) {
      if (entry) return;
      if (!mode) { spin += dx * 0.007; spinV = dx * 0.35; liftT = THREE.MathUtils.clamp(liftT + dy * 0.003, -0.2, 0.75); }
      else orbitT = THREE.MathUtils.clamp(orbitT - dx * 0.005, -0.6, 0.6);
    },
    running(v) { if (v === on) return; on = v; if (on) { last = performance.now(); raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf); },
    resize() {
      const r = canvas.getBoundingClientRect(); w = Math.max(1, r.width); h = Math.max(1, r.height);
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); sky.uAsp.value = camera.aspect;
      if (!on) frame(performance.now());
    },
    dispose() {
      on = false; cancelAnimationFrame(raf); env?.dispose(); disposeLight(light);
      gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
      trash.forEach((t) => t.dispose()); renderer.dispose();
    },
  };

  applyTime(opts.time); capture(); envDue = 0; await tick();
  for (const t of [light.uLmSky, light.uLmSun, light.uLmLamps]) { renderer.initTexture(t.value!); await tick(); }
  const r0 = canvas.getBoundingClientRect(); camera.aspect = Math.max(1, r0.width) / Math.max(1, r0.height);
  const ov = overview(); camera.position.copy(ov.pos); cam.at.copy(ov.at); camera.lookAt(cam.at); camera.updateMatrixWorld(true);
  await renderer.compileAsync(scene, camera);
  api.resize();
  return api;
}
