import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { clamp } from "@/lib/motion-math";

/**
 * V10 hero: five Luxses pails on a stepped plinth, a pyramid with the flagship on the top step.
 * One pail model (GLB exported from the Blender V7 scene) is cloned five times; each clone wears its own
 * pack's original artwork, wrapped by production/blender/scripts/make_luxses_labels.py, is widened to that
 * pack's proportions and takes its lid colour. Each pail turns to keep its face towards the visitor.
 * A warm spot light ("the lighthouse") follows the pointer and throws a pool of light and a
 * moving contact shadow on the floor; an amber rim light draws the silhouette.
 * setProgress(0..1) is driven by the hero's scroll pin: the lids lift one after another from the top step
 * down (and close again scrolling back), the camera moves in. On arrival each lid lifts once in turn, a hello.
 * The render loop runs only while the canvas is on screen and the tab is visible.
 */
export type PackScene = {
  setProgress(p: number): void;
  setPointer(x: number, y: number): void;
  setMode(mode: Mode): void;
  dispose(): void;
};

export type Mode = "dark" | "light";
export type PyramidPack = { id: string; label: string; widen: number; lid: string };
type Opts = { url: string; packs: PyramidPack[]; side: 1 | -1; mode: Mode; onReady(): void; onError(e: unknown): void };

/**
 * A close formation in depth, like an arrowhead: the flagship in front on a round dais, two just behind it
 * (a third of each hidden by the one in front) on the first riser, two more behind those on the second.
 * Left to right: x, y (what it stands on), z, its size, and the order its lid opens in.
 */
const STEP = 0.1;
const DAIS = 0.035;
const PLACES = [
  { x: -0.56, y: STEP * 2, z: -0.34, size: 0.94, order: 2 },
  { x: -0.3, y: STEP, z: -0.02, size: 1, order: 1 },
  { x: 0, y: DAIS, z: 0.3, size: 1.1, order: 0 },
  { x: 0.3, y: STEP, z: -0.02, size: 1, order: 1 },
  { x: 0.56, y: STEP * 2, z: -0.34, size: 0.94, order: 2 },
];

/** Per-theme stage: dark is a lamp in a black room, light is the same lamp in a sunlit one. */
const LOOK = {
  dark: { bg: "#0B0A09", floor: "#16130f", sky: "#f3ede3", ground: "#0b0a09", hemi: 0.06, env: 0.28, key: 42, rim: 3.2, exposure: 0.9 },
  light: { bg: "#F3EEE6", floor: "#E2D8CA", sky: "#fff8ee", ground: "#d8cfc2", hemi: 1.1, env: 0.6, key: 22, rim: 1.4, exposure: 0.86 },
} as const;

const ease = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const LID_Y = 0.39;

export function createPackScene(canvas: HTMLCanvasElement, opts: Opts): PackScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  // Sharp print: render above the screen's own pixels (1.5x on ordinary screens, 2x on dense ones), and step
  // down by itself, quickly, if the device cannot hold the frame rate (see frame()).
  const dpr = window.devicePixelRatio || 1;
  const minRatio = Math.min(dpr, 1);
  let ratio = Math.min(2, Math.max(1.5, dpr));
  renderer.setPixelRatio(ratio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // neutral keeps the pack colours and the print's contrast as printed (ACES flattened and shifted them)
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const BG = new THREE.Color(LOOK.dark.bg);
  const fog = new THREE.Fog(BG, 5, 11);
  scene.fog = fog;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.28;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 30);

  // ---- lights
  const key = new THREE.SpotLight("#FFE7C2", 0, 10, 0.62, 0.8, 1.2);
  key.position.set(0.9, 3, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.radius = 6;
  scene.add(key, key.target);

  const rim = new THREE.DirectionalLight("#E9A23B", 0);
  rim.position.set(-1.6, 1.4, -2.2);
  scene.add(rim);
  const fill = new THREE.HemisphereLight(LOOK.dark.sky, LOOK.dark.ground, LOOK.dark.hemi);
  scene.add(fill);

  // ---- floor: dark, lit only where the spot lands; fog melts its edges into the page
  // radial alpha: the floor exists only near the pack, then dissolves into the page
  const fade = document.createElement("canvas");
  fade.width = fade.height = 256;
  const g2 = fade.getContext("2d")!;
  const grad = g2.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "#fff"); grad.addColorStop(0.45, "#999"); grad.addColorStop(1, "#000");
  g2.fillStyle = grad; g2.fillRect(0, 0, 256, 256);
  const alphaMap = new THREE.CanvasTexture(fade);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 96),
    new THREE.MeshStandardMaterial({ color: "#16130f", roughness: 0.78, metalness: 0.0, transparent: true, alphaMap, envMapIntensity: 0.15 }),
  );
  const floorMat = floor.material as THREE.MeshStandardMaterial;
  let look: (typeof LOOK)[Mode] = LOOK.dark;
  function applyMode(m: Mode) {
    look = LOOK[m];
    BG.set(look.bg);
    floorMat.color.set(look.floor);
    fill.color.set(look.sky); fill.groundColor.set(look.ground); fill.intensity = look.hemi;
    scene.environmentIntensity = look.env;
    renderer.toneMappingExposure = look.exposure;
  }
  applyMode(opts.mode);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const rig = new THREE.Group();
  scene.add(rig);

  // ---- the stand: two dark lacquer risers behind, a round dais in front, a gold line along every front edge
  const lacquer = new THREE.MeshStandardMaterial({ color: "#15110d", roughness: 0.34, metalness: 0.2 });
  const gold = new THREE.MeshBasicMaterial({ color: "#E9A23B" });
  const BACK = -0.62;
  for (const [w, top, front] of [[1.62, STEP, 0.16], [1.62, STEP * 2, -0.17]] as const) {
    const depth = front - BACK;
    const block = new THREE.Mesh(new THREE.BoxGeometry(w, STEP, depth), lacquer);
    block.position.set(0, top - STEP / 2, BACK + depth / 2);
    block.castShadow = true; block.receiveShadow = true;
    const line = new THREE.Mesh(new THREE.BoxGeometry(w, 0.004, 0.004), gold);
    line.position.set(0, top - 0.002, front);
    rig.add(block, line);
  }
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.27, DAIS, 72), lacquer);
  dais.position.set(0, DAIS / 2, 0.3);
  dais.castShadow = true; dais.receiveShadow = true;
  const daisRim = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.0025, 8, 96), gold);
  daisRim.rotation.x = Math.PI / 2;
  daisRim.position.set(0, DAIS - 0.002, 0.3);
  rig.add(dais, daisRim);

  type Pail = { root: THREE.Object3D; lid: THREE.Object3D | null; order: number; base: THREE.Vector3 };
  const pails: Pail[] = [];

  // ---- state
  let progress = 0, shownProgress = 0;
  const pointer = new THREE.Vector2(0.35, 0.2), shownPointer = new THREE.Vector2(0.35, 0.2);
  let lightIn = 0;          // 0 → 1 once the model is ready: "the light comes on"
  let visible = true, raf = 0, disposed = false, ready = false;
  let last = performance.now(), elapsed = 0, readyAt = 0;

  const loader = new THREE.TextureLoader();
  const labelTex = (url: string) => new Promise<THREE.Texture>((res, rej) => loader.load(url, (t) => {
    t.flipY = false; // glTF texture convention: the first row is the label's top
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    t.minFilter = THREE.LinearMipmapLinearFilter;
    res(t);
  }, undefined, rej));

  Promise.all([
    new Promise<import("three/addons/loaders/GLTFLoader.js").GLTF>((res, rej) => new GLTFLoader().load(opts.url, res, undefined, rej)),
    Promise.all(opts.packs.map((p) => labelTex(p.label))),
  ]).then(async ([gltf, labels]) => {
    if (disposed) return;
    const model = gltf.scene.getObjectByName("Pack") ?? gltf.scene;
    const batch = new THREE.Group();   // built and compiled off-stage, then put on the stage in one go
    opts.packs.slice(0, PLACES.length).forEach((p, i) => {
      const place = PLACES[i];
      const pack = model.clone(true);
      const plastic = new THREE.Color(p.lid);
      pack.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        m.receiveShadow = true;
        const mat = (m.material as THREE.MeshPhysicalMaterial).clone();
        if (m.name === "Label") {
          mat.map = labels[i];
          // read the label from a sharper mip level than the GPU would pick: small print stays crisp
          mat.onBeforeCompile = (sh) => {
            sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>",
              THREE.ShaderChunk.map_fragment.replace("texture2D( map, vMapUv )", "texture2D( map, vMapUv, -0.75 )"));
          };
          mat.customProgramCacheKey = () => "label-sharp";
          mat.needsUpdate = true;
        }
        else if (m.name !== "Bail" && m.name !== "Paint" && "color" in mat) mat.color.copy(plastic);
        m.material = mat;
      });
      const holder = new THREE.Group();
      holder.add(pack);
      holder.scale.set(place.size * p.widen, place.size, place.size * p.widen);
      holder.position.set(place.x, place.y, place.z);
      batch.add(holder);
      pails.push({ root: holder, lid: pack.getObjectByName("Lid") ?? null, order: place.order, base: holder.position.clone() });
    });
    // the original model's own textures are not shown: free them
    model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const mat = m.material as THREE.MeshPhysicalMaterial; mat.map?.dispose(); } });
    // upload one label per frame and compile the shaders off the main thread where the GPU allows, so the
    // page never freezes while the pails arrive (a single 1.3 s stall held up the splash and the first scroll)
    for (const t of labels) { renderer.initTexture(t); await new Promise((r) => requestAnimationFrame(r)); if (disposed) return; }
    await renderer.compileAsync(batch, camera, scene);
    if (disposed) return;
    rig.add(...batch.children);
    ready = true;
    readyAt = elapsed;
    resize();
    opts.onReady();
  }).catch((e) => { if (!disposed) opts.onError(e); });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Push the pack towards the visual "end" side on wide screens so the headline has room.
    const wide = w / h > 1.15;
    // the group spans ~1.6 m: step back until it fits the width it is given (half the screen when wide)
    const vf = THREE.MathUtils.degToRad(camera.fov) / 2;
    const hf = Math.atan(Math.tan(vf) * camera.aspect);
    fit = Math.max(0.62 / Math.tan(vf), (wide ? 0.86 : 0.84) / Math.tan(hf) / (wide ? 0.52 : 0.94)) + 0.3;
    const shift = wide ? opts.side * w * 0.2 : 0;
    fog.near = fit + 0.6; fog.far = fit + 6;
    camera.setViewOffset(w, h, shift, wide ? 0 : -h * 0.06, w, h);
    camera.updateProjectionMatrix();
  }

  let fit = 4.2;
  const slow: number[] = [];
  let strikes = 0;
  function frame() {
    raf = 0;
    if (disposed || !visible || document.hidden) return;
    const now = performance.now();
    const raw = now - last;
    const dt = Math.min(raw / 1000, 0.05);
    // from 2 s after the pails arrive (start-up work elsewhere on the page is over): every 12 frames, if two
    // windows in a row average under 30 fps (slow frames count fully), step the resolution down
    if (ratio > minRatio && ready && elapsed - readyAt > 2) {
      slow.push(raw);
      if (slow.length === 12) {
        strikes = slow.reduce((a, b) => a + b, 0) / 12 > 34 ? strikes + 1 : 0;
        if (strikes === 2) { strikes = 0; ratio = Math.max(minRatio, ratio - 0.5); renderer.setPixelRatio(ratio); resize(); }
        slow.length = 0;
      }
    }
    last = now; elapsed += dt;
    const t = elapsed;
    const k = 1 - Math.pow(0.0015, dt);       // frame-rate independent smoothing
    shownProgress += (progress - shownProgress) * k;
    shownPointer.lerp(pointer, 1 - Math.pow(0.02, dt));
    if (ready) lightIn = Math.min(1, lightIn + dt / 1.6);
    const li = ease(lightIn);
    const p = shownProgress;

    // camera: a slow push-in and lift as the visitor scrolls
    const dist = fit * (1.05 - ease(p) * 0.08);
    camera.position.set(Math.sin(p * 0.5) * 0.25 + shownPointer.x * 0.12, 0.62 + ease(p) * 0.4, dist);
    camera.lookAt(0, 0.3 + ease(p) * 0.05, 0);

    // the group sways a little with the pointer; each pail keeps its face towards the visitor
    rig.rotation.y = Math.sin(t * 0.3) * 0.03 + shownPointer.x * 0.08;
    for (const [i, pl] of pails.entries()) {
      pl.root.position.y = pl.base.y + Math.sin(t * 0.8 + i) * 0.003;
      const local = rig.worldToLocal(camera.position.clone());
      pl.root.rotation.y = Math.atan2(local.x - pl.base.x, local.z - pl.base.z) * 0.85;
      if (!pl.lid) continue;
      // scroll: top step first, then down the steps; arrival: one lift each, in turn
      const lp = ease((p - 0.08 - pl.order * 0.12) / 0.45);
      const since = elapsed - readyAt - 0.9 - i * 0.18;
      const hello = ready && since > 0 && since < 0.9 ? Math.sin((since / 0.9) * Math.PI) * 0.35 : 0;
      const k2 = Math.max(lp, hello);
      pl.lid.position.y = LID_Y + k2 * 0.17;
      pl.lid.position.z = -k2 * 0.05;
      pl.lid.rotation.x = -k2 * 0.55;
    }

    // the lighthouse: key light follows the pointer and swings over the stage
    key.position.set(shownPointer.x * 1.8, 2.8 + shownPointer.y * 0.5, 2.4 - shownPointer.y * 0.4);
    key.target.position.set(shownPointer.x * 0.35, 0.15, 0);
    key.intensity = look.key * li;
    rim.intensity = look.rim * li;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && !disposed) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); });
  io.observe(canvas);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const onVis = () => { if (!document.hidden) kick(); };
  document.addEventListener("visibilitychange", onVis);
  const onLost = (e: Event) => { e.preventDefault(); opts.onError(new Error("webglcontextlost")); };
  canvas.addEventListener("webglcontextlost", onLost);
  resize();
  kick();

  return {
    setProgress(v) { progress = clamp(v, 0, 1); kick(); },
    setPointer(x, y) { pointer.set(clamp(x, -1, 1), clamp(y, -1, 1)); kick(); },
    setMode(m) { applyMode(m); kick(); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) {
            for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
            mat.dispose();
          }
        }
      });
      envTex.dispose(); pmrem.dispose(); alphaMap.dispose();
      renderer.dispose();
    },
  };
}
