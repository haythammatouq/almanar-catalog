import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { clamp } from "@/lib/motion-math";

/**
 * V10 hero: the paint pack (GLB exported from the Blender V7 scene) on a dark stage.
 * A warm spot light ("the lighthouse") follows the pointer and throws a pool of light and a
 * moving contact shadow on the floor; an amber rim light draws the silhouette.
 * setProgress(0..1) is driven by the hero's scroll pin: the pack turns, the lid lifts, the camera moves in.
 * The render loop runs only while the canvas is on screen and the tab is visible.
 */
export type PackScene = {
  setProgress(p: number): void;
  setPointer(x: number, y: number): void;
  setMode(mode: Mode): void;
  dispose(): void;
};

export type Mode = "dark" | "light";
type Opts = { url: string; side: 1 | -1; mode: Mode; onReady(): void; onError(e: unknown): void };

/** Per-theme stage: dark is a lamp in a black room, light is the same lamp in a sunlit one. */
const LOOK = {
  dark: { bg: "#0B0A09", floor: "#16130f", sky: "#f3ede3", ground: "#0b0a09", hemi: 0.06, env: 0.28, key: 42, rim: 3.2, exposure: 1.05 },
  light: { bg: "#F3EEE6", floor: "#E2D8CA", sky: "#fff8ee", ground: "#d8cfc2", hemi: 1.1, env: 0.6, key: 22, rim: 1.4, exposure: 1.0 },
} as const;

const ease = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const LID_Y = 0.39;

export function createPackScene(canvas: HTMLCanvasElement, opts: Opts): PackScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const BG = new THREE.Color(LOOK.dark.bg);
  scene.fog = new THREE.Fog(BG, 2.4, 6.5);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.28;

  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 20);

  // ---- lights
  const key = new THREE.SpotLight("#FFE7C2", 0, 7, 0.42, 0.85, 1.4);
  key.position.set(0.9, 2.4, 1.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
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
    new THREE.CircleGeometry(2.2, 96),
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
  let lid: THREE.Object3D | null = null;

  // ---- state
  let progress = 0, shownProgress = 0;
  const pointer = new THREE.Vector2(0.35, 0.2), shownPointer = new THREE.Vector2(0.35, 0.2);
  let lightIn = 0;          // 0 → 1 once the model is ready: "the light comes on"
  let visible = true, raf = 0, disposed = false, ready = false;
  let last = performance.now(), elapsed = 0;

  new GLTFLoader().load(opts.url, (gltf) => {
    if (disposed) return;
    const pack = gltf.scene.getObjectByName("Pack") ?? gltf.scene;
    pack.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        const mat = m.material as THREE.MeshPhysicalMaterial;
        if (mat.map) mat.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      }
    });
    lid = pack.getObjectByName("Lid") ?? null;
    rig.add(gltf.scene);
    ready = true;
    resize();
    opts.onReady();
  }, undefined, (e) => { if (!disposed) opts.onError(e); });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Push the pack towards the visual "end" side on wide screens so the headline has room.
    const wide = w / h > 1.15;
    const shift = wide ? opts.side * w * 0.2 : 0;
    camera.setViewOffset(w, h, shift, wide ? 0 : -h * 0.06, w, h);
    camera.updateProjectionMatrix();
  }

  function frame() {
    raf = 0;
    if (disposed || !visible || document.hidden) return;
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now; elapsed += dt;
    const t = elapsed;
    const k = 1 - Math.pow(0.0015, dt);       // frame-rate independent smoothing
    shownProgress += (progress - shownProgress) * k;
    shownPointer.lerp(pointer, 1 - Math.pow(0.02, dt));
    if (ready) lightIn = Math.min(1, lightIn + dt / 1.6);
    const li = ease(lightIn);
    const p = shownProgress;

    // camera: a slow push-in and lift as the visitor scrolls
    const dist = 1.95 - ease(p) * 0.2;
    camera.position.set(Math.sin(p * 0.5) * 0.18, 0.5 + ease(p) * 0.45, dist);
    camera.lookAt(0, 0.21 + ease(p) * 0.1, 0);

    // pack: idle sway + pointer parallax + scroll turn
    // the reference label only covers the front, so the pack never turns more than ~45 degrees
    rig.rotation.y = Math.sin(t * 0.35) * 0.06 + shownPointer.x * 0.18 - ease(p) * 0.55;
    rig.position.y = Math.sin(t * 0.8) * 0.004;

    if (lid) {
      const lp = ease((p - 0.15) / 0.6);
      lid.position.y = LID_Y + lp * 0.17;
      lid.position.z = -lp * 0.05;
      lid.rotation.x = -lp * 0.55;
    }

    // the lighthouse: key light follows the pointer and swings over the stage
    key.position.set(shownPointer.x * 1.6, 2.2 + shownPointer.y * 0.5, 1.3 - shownPointer.y * 0.4);
    key.target.position.set(shownPointer.x * 0.25, 0.1, 0);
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
