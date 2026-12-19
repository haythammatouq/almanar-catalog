import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { asset } from "@/lib/asset";

/**
 * Light for the 3D house, outside and in. Blender bakes what each source alone puts on every surface (the
 * sky, the sun, the lamps) and the shader adds the three with today's strengths, so one slider moves the
 * house from morning to night with real shadows and bounced light, and no light is computed while it runs.
 * Files: public/media/house/ (built by production/blender/scripts/build_house_*.py and pack_house_light.mjs).
 */
export type LightSet = { uLmSky: { value: THREE.Texture | null }; uLmSun: { value: THREE.Texture | null }; uLmLamps: { value: THREE.Texture | null }; uLmRange: { value: THREE.Vector3 } };
export type Mix = {
  uSky: { value: THREE.Color }; uSun: { value: THREE.Color }; uLamps: { value: THREE.Color };
  /** Lamps as 0..1, for things that glow. */
  uLampsOn: { value: number };
};
export const createMix = (): Mix => ({ uSky: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uLamps: { value: new THREE.Color() }, uLampsOn: { value: 0 } });

type Key = { t: number; sky: number[]; sun: number[]; lamps: number; top: string; low: string; glow: string; glowK: number };
/** The day, from morning (0) to night (1). */
const DAY: Key[] = [
  { t: 0, sky: [0.62, 0.74, 0.92], sun: [0.72, 0.5, 0.28], lamps: 0, top: "#7fa9d6", low: "#f3dcc0", glow: "#ffdca8", glowK: 0.8 },
  { t: 0.3, sky: [0.94, 1.0, 1.08], sun: [1.05, 0.96, 0.82], lamps: 0, top: "#4b8fd0", low: "#cfe3f0", glow: "#fff4dc", glowK: 0.5 },
  { t: 0.55, sky: [0.72, 0.62, 0.6], sun: [1.25, 0.66, 0.28], lamps: 0.18, top: "#5f79b0", low: "#f7b77a", glow: "#ff9a4a", glowK: 1.1 },
  { t: 0.72, sky: [0.2, 0.2, 0.34], sun: [0.16, 0.05, 0.02], lamps: 0.75, top: "#27356b", low: "#c9788a", glow: "#e0644a", glowK: 0.7 },
  { t: 1, sky: [0.035, 0.05, 0.105], sun: [0, 0, 0], lamps: 1, top: "#060b1f", low: "#1b2748", glow: "#30406c", glowK: 0.25 },
];
const A = new THREE.Color(), B = new THREE.Color();
export type SkyLook = { top: THREE.Color; low: THREE.Color; glow: THREE.Color; glowK: number; day: number };
export function setTime(mix: Mix, t: number): SkyLook {
  let i = DAY.findIndex((k) => k.t >= t);
  if (i < 1) i = t <= 0 ? 1 : DAY.length - 1;
  const a = DAY[i - 1], b = DAY[i], k = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
  const num = (x: number, y: number) => x + (y - x) * k;
  mix.uSky.value.setRGB(num(a.sky[0], b.sky[0]), num(a.sky[1], b.sky[1]), num(a.sky[2], b.sky[2]));
  mix.uSun.value.setRGB(num(a.sun[0], b.sun[0]), num(a.sun[1], b.sun[1]), num(a.sun[2], b.sun[2]));
  const l = num(a.lamps, b.lamps);
  mix.uLamps.value.setRGB(l, l, l);
  mix.uLampsOn.value = l;
  const col = (x: string, y: string) => A.set(x).lerp(B.set(y), k).clone();
  return { top: col(a.top, b.top), low: col(a.low, b.low), glow: col(a.glow, b.glow), glowK: num(a.glowK, b.glowK), day: num(a.sky[1], b.sky[1]) };
}

/* ------------------------------------------------------------ the shader patch */
const FRAG_PARS = /* glsl */ `
uniform sampler2D uLmSky; uniform sampler2D uLmSun; uniform sampler2D uLmLamps; uniform vec3 uLmRange;
uniform vec3 uSky; uniform vec3 uSun; uniform vec3 uLamps; uniform float uLampsOn;
varying vec2 vLm; varying vec3 vWp;
// the eye adapts to lamplight: keep it warm, but let a paint colour stay itself
vec3 lampLight(vec3 c) { return mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.55); }
vec3 bakedLight() {
  return texture2D(uLmSky, vLm).rgb * uLmRange.x * uSky + texture2D(uLmSun, vLm).rgb * uLmRange.y * uSun + lampLight(texture2D(uLmLamps, vLm).rgb) * uLmRange.z * uLamps;
}`;
// the baked light replaces both the light map and the environment's diffuse part; its reflections stay
const FRAG_MAPS = THREE.ShaderChunk.lights_fragment_maps
  .replace("iblIrradiance += getIBLIrradiance( geometryNormal );", "")
  .replace("#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )", "LIGHT_HOOK\n#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )");

export type Patch = {
  uniforms?: Record<string, { value: unknown }>;
  vertexPars?: string; vertexMain?: string;
  pars?: string;
  /** After <color_fragment>: may change diffuseColor. */ color?: string;
  /** After <roughnessmap_fragment>. */ rough?: string;
  /** After <metalnessmap_fragment>. */ metal?: string;
  /** After <normal_fragment_maps>: may change `normal` (view space). */ normal?: string;
  /** Multiplies the baked light (vec3 `lm`). */ light?: string;
  /** Changes the reflected direction `reflectVec` (world space). */ reflect?: string;
  /** After <emissivemap_fragment>. */ emissive?: string;
};
/** Lights a standard material from the baked maps, with optional shader pieces. `key` names the combination. */
export function lit(mat: THREE.MeshStandardMaterial, set: LightSet, mix: Mix, key: string, p: Patch = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, set, mix, p.uniforms ?? {});
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\nattribute vec2 uv1; varying vec2 vLm; varying vec3 vWp;\n${p.vertexPars ?? ""}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\nvLm = uv1; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\n${p.vertexMain ?? ""}`);
    let f = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG_PARS}\n${p.pars ?? ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${p.color ?? ""}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${p.rough ?? ""}`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n${p.metal ?? ""}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${p.normal ?? ""}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${p.emissive ?? ""}`)
      .replace("#include <lights_fragment_maps>", FRAG_MAPS.replace("LIGHT_HOOK", `{ vec3 lm = bakedLight() * PI;\n${p.light ?? ""}\nirradiance += lm; }`));
    if (p.reflect) {
      f = f.replace("#include <envmap_physical_pars_fragment>", THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
        "vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );",
        `${p.reflect}\nvec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );`,
      ));
    }
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/* ------------------------------------------------------------ files */
const SOURCES = ["sky", "sun", "lamps"] as const;
/** The three light maps of an atlas; phones take the half-size files. */
export async function loadLight(name: "shell" | "props" | "exterior", small: boolean, anisotropy: number): Promise<LightSet> {
  // decoded off the main thread: an <img> is decoded inside the upload and stops the page for that long
  const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "none", premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const [ranges, ...tex] = await Promise.all([
    fetch(asset("/media/house/light.json")).then((r) => r.json() as Promise<Record<string, number>>),
    ...SOURCES.map((s) => loader.loadAsync(asset(`/media/house/lm_${name}_${s}${small ? "_s" : ""}.webp`)).then((bmp) => { const t = new THREE.Texture(bmp); t.needsUpdate = true; return t; })),
  ]);
  for (const t of tex) { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = anisotropy; }
  return {
    uLmSky: { value: tex[0] }, uLmSun: { value: tex[1] }, uLmLamps: { value: tex[2] },
    uLmRange: { value: new THREE.Vector3(...SOURCES.map((s) => ranges[`${name}_${s}`])) },
  };
}
export const disposeLight = (s: LightSet) => [s.uLmSky, s.uLmSun, s.uLmLamps].forEach((u) => u.value?.dispose());

export async function loadModel(file: string): Promise<GLTF> {
  const draco = new DRACOLoader().setDecoderPath(asset("/media/draco/"));
  try { return await new GLTFLoader().setDRACOLoader(draco).loadAsync(asset(`/media/house/${file}`)); } finally { draco.dispose(); }
}
