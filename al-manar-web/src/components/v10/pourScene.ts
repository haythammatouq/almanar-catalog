import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { adaptiveDpr } from "@/lib/adaptive-dpr";
import { clamp } from "@/lib/motion-math";
import cam from "./officeCam.json";

/**
 * The live pour, drawn over the Blender office backdrop with the backdrop's own camera
 * (officeCam.json, written by production/blender/scripts/build_office_v10.py), so the desk in the
 * render and the desk plane here are the same surface.
 *
 * Paint is modelled as emulsion, not syrup: a thin glossy stream that leaves the lip with a little
 * forward speed and falls on a ballistic curve, thinning as it accelerates (continuity: r ~ v^-1/2),
 * with ripples travelling down it; on the desk it spreads into a low, glossy pool whose radius grows
 * with the poured volume and whose rim wanders slightly. A new colour pours a new pool over the old one.
 *
 * setProgress(0..1) comes from the section's scroll and drives the pail both ways: scrolling down tips it
 * and pours, scrolling up lifts it upright again. The paint already poured stays on the desk.
 * With reduced motion the scene is drawn once, at rest, and redrawn only when the colour changes.
 */
export type PourScene = {
  setProgress(p: number): void;
  setColor(hex: string): void;
  dispose(): void;
};
type Opts = { url: string; color: string; still: boolean; onReady(): void; onError(e: unknown): void };

const G = 9.81;
const H_FALL = 0.3;                  // lip height above the desk (m)
const V0 = 0.22;                     // speed the paint leaves the lip with (m/s), towards +x
const R_LIP = 0.0105;                // stream radius at the lip
const POOL_H = 0.0032;               // pool thickness at its centre
const Q = 0.0000105;                 // flow (m^3/s): a 0.11 m pool in about 12 s
const MAX_LAYERS = 4;
const VMAX = Q * 26;                 // the full pool at the end of the scroll
const TILT_END = 0.15;               // scroll progress at which the pail is fully tilted
const FILL_END = 0.6;                // ...and at which the pool is full
const TILT_MAX = THREE.MathUtils.degToRad(80);
const PAIL_SCALE = 0.6;              // a smaller pail than the hero's, sized for a desk
const ease = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

function paintMaterial(hex: string) {
  return new THREE.MeshPhysicalMaterial({
    color: hex, roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06,
    sheen: 0.15, sheenRoughness: 0.5, envMapIntensity: 0.9,
  });
}

/** A tube whose centreline and radius we rewrite every frame (rings x sides). */
function streamGeometry(rings: number, sides: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(rings * sides * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(rings * sides * 3), 3));
  const idx: number[] = [];
  for (let i = 0; i < rings - 1; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides;
      idx.push(a, c, b, b, c, d);
    }
  g.setIndex(idx);
  return g;
}

/** A pool: polar grid (rings x segments) with a centre vertex; heights and rim rewritten per frame. */
function poolGeometry(rings: number, segs: number) {
  const g = new THREE.BufferGeometry();
  const n = 1 + rings * segs;
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const idx: number[] = [];
  for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
  for (let i = 0; i < rings - 1; i++)
    for (let j = 0; j < segs; j++) {
      const a = 1 + i * segs + j, b = 1 + i * segs + ((j + 1) % segs), c = a + segs, d = b + segs;
      idx.push(a, b, c, b, d, c);
    }
  g.setIndex(idx);
  return g;
}

type Pool = { mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; vol: number; seed: number; born: number };

export function createPourScene(canvas: HTMLCanvasElement, opts: Opts): PourScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;        // keeps paint hue and saturation true
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.45;

  // ---- the backdrop's camera
  const camera = new THREE.PerspectiveCamera(cam.fov, cam.aspect, 0.02, 30);
  const m = new THREE.Matrix4().fromArray(cam.matrix);
  m.decompose(camera.position, camera.quaternion, new THREE.Vector3());
  camera.updateProjectionMatrix();

  const deskY = cam.deskY;
  const land = new THREE.Vector3(...(cam.land as [number, number, number]));

  // ---- light: the render's key area light (as a soft directional), sky fill, warm bounce
  const key = new THREE.DirectionalLight("#fff3e4", 2.1);
  key.position.set(...(cam.key.position as [number, number, number]));
  key.target.position.copy(land);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -0.6;
  key.shadow.camera.right = key.shadow.camera.top = 0.6;
  key.shadow.camera.near = 0.5; key.shadow.camera.far = 5;
  key.shadow.bias = -0.0005; key.shadow.radius = 5;
  scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight("#e8f0ff", "#6a4a30", 0.55));
  const back = new THREE.DirectionalLight("#f4f8ff", 1.2);           // window light from behind: rim on the pail and stream
  back.position.set(land.x + 0.3, deskY + 1.4, land.z - 2.5);
  back.target.position.copy(land);
  scene.add(back, back.target);

  // ---- desk: invisible, only receives the shadows (the wood is in the backdrop)
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.ShadowMaterial({ opacity: 0.24 }));
  desk.rotation.x = -Math.PI / 2;
  desk.position.set(land.x, deskY, land.z);
  desk.receiveShadow = true;
  scene.add(desk);

  // ---- the lip: the pail pivots about this fixed point; the stream starts here
  const lipWorld = new THREE.Vector3(land.x - 0.065, deskY + H_FALL, land.z);
  const impact = new THREE.Vector3(lipWorld.x + V0 * Math.sqrt((2 * H_FALL) / G), deskY, lipWorld.z);

  const rig = new THREE.Group();          // the pail; transform rebuilt each frame from the tilt
  scene.add(rig);
  let lipLocal = new THREE.Vector3(0.16, 0.39, 0);
  let paintInside: THREE.Mesh | null = null;

  // ---- stream
  const RINGS = 64, SIDES = 18;
  const streamGeo = streamGeometry(RINGS, SIDES);
  const streamMat = paintMaterial(opts.color);
  const stream = new THREE.Mesh(streamGeo, streamMat);
  stream.castShadow = true;
  stream.frustumCulled = false;
  scene.add(stream);

  // ---- pools
  const PR = 40, PS = 120;
  const pools: Pool[] = [];
  function addPool(hex: string, vol = 0) {
    const mat = paintMaterial(hex);
    const mesh = new THREE.Mesh(poolGeometry(PR, PS), mat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.position.copy(impact);
    mesh.position.y = deskY + 0.0004 * (pools.length + 1);
    scene.add(mesh);
    pools.push({ mesh, mat, vol, seed: Math.random() * 100, born: elapsed });
    while (pools.length > MAX_LAYERS) {
      const old = pools.shift()!;
      scene.remove(old.mesh); old.mesh.geometry.dispose(); old.mat.dispose();
    }
  }

  // ---- state
  let progress = 0, shown = 0;
  let fill = 0;                        // 0..1 how much of the poured paint is on the desk (follows scroll)
  let color = opts.color;
  let flowing = 0;                     // 0..1 how much of the stream exists (head reaches the desk at 1)
  let tail = 0;                        // 0..1 how much of the stream has detached from the lip (on stop)
  let visible = true, raf = 0, disposed = false, ready = false;
  let last = performance.now(), elapsed = 0;

  new GLTFLoader().load(opts.url, (gltf) => {
    if (disposed) return;
    const pack = gltf.scene.getObjectByName("Pack") ?? gltf.scene;
    pack.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; }
    });
    const lid = pack.getObjectByName("Lid");
    if (lid) lid.visible = false;                  // the pail is open
    const bail = pack.getObjectByName("Bail");
    if (bail) bail.visible = false;                // the handle would swing through the stream
    paintInside = (pack.getObjectByName("Paint") as THREE.Mesh) ?? null;
    if (paintInside) {
      (paintInside.material as THREE.Material).dispose();
      paintInside.material = paintMaterial(color);
    }
    // the lip on the pouring side: the top of the body at +x
    const box = new THREE.Box3().setFromObject(pack.getObjectByName("Body") ?? pack);
    lipLocal = new THREE.Vector3(box.max.x - 0.004, box.max.y - 0.006, 0);
    rig.scale.setScalar(PAIL_SCALE);
    rig.add(gltf.scene);
    addPool(color, VMAX);
    if (opts.still) { shown = progress = 0.8; flowing = 1; fill = 0.45; }
    // shaders compile in the background first; compiling them in the first frame froze the page
    void renderer.compileAsync(scene, camera).catch(() => {}).then(() => {
      if (disposed) return;
      ready = true;
      opts.onReady();
      kick();
    });
  }, undefined, (e) => { if (!disposed) opts.onError(e); });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;                          // the frame is 16:10 like the render; tolerate rounding
    camera.updateProjectionMatrix();
    kick();
  }

  const tmpQ = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1), tmpV = new THREE.Vector3();
  function placePail(theta: number) {
    // rotate about z (top towards +x), then translate so the lip stays at lipWorld
    tmpQ.setFromAxisAngle(zAxis, -theta);
    rig.quaternion.copy(tmpQ);
    tmpV.copy(lipLocal).multiplyScalar(PAIL_SCALE).applyQuaternion(tmpQ);
    rig.position.copy(lipWorld).sub(tmpV);
    // before the pour the pail rests higher and to the side, so it "lifts into" the pour
    const rest = 1 - ease(theta / TILT_MAX);
    rig.position.x -= rest * 0.05;
    rig.position.y += rest * 0.02;
    if (paintInside) paintInside.visible = theta < 0.5;
  }

  const ringPos = new THREE.Vector3(), tan = new THREE.Vector3(), nA = new THREE.Vector3(), nB = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  function updateStream(t: number) {
    const pos = streamGeo.attributes.position.array as Float32Array;
    const nor = streamGeo.attributes.normal.array as Float32Array;
    const tf = Math.sqrt((2 * H_FALL) / G);
    const s0 = tail, s1 = flowing;                 // visible part of the fall, in fall-time fractions
    const visibleStream = s1 > s0 + 0.002;
    stream.visible = visibleStream;
    if (!visibleStream) return;
    for (let i = 0; i < RINGS; i++) {
      const s = s0 + (s1 - s0) * (i / (RINGS - 1));
      const ti = s * tf;
      const vy = G * ti, v = Math.hypot(V0, vy);
      // centreline: ballistic, with a slow sideways sway
      ringPos.set(lipWorld.x + V0 * ti + Math.sin(t * 2.1 + s * 6) * 0.0012 * s, lipWorld.y - 0.5 * G * ti * ti, lipWorld.z + Math.sin(t * 1.7 + s * 5) * 0.0009 * s);
      tan.set(V0, -vy, 0).normalize();
      // continuity thins the stream as it speeds up; ripples run down it; it flares into the pool
      let r = R_LIP * Math.sqrt(V0 / v) * (1 + 0.07 * Math.sin(42 * s - t * 16) + 0.04 * Math.sin(97 * s - t * 27));
      if (s > 0.9) r *= 1 + Math.pow((s - 0.9) / 0.1, 2) * 1.6;
      if (i === 0 && tail > 0) r *= 0.4;              // the detached tail is rounded off
      if (i === RINGS - 1 && flowing < 1) r *= 0.5;   // the falling head
      nA.crossVectors(tan, up).normalize();
      nB.crossVectors(nA, tan).normalize();
      for (let j = 0; j < SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        // a ribbon near the lip (paint leaves a rim as a sheet), round lower down
        const flat = 1 + 0.9 * Math.max(0, 1 - s * 6);
        const nx = nA.x * ca * flat + nB.x * sa, ny = nA.y * ca * flat + nB.y * sa, nz = nA.z * ca * flat + nB.z * sa;
        const k = (i * SIDES + j) * 3;
        pos[k] = ringPos.x + nx * r; pos[k + 1] = ringPos.y + ny * r; pos[k + 2] = ringPos.z + nz * r;
        const l = Math.hypot(nx, ny, nz) || 1;
        nor[k] = nx / l; nor[k + 1] = ny / l; nor[k + 2] = nz / l;
      }
    }
    streamGeo.attributes.position.needsUpdate = true;
    streamGeo.attributes.normal.needsUpdate = true;
  }

  function updatePool(p: Pool, t: number, isTop: boolean) {
    const g = p.mesh.geometry;
    const pos = g.attributes.position.array as Float32Array;
    const vol = p.vol * fill;           // the first pour spreads with the scroll
    p.mesh.visible = vol > 1e-9;
    if (!p.mesh.visible) return;
    const R = Math.sqrt(vol / (Math.PI * POOL_H * 0.75)) || 0.0001;
    const H = POOL_H * Math.min(1, R / 0.02);           // a young pool is thinner
    pos[0] = 0; pos[1] = H; pos[2] = 0;
    const coil = isTop && flowing > 0.98 && tail === 0;
    for (let i = 0; i < PR; i++) {
      const rho = (i + 1) / PR;
      for (let j = 0; j < PS; j++) {
        const a = (j / PS) * Math.PI * 2;
        // the rim wanders: low-order lobes fixed per pool plus a slow creep
        const lobe = 1 + 0.06 * Math.sin(3 * a + p.seed) + 0.035 * Math.sin(5 * a + p.seed * 1.7) + 0.02 * Math.sin(8 * a + p.seed * 2.3 + t * 0.15);
        const rr = R * rho * lobe;
        // flat top, rounded meniscus at the rim
        let y = H * Math.sqrt(Math.max(0, 1 - Math.pow(rho, 10)));
        if (coil) {
          const d = rr / 0.016;                          // the stream lands and coils: a soft rising mound with a ring
          y += 0.0022 * Math.exp(-d * d) * (1 + 0.25 * Math.sin(t * 9)) + 0.0005 * Math.exp(-Math.pow(d - 2.2 - ((t * 0.8) % 1.5), 2) * 4);
        }
        const k = (1 + i * PS + j) * 3;
        pos[k] = Math.cos(a) * rr; pos[k + 1] = y; pos[k + 2] = Math.sin(a) * rr;
      }
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  }

  const sharp = adaptiveDpr(() => renderer.getPixelRatio(), (r) => renderer.setPixelRatio(r));
  function frame() {
    raf = 0;
    if (disposed || !visible || document.hidden || !ready) return;
    const now = performance.now();
    if (!opts.still) sharp.tick(now);
    const dt = opts.still ? 0 : Math.min((now - last) / 1000, 0.05);
    last = now; elapsed += dt;
    const t = elapsed;
    shown += (progress - shown) * (opts.still ? 1 : 1 - Math.pow(0.002, dt));

    // the scroll drives the pail both ways: down tips it and pours, up lifts it upright
    const theta = TILT_MAX * ease(shown / TILT_END);
    placePail(theta);

    // pouring once the pail is past ~85% of its tilt
    const pouring = theta > TILT_MAX * 0.85;
    const tf = Math.sqrt((2 * H_FALL) / G);
    if (!opts.still) {
      if (pouring) {
        if (tail > 0) { tail = 0; flowing = 0; }     // a fresh stream after a stop
        flowing = Math.min(1, flowing + dt / tf);
      } else if (flowing > 0) {
        tail = Math.min(flowing, tail + dt / tf);     // the stream detaches and falls
        if (tail >= flowing) { flowing = 0; tail = 0; }
      }
      const target = shown <= TILT_END ? 0 : clamp((shown - TILT_END) / (FILL_END - TILT_END), 0, 1);
      // the pool grows once the stream has landed, at a pouring pace, and stays on the desk when the pail lifts
      if (target > fill && flowing >= 1 && tail === 0) fill = Math.min(target, fill + dt / 1.4);
      // a newer colour layer keeps pouring over the old ones while the pail pours
      const top = pools[pools.length - 1];
      if (top && pools.length > 1 && pouring && flowing >= 1) top.vol = Math.min(top.vol + (VMAX / 4) * dt, VMAX * 0.85);
    }
    updateStream(t);
    pools.forEach((p, i) => updatePool(p, t, i === pools.length - 1));

    renderer.render(scene, camera);
    if (!opts.still) raf = requestAnimationFrame(frame);
  }
  function kick() {
    if (disposed) return;
    if (opts.still) { if (!raf) raf = requestAnimationFrame(frame); return; }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); });
  io.observe(canvas);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const onVis = () => { if (!document.hidden) kick(); };
  document.addEventListener("visibilitychange", onVis);
  const onLost = (e: Event) => { e.preventDefault(); opts.onError(new Error("webglcontextlost")); };
  canvas.addEventListener("webglcontextlost", onLost);
  resize();

  return {
    setProgress(v) { progress = clamp(v, 0, 1); kick(); },
    setColor(hex) {
      if (hex === color) return;
      color = hex;
      streamMat.color.set(hex);
      if (paintInside) (paintInside.material as THREE.MeshPhysicalMaterial).color.set(hex);
      // a new pool of the new colour starts where the stream lands; with nothing pouring the top pool changes colour
      const pouringNow = flowing >= 1 && tail === 0;
      if (opts.still) addPool(hex, VMAX * 0.7);
      else if (pouringNow && fill > 0.02) addPool(hex);
      else if (fill <= 0.02) pools.forEach((pl) => pl.mat.color.set(hex));   // nothing on the desk yet
      else pools[pools.length - 1].mat.color.set(hex);
      kick();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mt of mats) {
            for (const v of Object.values(mt)) if (v instanceof THREE.Texture) v.dispose();
            mt.dispose();
          }
        }
      });
      envTex.dispose(); pmrem.dispose();
      renderer.dispose();
    },
  };
}
