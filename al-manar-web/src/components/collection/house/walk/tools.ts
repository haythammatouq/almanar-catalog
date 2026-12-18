import * as THREE from "three";
import { rng } from "../tex";
import type { Surface } from "./paint";

/**
 * The tool in the visitor's hand: a roller on a pole, a brush, a putty knife. It lies on the wall where the
 * paint lands, turns with the stroke, rolls by the distance covered, and carries the chosen colour. Lit by
 * the room's own reflection map, like everything else that moves.
 */
export type ToolKind = "roller" | "brush" | "knife";
export type Tool = {
  group: THREE.Group;
  place(kind: ToolKind, color: string, s: Pick<Surface, "o" | "u" | "v" | "n">, x: number, y: number, ang: number, moved: number, down: boolean, /** The visitor's eye; null = no hand, no pole. */ cam: THREE.PerspectiveCamera | null, big?: number): void;
  hide(): void; dispose(): void;
};

export function createTool(): Tool {
  const trash: { dispose(): void }[] = [];
  const G = <T extends THREE.BufferGeometry>(g: T) => { trash.push(g); return g; };
  const mat = (o: THREE.MeshStandardMaterialParameters) => { const m = new THREE.MeshStandardMaterial(o); trash.push(m); return m; };
  const steel = mat({ color: 0xd4d8da, metalness: 1, roughness: 0.22 }), black = mat({ color: 0x211e1b, roughness: 0.55 }), amber = mat({ color: 0xe0962f, roughness: 0.4 }), wood = mat({ color: 0xb07a48, roughness: 0.45 });
  const alu = mat({ color: 0xc9cdd0, metalness: 1, roughness: 0.32 }), wet = mat({ color: 0xffffff, roughness: 0.35 });
  const group = new THREE.Group(); group.visible = false;
  const heads = { roller: new THREE.Group(), brush: new THREE.Group(), knife: new THREE.Group() };
  const part = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, pos: [number, number, number] = [0, 0, 0], rot: [number, number, number] = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...pos); o.rotation.set(...rot); p.add(o); return o; };
  const tube = (pts: [number, number, number][], r: number, n = 24) => G(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.25), n, r, 8));
  const turned = (pts: [number, number][], n = 24) => G(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n));

  /* roller: a fleece sleeve (lumpy, so its turning shows), end caps, a bent wire, a grip */
  const fleece = G(new THREE.CylinderGeometry(0.036, 0.036, 0.3, 40, 48, true)), fp = fleece.getAttribute("position"), r = rng(5);
  for (let i = 0; i < fp.count; i++) { const seam = i % 41 === 40 ? i - 40 : i; if (seam !== i) { fp.setXYZ(i, fp.getX(seam), fp.getY(seam), fp.getZ(seam)); continue; } const k = 1 + (r() - 0.5) * 0.13; fp.setX(i, fp.getX(i) * k); fp.setZ(i, fp.getZ(i) * k); }
  fleece.computeVertexNormals();
  const spin = new THREE.Group(); heads.roller.add(spin);
  part(spin, fleece, wet, [0, 0, 0], [0, 0, Math.PI / 2]);
  for (const x of [-0.151, 0.151]) { part(spin, G(new THREE.CylinderGeometry(0.033, 0.033, 0.004, 28)), black, [x, 0, 0], [0, 0, Math.PI / 2]); part(spin, G(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 14)), steel, [x, 0, 0], [0, 0, Math.PI / 2]); }
  part(heads.roller, tube([[0.15, 0, 0], [0.178, 0, 0.004], [0.185, -0.03, 0.02], [0.18, -0.085, 0.05], [0.12, -0.105, 0.07], [0.02, -0.11, 0.08], [0, -0.14, 0.088], [0, -0.2, 0.108]], 0.0042, 48), steel);
  const grip = new THREE.Group(); grip.position.set(0, -0.2, 0.108); heads.roller.add(grip);
  part(grip, turned([[0, 0], [0.011, 0], [0.013, -0.02], [0.016, -0.06], [0.014, -0.1], [0.017, -0.14], [0.012, -0.155], [0, -0.155]]), amber);

  /* brush: bristles loaded with paint, a metal ferrule, a shaped handle */
  const bristle = G(new THREE.BoxGeometry(0.14, 0.085, 0.026, 28, 4, 3)), bp = bristle.getAttribute("position");
  for (let i = 0; i < bp.count; i++) { const t = (bp.getY(i) + 0.0425) / 0.085; bp.setZ(i, bp.getZ(i) * (1 - 0.62 * t)); bp.setY(i, bp.getY(i) + (t > 0.9 ? (r() - 0.5) * 0.011 : 0)); bp.setX(i, bp.getX(i) * (1 + 0.04 * t)); }
  bristle.computeVertexNormals();
  part(heads.brush, bristle, wet, [0, -0.02, 0.012]);
  part(heads.brush, G(new THREE.BoxGeometry(0.146, 0.045, 0.03)), steel, [0, -0.084, 0.012]);
  const bh = part(heads.brush, turned([[0, 0], [0.034, 0], [0.032, -0.02], [0.017, -0.06], [0.013, -0.1], [0.017, -0.15], [0.015, -0.19], [0.006, -0.205], [0, -0.206]]), wood, [0, -0.106, 0.012]); bh.scale.z = 0.5;
  heads.brush.rotation.x = -0.5;

  /* putty knife */
  const blade = G(new THREE.BoxGeometry(0.3, 0.11, 0.0025, 12, 6, 1)), kp = blade.getAttribute("position");
  for (let i = 0; i < kp.count; i++) { const t = (0.055 - kp.getY(i)) / 0.11; kp.setX(i, kp.getX(i) * (1 - 0.35 * t * t)); }
  blade.computeVertexNormals();
  part(heads.knife, blade, steel, [0, -0.055, 0]);
  part(heads.knife, G(new THREE.BoxGeometry(0.29, 0.02, 0.008, 1, 1, 1)), wet, [0, -0.008, 0.004]);
  const kh = part(heads.knife, turned([[0, 0], [0.02, 0], [0.02, -0.01], [0.014, -0.04], [0.018, -0.1], [0.015, -0.13], [0, -0.135]]), black, [0, -0.108, 0]); kh.scale.z = 0.7;
  heads.knife.rotation.x = -0.62;
  for (const k of Object.values(heads)) group.add(k);

  /* the pole from the roller to the visitor's hand, and the shadow on the wall */
  const holder = new THREE.Group(); holder.add(group);
  const pole = new THREE.Mesh(G(new THREE.CylinderGeometry(0.0115, 0.0125, 1, 16, 1, true)), alu); holder.add(pole);
  const sc = document.createElement("canvas"); sc.width = sc.height = 64; const g2 = sc.getContext("2d")!, gr = g2.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, "rgba(0,0,0,0.6)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
  const st = new THREE.CanvasTexture(sc); trash.push(st);
  const sm = new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); trash.push(sm);
  const shade = new THREE.Mesh(G(new THREE.PlaneGeometry(1, 1)), sm); group.add(shade);
  holder.visible = false;

  const X = new THREE.Vector3(), Y = new THREE.Vector3(), m4 = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), camY = new THREE.Vector3();
  let side = 1;
  return {
    group: holder,
    place(kind, color, s, x, y, ang, moved, down, cam, big = 1) {
      holder.visible = group.visible = true;
      (Object.keys(heads) as ToolKind[]).forEach((k) => { heads[k].visible = k === kind; });
      wet.color.set(color);
      X.copy(s.u).multiplyScalar(Math.cos(ang)).addScaledVector(s.v, Math.sin(ang));
      Y.crossVectors(s.n, X);
      if (cam) camY.set(0, 1, 0).applyQuaternion(cam.quaternion); else camY.copy(s.v);
      group.scale.setScalar(big);
      // the handle hangs towards the visitor; a little stickiness so it does not flip back and forth
      const d = Y.dot(camY) * side; if (d < -0.25) side = -side;
      if (side < 0) { X.negate(); Y.negate(); }
      group.position.copy(s.o).addScaledVector(s.u, x).addScaledVector(s.v, y).addScaledVector(s.n, (kind === "roller" ? (down ? 0.036 : 0.06) : down ? 0.006 : 0.03) * big);
      group.quaternion.setFromRotationMatrix(m4.makeBasis(X, Y, s.n));
      spin.rotation.x += (moved / 0.036 / big) * (down ? 1 : 0);
      shade.position.set(0, -0.015, kind === "roller" ? (down ? -0.034 : -0.058) : down ? -0.004 : -0.028);
      shade.scale.set(kind === "brush" ? 0.22 : 0.42, down ? 0.14 : 0.2, 1);
      group.updateMatrixWorld(true);
      pole.visible = !!cam && kind === "roller";
      if (cam && pole.visible) {
        a.set(0, -0.15, 0).applyMatrix4(grip.matrixWorld);
        b.set(0.34 * Math.min(1, cam.aspect), -0.62, -0.55).applyMatrix4(cam.matrixWorld);
        // a long wall away, the pole simply reaches further
        pole.position.copy(a).add(b).multiplyScalar(0.5); pole.scale.set(1, a.distanceTo(b), 1); pole.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
      }
    },
    hide() { holder.visible = false; },
    dispose() { trash.forEach((t) => t.dispose()); },
  };
}
