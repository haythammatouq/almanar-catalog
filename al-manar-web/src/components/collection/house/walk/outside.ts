import * as THREE from "three";
import type { Mix, SkyLook } from "../light";
import { rng } from "../tex";

/**
 * What the windows look out on: a sky that follows the hour, a hillside of stone houses in the manner of
 * Amman (made up, no real place) whose windows light up at dusk, and the terrace with its iron railing.
 */
export function createOutside(mix: Mix, small: boolean) {
  const uE = { value: 1 };      // undoes the room's exposure, so the view is not burnt out
  const group = new THREE.Group(), trash: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { trash.push(x); return x; };
  const u = { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uGk: { value: 0 } };
  const dome = new THREE.Mesh(own(new THREE.SphereGeometry(260, 32, 20)), own(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...u, uLampsOn: mix.uLampsOn, uE },
    vertexShader: "varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 d; uniform vec3 uTop; uniform vec3 uLow; uniform vec3 uGlow; uniform float uGk; uniform float uLampsOn; uniform float uE;
float h(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
void main() { vec3 n = normalize(d); float y = max(n.y, 0.0); vec3 c = mix(uLow, uTop, pow(smoothstep(0.0, 0.75, y), 0.6));
 float s = max(dot(n, normalize(vec3(-0.42, 0.2, 0.75))), 0.0); c += uGlow * uGk * (pow(s, 6.0) * 0.45 + pow(s, 60.0) * 0.8) * (1.0 - smoothstep(0.0, 0.8, y));
 vec3 q = floor(n * 190.0); float st = step(0.9965, h(q)) * smoothstep(0.1, 0.4, y) * smoothstep(0.6, 1.0, uLampsOn); gl_FragColor = vec4((c * 1.15 + st * 0.7) * uE, 1.0);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
  })));
  dome.renderOrder = -2; group.add(dome);

  /* the hill: boxes of limestone with rows of windows */
  const r = rng(23), N = small ? 260 : 520, box = own(new THREE.BoxGeometry(1, 1, 1)), hill = (x: number, z: number) => -13 + 15 * THREE.MathUtils.smoothstep(z, 55, 150) + 5 * Math.sin(x * 0.028 + 1) * THREE.MathUtils.smoothstep(z, 30, 80);
  const lightU = { uSky: mix.uSky, uSun: mix.uSun, uLampsOn: mix.uLampsOn, uLow: u.uLow, uE };
  const houses = new THREE.InstancedMesh(box, own(new THREE.ShaderMaterial({
    uniforms: lightU,
    vertexShader: "varying vec3 n; varying vec3 l; varying vec3 c; varying vec3 sz; varying float far; varying float id; void main() { n = normal; sz = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); l = (position + 0.5) * sz; c = instanceColor; id = fract(instanceMatrix[3].x * 0.731 + instanceMatrix[3].z * 0.317); vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); far = -p.z; gl_Position = projectionMatrix * p; }",
    fragmentShader: `varying vec3 n; varying vec3 l; varying vec3 c; varying vec3 sz; varying float far; varying float id; uniform vec3 uSky; uniform vec3 uSun; uniform vec3 uLow; uniform float uLampsOn; uniform float uE;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1)) + id * 91.0) * 43758.5); }
void main() { float face = abs(n.x) > 0.5 ? 1.0 : 0.0; float sun = max(dot(n, normalize(vec3(-0.5, 0.75, 0.1))), 0.0) + (n.z < -0.5 ? 0.22 : 0.0);
 vec3 col = c * (uSky * (0.55 + 0.25 * n.y) + uSun * sun * 0.75);
 if (abs(n.y) < 0.5) { vec2 p = vec2(face > 0.5 ? l.z : l.x, l.y); vec2 cell = floor(p / vec2(1.9, 2.9)); vec2 q = fract(p / vec2(1.9, 2.9)); float w = step(0.3, q.x) * step(q.x, 0.68) * step(0.32, q.y) * step(q.y, 0.74) * step(p.y, sz.y - 0.8);
  float on = step(0.42, h(cell)); col = mix(col, col * 0.5 + uSky * 0.05, w * exp(-far * 0.006)); col += w * on * smoothstep(0.1, 0.8, uLampsOn) * vec3(1.0, 0.66, 0.32) * (0.55 + 0.6 * h(cell + 7.0)); }
 col = mix(col, uLow * (0.35 + 0.65 * uSky.g), 1.0 - exp(-far * 0.0075)); gl_FragColor = vec4(col * uE, 1.0);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
  })), N);
  houses.frustumCulled = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const z = 52 + Math.pow(r(), 0.8) * 105, x = (r() - 0.5) * (90 + z * 1.7), hh = 5 + r() * 8;
    S.set(7 + r() * 9, hh + 8, 7 + r() * 7); P.set(x, hill(x, z) + hh / 2 - 4, z); q.setFromAxisAngle(Y, (Math.round(r() * 3) * Math.PI) / 2 + (r() - 0.5) * 0.35);
    houses.setMatrixAt(i, m.compose(P, q, S)); const t = 0.72 + r() * 0.2; houses.setColorAt(i, C.setRGB(t, t * 0.93, t * 0.8));
  }
  group.add(houses);
  const land = own(new THREE.PlaneGeometry(520, 200, 40, 24)); land.rotateX(-Math.PI / 2); land.translate(0, 0, 104);
  const lp = land.getAttribute("position"); for (let i = 0; i < lp.count; i++) lp.setY(i, hill(lp.getX(i), lp.getZ(i)) - 4);
  const ground = new THREE.Mesh(land, own(new THREE.ShaderMaterial({ uniforms: lightU, vertexShader: "varying float far; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); far = -p.z; gl_Position = projectionMatrix * p; }", fragmentShader: "varying float far; uniform vec3 uSky; uniform vec3 uSun; uniform vec3 uLow; uniform float uE; void main() { vec3 c = vec3(0.3, 0.29, 0.17) * (uSky * 0.7 + uSun * 0.6); c = mix(c, uLow * (0.35 + 0.65 * uSky.g), 1.0 - exp(-far * 0.0075)); gl_FragColor = vec4(c * uE, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" })));
  ground.frustumCulled = false; group.add(ground);

  /* terrace and railing, lit flat by the same hour */
  const flat = (hex: number) => own(new THREE.ShaderMaterial({ uniforms: { ...lightU, uC: { value: new THREE.Color(hex) } }, vertexShader: "varying vec3 n; varying vec3 w; void main() { vec4 p = vec4(position, 1.0); vec3 nn = normal;\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\nn = nn; w = (modelMatrix * p).xyz; gl_Position = projectionMatrix * modelViewMatrix * p; }", fragmentShader: "varying vec3 n; varying vec3 w; uniform vec3 uC; uniform vec3 uSky; uniform vec3 uSun; uniform float uLampsOn; uniform float uE; void main() { vec2 g = abs(fract(w.xz / 0.6) - 0.5); float j = n.y > 0.5 ? 1.0 - 0.22 * step(0.485, max(g.x, g.y)) : 1.0; float near = exp(-max(w.z, 0.0) * 0.8); gl_FragColor = vec4(uE * uC * j * (uSky * 0.75 + uSun * (0.25 + 0.6 * max(n.y, 0.0)) + vec3(1.0, 0.72, 0.42) * uLampsOn * 0.35 * near), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
  const deck = new THREE.Mesh(own(new THREE.BoxGeometry(16, 0.1, 3.2)), flat(0xd8cebc)); deck.position.set(0, -0.12, 1.85); group.add(deck);
  const iron = flat(0x2a2725), bars = new THREE.InstancedMesh(box, iron, 130); bars.frustumCulled = false;
  for (let i = 0; i < 130; i++) bars.setMatrixAt(i, m.compose(P.set(-8 + i * 0.124, 0.42, 3.35), q.identity(), S.set(0.014, 1.0, 0.014)));
  group.add(bars);
  for (const y of [0.93, 0.02]) { const b = new THREE.Mesh(box, iron); b.scale.set(16, 0.045, 0.05); b.position.set(0, y, 3.35); group.add(b); }

  return {
    group,
    exposure(e: number) { uE.value = 0.95 / e; },
    look(s: SkyLook) { u.uTop.value.copy(s.top); u.uLow.value.copy(s.low); u.uGlow.value.copy(s.glow); u.uGk.value = s.glowK; },
    dispose() { houses.dispose(); bars.dispose(); trash.forEach((t) => t.dispose()); },
  };
}
