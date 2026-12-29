import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { adaptiveDpr } from "@/lib/adaptive-dpr";

/**
 * The Al Manar warehouse, two ways of seeing the same packs:
 *  - the aisle: one long aisle with a bay of shelving per brand on alternating sides, each with as many
 *    shelves as its packs need, a hanging lamp, a wash of the brand colour and a sign that turns to face
 *    the visitor. setProgress(0..1) walks it.
 *  - the stage: setFocus({ ids, title }) puts a single shelf unit straight in front of the visitor with
 *    just those packs (a brand, a size, or both); setFocus(null) returns to the aisle.
 * Packs are their original artwork, always turned to face the visitor, in true colours (unlit, not
 * tone-mapped), at their relative scale. The aisle uses the 480 px artwork; the stage, seen close, 1200 px. pick() finds the pack under the pointer.
 * The render loop runs only while running(true) and the tab is visible.
 */
export type WarePack = { id: string; brand: string; image: string; large: string; box: { x: number; y: number; w: number; h: number }; scale: number; label: string; name: string; href: string };
export type WareBay = { brand: string; color: string; packs: WarePack[] };
export type Focus = { ids: string[]; title: string; color: string } | null;
export type WarehouseScene = {
  setProgress(p: number): void;
  setPointer(x: number, y: number): void;
  setFocus(f: Focus): void;
  pick(x: number, y: number): WarePack | null;
  hover(id: string | null): void;
  bayAt(p: number): number;
  bayProgress(i: number): number;
  running(on: boolean): void;
  resize(): void;
  dispose(): void;
};

const BAY_LEN = 4.2;   // metres of aisle per brand
const AISLE_W = 3.2;   // between the two shelf faces
const PACK_H = 0.52;   // height of a scale-1 pack (a 25 kg pail)
const GAP = 0.08;
const BOARD = 0.035;
const CLEAR = 0.2;
const STAGE_Z = 60;
const TURN = 0.36;     // shelves turned this far (rad) towards the visitor walking in
const Z0 = 2.8;        // where the walk starts: back enough to see the first shelf whole
const LEAD = 1.9;      // at a stop the visitor stands this far before the bay's middle    // the stage stands away from the aisle

type Row = { p: WarePack; w: number; h: number }[];

/** Packs split into rows, biggest at the bottom, and the factor that makes the longest row fit maxLen. */
function plan(packs: WarePack[], maxLen: number, maxRows: number) {
  const sized = [...packs].sort((a, z) => z.scale - a.scale).map((p) => {
    const h = p.scale * PACK_H;
    return { p, h, w: h * (p.box.w / p.box.h) }; // the pack images are square
  });
  const len = (r: Row) => r.reduce((t, s) => t + s.w, 0) + GAP * Math.max(0, r.length - 1);
  const total = len(sized);
  const n = Math.min(maxRows, Math.max(1, Math.ceil(total / maxLen)));
  const per = total / n;
  const rows: Row[] = [[]];
  let acc = 0;
  for (const s of sized) {
    const row = rows[rows.length - 1];
    if (row.length && acc + s.w / 2 > per && rows.length < n) { rows.push([s]); acc = s.w + GAP; continue; }
    row.push(s); acc += s.w + GAP;
  }
  const fit = Math.min(1, maxLen / Math.max(...rows.map(len)));
  return { rows, fit, len };
}

export function createWarehouse(canvas: HTMLCanvasElement, bays: WareBay[], font: string, onReady: () => void): WarehouseScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const BG = new THREE.Color("#0b0a09");
  scene.background = BG;
  const fog = new THREE.Fog(BG, 4, 15);
  scene.fog = fog;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.12;
  scene.add(new THREE.HemisphereLight("#f3ede3", "#0b0a09", 0.2));

  const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 120);
  const narrow = canvas.clientWidth < canvas.clientHeight;
  const length = bays.length * BAY_LEN + 4;
  const disposables: { dispose(): void }[] = [];
  const add = <T extends THREE.Object3D>(o: T, parent: THREE.Object3D = scene) => { parent.add(o); return o; };

  // ---- shared materials and textures
  const steel = new THREE.MeshStandardMaterial({ color: "#2a2520", roughness: 0.55, metalness: 0.6 });
  const board = new THREE.MeshStandardMaterial({ color: "#221d18", roughness: 0.65, metalness: 0.1 });
  const shadowTex = radialTexture();
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.65, color: "#000000" });
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  disposables.push(steel, board, shadowTex, shadowMat, unitPlane);
  const loader = new THREE.TextureLoader();
  const textures = new Map<string, Promise<THREE.Texture | null>>();
  const texture = (p: WarePack, hi: boolean) => {
    const url = hi ? p.large : p.image;
    if (!textures.has(url)) {
      textures.set(url, new Promise((res) => loader.load(url, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        tex.repeat.set(p.box.w, p.box.h);
        tex.offset.set(p.box.x, 1 - p.box.y - p.box.h);
        disposables.push(tex);
        res(tex);
      }, undefined, () => res(null))));
    }
    return textures.get(url)!;
  };
  const aislePacks: THREE.Mesh[] = [];
  let stagePacks: THREE.Mesh[] = [];
  const byId = new Map<string, THREE.Mesh>();
  const signs: THREE.Mesh[] = [];

  /**
   * A pack: its original artwork on a card that always turns to face the visitor (around its upright
   * axis), so the photographed pail is always seen front-on, whole and sharp, wherever you stand. Soft
   * edges (alpha-blended, not cut), true colours, a contact shadow on the board.
   */
  const packMesh = (p: WarePack, w: number, h: number, parent: THREE.Object3D, owned: { dispose(): void }[], hi: boolean) => {
    const mat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.02, toneMapped: false, depthWrite: true });
    const mesh = add(new THREE.Mesh(unitPlane, mat), parent);
    mesh.scale.set(w, h, 1);
    mesh.visible = false;
    const shadow = add(new THREE.Mesh(unitPlane, shadowMat), parent);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(w * 1.15, w * 0.55, 1);
    owned.push(mat);
    return { mesh, shadow, ready: texture(p, hi).then((t) => { if (t) { mat.map = t; mat.needsUpdate = true; } mesh.visible = true; }) };
  };

  /**
   * A shelf unit in its own frame: x runs along the shelf, +z towards the visitor, y up. Returns its size.
   * Packs stand on the front half of each board.
   */
  const unit = (parent: THREE.Group, packs: WarePack[], color: string, title: string, maxLen: number, maxRows: number, owned: { dispose(): void }[], into: THREE.Mesh[], hi = false) => {
    const { rows, fit, len } = plan(packs, maxLen, maxRows);
    const width = Math.max(1.6, Math.max(...rows.map((r) => len(r) * fit)) + 0.5);
    const tint = new THREE.Color(color);
    const boards: number[] = [];
    const ready: Promise<void>[] = [];
    let y = 0.1;
    rows.forEach((r) => {
      boards.push(y);
      const top = y + BOARD / 2;
      let x = -(len(r) * fit) / 2;
      for (const s of r) {
        const w = s.w * fit, h = s.h * fit;
        const m = packMesh(s.p, w, h, parent, owned, hi);
        const z = 0.02; // the middle of the board, so turning never touches the back panel
        m.mesh.position.set(x + w / 2, top + h / 2, z);
        m.mesh.userData = { pack: s.p, base: m.mesh.position.clone(), lift: 0, h, w };
        m.shadow.position.set(x + w / 2, top + 0.003, z);
        into.push(m.mesh);
        byId.set(s.p.id, m.mesh);
        ready.push(m.ready);
        x += w + GAP * fit;
      }
      y = top + Math.max(...r.map((s) => s.h)) * fit + CLEAR;
    });
    boards.push(y);
    const height = y;
    // back panel in the brand colour, uprights, boards with a coloured lip
    const panelMat = new THREE.MeshStandardMaterial({ color: "#13100d", emissive: tint, emissiveIntensity: 0.09, roughness: 0.9 });
    const panel = add(new THREE.Mesh(new THREE.PlaneGeometry(width, height + 0.04), panelMat), parent);
    panel.position.set(0, (height + 0.04) / 2, -0.36);
    owned.push(panel.geometry, panelMat);
    for (const dx of [-width / 2, width / 2]) {
      const up = add(new THREE.Mesh(new THREE.BoxGeometry(0.05, height + 0.04, 0.05), steel), parent);
      up.position.set(dx, (height + 0.04) / 2, 0.2);
      owned.push(up.geometry);
    }
    const lipMat = new THREE.MeshBasicMaterial({ color: tint.clone().lerp(new THREE.Color("#ffffff"), 0.3) });
    owned.push(lipMat);
    for (const by of boards) {
      const s = add(new THREE.Mesh(new THREE.BoxGeometry(width, BOARD, 0.62), board), parent);
      s.position.set(0, by, -0.06);
      const lip = add(new THREE.Mesh(new THREE.BoxGeometry(width, BOARD + 0.01, 0.012), lipMat), parent);
      lip.position.set(0, by, 0.255);
      owned.push(s.geometry, lip.geometry);
    }
    // the sign
    const signTex = signTexture(title, color, font);
    const signW = Math.min(width - 0.1, 1.5, 0.75 + height * 0.35);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false });
    const sign = add(new THREE.Mesh(new THREE.PlaneGeometry(signW, signW / 4), signMat), parent);
    sign.position.set(0, height + 0.12 + signW / 8, 0.05);
    owned.push(sign.geometry, signMat, signTex);
    return { width, height: height + 0.2 + signW / 4, sign, ready };
  };

  // ---- the aisle
  const aisle = new THREE.Group();
  scene.add(aisle);
  const floorMat = new THREE.MeshStandardMaterial({ color: "#14110e", roughness: 0.32, metalness: 0.15 });
  const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(AISLE_W + 6, length + 10), floorMat), aisle);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -length / 2 + 2;
  const guideMat = new THREE.MeshBasicMaterial({ color: "#E9A23B", transparent: true, opacity: 0.55 });
  const guide = add(new THREE.Mesh(new THREE.PlaneGeometry(0.025, length + 6), guideMat), aisle);
  guide.rotation.x = -Math.PI / 2;
  guide.position.set(0, 0.002, -length / 2 + 2);
  const ceilMat = new THREE.MeshStandardMaterial({ color: "#0d0b09", roughness: 1 });
  const ceiling = add(new THREE.Mesh(new THREE.PlaneGeometry(AISLE_W + 6, length + 10), ceilMat), aisle);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 3.6, -length / 2 + 2);
  disposables.push(floor.geometry, floorMat, guide.geometry, guideMat, ceiling.geometry, ceilMat);

  let pending = 0, warm = false, gone = false;
  const aisleReady: Promise<void>[] = [];
  bays.forEach((bay, i) => {
    const side = i % 2 === 0 ? 1 : -1; // +1 right, -1 left as you walk in
    const zc = -(i * BAY_LEN + BAY_LEN / 2);
    const g = new THREE.Group();
    // the unit's +z (its front) faces the aisle
    g.position.set(side * (AISLE_W / 2 + 0.85), 0, zc);
    g.rotation.y = -side * (Math.PI / 2 - TURN);
    aisle.add(g);
    const u = unit(g, bay.packs, bay.color, bay.brand, BAY_LEN - 0.6, 3, disposables, aislePacks);
    signs.push(u.sign);
    u.sign.visible = !narrow && canvas.clientHeight > 560;   // on a phone the name at the top of the screen says it; the sign slid behind it
    aisleReady.push(...u.ready);
    const lamp = add(new THREE.SpotLight("#FFE3B5", 24, 8, 0.8, 0.6, 1.5), aisle);
    lamp.position.set(-side * 0.5, 3.25, zc);
    lamp.target.position.set(side * AISLE_W / 2, 0.9, zc);
    aisle.add(lamp.target);
    const shadeMat = new THREE.MeshStandardMaterial({ color: "#1a1612", metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide });
    const shade = add(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.2, 32, 1, true), shadeMat), aisle);
    shade.position.set(-side * 0.5, 3.3, zc);
    const bulbMat = new THREE.MeshBasicMaterial({ color: "#FFE3B5" });
    const bulb = add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 16), bulbMat), aisle);
    bulb.position.set(-side * 0.5, 3.2, zc);
    disposables.push(shade.geometry, shadeMat, bulb.geometry, bulbMat);
    const wash = add(new THREE.PointLight(new THREE.Color(bay.color), 1.4, 3.2, 1.6), aisle);
    wash.position.set(side * (AISLE_W / 2), 1.4, zc);
  });
  pending = aisleReady.length;
  Promise.all(aisleReady).then(async () => {
    // pack pictures go to the graphics card one per frame, and shaders compile in the background: the first
    // frame used to do all of it at once and froze the page
    for (const m of aislePacks) {
      const t = (m.material as THREE.MeshBasicMaterial).map;
      if (t) { renderer.initTexture(t); await new Promise((r) => requestAnimationFrame(r)); }
      if (gone) return;
    }
    await renderer.compileAsync(scene, camera).catch(() => {});
    if (gone) return;
    warm = true;
    if (on && !raf) raf = requestAnimationFrame(frame);
    onReady();
  });

  // ---- the stage (rebuilt for every filter)
  const stage = new THREE.Group();
  stage.position.set(0, 0, STAGE_Z);
  stage.visible = false;
  scene.add(stage);
  const stageFloorMat = new THREE.MeshStandardMaterial({ color: "#14110e", roughness: 0.32, metalness: 0.15 });
  const stageFloor = add(new THREE.Mesh(new THREE.PlaneGeometry(30, 30), stageFloorMat), stage);
  stageFloor.rotation.x = -Math.PI / 2;
  const stageLamp = add(new THREE.SpotLight("#FFE6BF", 40, 14, 0.7, 0.7, 1.3), stage);
  stageLamp.position.set(0, 4, 3.5);
  stage.add(stageLamp.target);
  disposables.push(stageFloorMat, stageFloor.geometry);
  let stageUnit: THREE.Group | null = null;
  let stageOwned: { dispose(): void }[] = [];
  let stageFit = { mid: 1, dist: 4 };
  let focus: Focus = null;

  const buildStage = (f: NonNullable<Focus>) => {
    if (stageUnit) { stage.remove(stageUnit); stageOwned.forEach((d) => d.dispose()); stagePacks.forEach((m) => byId.delete((m.userData as { pack: WarePack }).pack.id)); }
    stageOwned = []; stagePacks = [];
    stageUnit = new THREE.Group();
    stage.add(stageUnit);
    const all = bays.flatMap((b) => b.packs);
    const packs = f.ids.map((id) => all.find((p) => p.id === id)!).filter(Boolean);
    const u = unit(stageUnit, packs, f.color, f.title, narrow ? 1.7 : 3.4, narrow ? 4 : 3, stageOwned, stagePacks, true);
    stageLamp.target.position.set(0, u.height / 2, 0);
    const v = THREE.MathUtils.degToRad(camera.fov) / 2;
    const h = Math.atan(Math.tan(v) * camera.aspect);
    stageFit = { mid: u.height / 2, dist: 1.25 * Math.max((u.height + 0.7) / (2 * Math.tan(v)), (u.width + 0.4) / (2 * Math.tan(h))) + 0.25 };
  };

  // ---- camera
  let progress = 0, target = 0, px = 0, py = 0, tx = 0, ty = 0, hovered: THREE.Mesh | null = null;
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const centre = (i: number) => -(i + 0.5) * BAY_LEN;
  const END = centre(bays.length - 1) + LEAD;
  const zAt = (p: number) => Z0 + p * (END - Z0);
  /** The bay the visitor is facing at z: the nearest one ahead of them. */
  const bayOf = (z: number) => Math.min(bays.length - 1, Math.max(0, Math.round(-(z - LEAD) / BAY_LEN - 0.5 + 0.3)));
  const lookAt = new THREE.Vector3(1.9, 0.95, centre(0));
  const place = (snap = false) => {
    if (focus) {
      // aimed a little low, so the unit sits above the controls at the bottom of the screen
      camPos.set(px * 0.3, stageFit.mid + 0.1 + py * 0.08, STAGE_Z + stageFit.dist);
      look.set(px * 0.15, stageFit.mid - stageFit.dist * 0.035 - py * 0.1, STAGE_Z);
    } else {
      const z = zAt(progress);
      const i = bayOf(z);
      const side = i % 2 === 0 ? 1 : -1;
      camPos.set(-side * 0.5 + px * 0.25, 1.55 + py * 0.08, z);
      // the gaze settles on the middle of the bay in front (eased, so changing bays is a turn of the head)
      const want = new THREE.Vector3(side * 1.9 + px * 1.2, 0.95 - py * 0.4, Math.min(centre(i), z - 2.2));
      if (snap) lookAt.copy(want); else lookAt.lerp(want, 0.08);
      look.copy(lookAt);
    }
    if (snap) camera.position.copy(camPos); else camera.position.lerp(camPos, 0.12);
    camera.lookAt(look);
  };

  const tmp = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const v2 = new THREE.Vector2();
  let raf = 0, on = false;
  const sharp = adaptiveDpr(() => renderer.getPixelRatio(), (r) => { renderer.setPixelRatio(r); });
  const frame = (now: number) => {
    raf = 0;
    sharp.tick(now);
    progress += (target - progress) * 0.09;
    px += (tx - px) * 0.06; py += (ty - py) * 0.06;
    place();
    // the aisle's signs turn towards the visitor around their vertical axis
    if (!focus) for (const s of signs) {
      const w = s.getWorldPosition(new THREE.Vector3());
      const want = Math.atan2(camera.position.x - w.x, camera.position.z - w.z);
      const parentY = (s.parent as THREE.Object3D).rotation.y;
      s.rotation.y = THREE.MathUtils.clamp(want - parentY, -0.9, 0.9);
    }
    for (const m of focus ? stagePacks : aislePacks) {
      if (!m.visible) continue;
      const d = m.userData as { base: THREE.Vector3; lift: number; h: number; w: number };
      const want = m === hovered ? 1 : 0;
      d.lift += (want - d.lift) * 0.18;
      m.position.y = d.base.y + d.lift * d.h * 0.06;
      m.position.z = d.base.z + d.lift * 0.12; // steps forward off the shelf, colours untouched
      const k = 1 + d.lift * 0.08;
      m.scale.set(d.w * k, d.h * k, 1);
      // always face the visitor: turn about the upright axis towards the camera, in the shelf's own frame
      tmp.copy(camera.position);
      (m.parent as THREE.Object3D).worldToLocal(tmp);
      m.rotation.y = Math.atan2(tmp.x - m.position.x, tmp.z - m.position.z);
    }
    renderer.render(scene, camera);
    if (on) raf = requestAnimationFrame(frame);
  };

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 68 : 52;
    camera.updateProjectionMatrix();
    if (focus) buildStage(focus);
  };
  resize();
  place(true);
  if (!pending) { warm = true; onReady(); }

  return {
    setProgress(p) { target = Math.min(1, Math.max(0, p)); },
    setPointer(x, y) { tx = x; ty = y; },
    setFocus(f) {
      focus = f;
      hovered = null;
      if (f) buildStage(f);
      stage.visible = !!f;
      aisle.visible = !f;
      fog.near = f ? 12 : 4; fog.far = f ? 40 : 15;
      place(true);
    },
    pick(x, y) {
      v2.set(x, y);
      ray.setFromCamera(v2, camera);
      const hit = ray.intersectObjects((focus ? stagePacks : aislePacks).filter((m) => m.visible), false)[0];
      return hit ? ((hit.object.userData as { pack: WarePack }).pack) : null;
    },
    hover(id) { hovered = id ? [...(focus ? stagePacks : aislePacks)].find((m) => (m.userData as { pack: WarePack }).pack.id === id) ?? null : null; },
    bayAt(p) { return bayOf(zAt(p)); },
    bayProgress(i) { return Math.min(1, Math.max(0, (Z0 - (centre(i) + LEAD)) / (Z0 - END))); },
    running(v) {
      on = v && document.visibilityState === "visible";
      if (on && warm && !raf) raf = requestAnimationFrame(frame);
    },
    resize,
    dispose() {
      gone = true;
      on = false;
      cancelAnimationFrame(raf);
      stageOwned.forEach((d) => d.dispose());
      disposables.forEach((d) => d.dispose());
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}

function radialTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,0.9)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** A sign: the title in white on a dark plate, framed and underlined in the colour. */
function signTexture(title: string, color: string, font: string) {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0e0c0a";
  g.beginPath(); g.roundRect(4, 4, 1016, 248, 28); g.fill();
  g.strokeStyle = color;
  g.lineWidth = 8;
  g.beginPath(); g.roundRect(10, 10, 1004, 236, 24); g.stroke();
  g.fillStyle = "#F6F1E8";
  let size = 128;
  const set = () => { g.font = `italic 400 ${size}px ${font}, Georgia, serif`; };
  set();
  while (g.measureText(title).width > 900 && size > 50) { size -= 6; set(); }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(title, 512, 124);
  g.fillStyle = color;
  g.fillRect(392, 206, 240, 8);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
