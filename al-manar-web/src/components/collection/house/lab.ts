import type { Finish, PartId, Tool } from "./houseScene";
import { products, type CollectionProduct } from "@/data/collection";

/**
 * What the paint lab shows on each part of the house: the products offered there (the catalog's own
 * categories), where each surface starts, and how a product's own usage steps (howToUse, as written in the
 * catalog) turn into visible stages: cleaning, filling, priming, coats, rust removal and so on. Steps that
 * change nothing you could see (stirring, safety, curing) simply pause on their caption.
 * Every look here is illustrative; it claims nothing about the products beyond their own steps.
 */
export type Ctx = { color: string; rough: number; slug: string };
type Stage = { match: RegExp; make: (cur: Finish, c: Ctx) => Finish; tool: Tool };
export type Run = { step: number; finish: Finish; tool: Tool }[];

const CATS: Record<PartId, string[]> = {
  inside: ["interior-paints"],
  facade: ["exterior-paints"],
  prep: ["wall-preparation"],
  feature: ["decorative-materials"],
  roof: ["waterproofing"],
  door: ["gloss-paints", "wall-preparation"],
  metal: ["metal-primers"],
};
const isWoodOil = (p: CollectionProduct) => p.slug.includes("linseed");

/** The products offered on a part: its category, with the linseed oils moved from the wall to the wood. */
export function productsFor(part: PartId): CollectionProduct[] {
  const list = products.filter((p) => CATS[part].some((c) => p.categoryIds.includes(c)));
  if (part === "prep") return list.filter((p) => !isWoodOil(p));
  if (part === "roof") return [...list].sort((a, z) => +(a.slug === "luxses-bond") - +(z.slug === "luxses-bond") || +z.slug.includes("polycoat") - +a.slug.includes("polycoat"));
  if (part === "door") return list.filter((p) => p.categoryIds.includes("gloss-paints") || isWoodOil(p));
  return list;
}

/** Parts where the visitor picks a colour (the others show the product's own look). */
export const takesColour = (part: PartId, slug: string) =>
  part === "inside" || part === "facade" || part === "metal" || (part === "door" && !slug.includes("linseed"));

export const DEFAULT_COLOUR: Record<PartId, string> = {
  inside: "earth-06", facade: "sand-03", door: "greens-08", metal: "greys-09", prep: "whites-01", feature: "whites-01", roof: "whites-01",
};

export const START: Record<PartId, Finish> = {
  inside: { color: "#c9c0b1", rough: 0.95, metal: 0, crack: 0.45, rust: 0 },
  facade: { color: "#b8ad9b", rough: 0.97, metal: 0, crack: 0.55, rust: 0 },
  prep: { color: "#d3ccbf", rough: 0.95, metal: 0, crack: 1, rust: 0 },
  roof: { color: "#9a958d", rough: 0.96, metal: 0, crack: 0.85, rust: 0 },
  feature: { color: "#cbc1b0", rough: 0.92, metal: 0, crack: 0.3, rust: 0 },
  door: { color: "#8c7257", rough: 0.85, metal: 0, crack: 0.55, rust: 0 },
  metal: { color: "#6d6966", rough: 0.9, metal: 0.25, crack: 0, rust: 1 },
};

/** Roughness for a product's finish (how much sheen the coat shows). */
export function roughOf(p: CollectionProduct): number {
  const f = (p.finish ?? "").toLowerCase();
  return f === "gloss" ? 0.14 : f === "silk" ? 0.4 : f === "eggshell" ? 0.6 : 0.92;
}

const hexMix = (a: string, b: string, t: number) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
};
const lighten = (a: string, t: number) => hexMix(a, "#ffffff", t);
const darken = (a: string, t: number) => hexMix(a, "#000000", t);

const PRIMER = "#f1eee7";
const roofCoat = (slug: string) =>
  slug.includes("white") ? { color: "#ecebe6", rough: 0.6 } : slug === "luxses-bond" ? { color: "#8b867e", rough: 0.7 } : { color: "#1f1d1b", rough: slug.includes("hot") ? 0.32 : 0.42 };

/* Stages per part, from the first to the last. A step runs the latest stage it names, and never goes back. */
const PAINT: Stage[] = [
  { match: /clean|wash|dust|prepare|start from|flaking/i, make: (f) => ({ ...f, color: lighten(f.color, 0.07), crack: f.crack * 0.75 }), tool: "brush" },
  { match: /fill|crack|repair|putty|flaw/i, make: (f) => ({ ...f, color: hexMix(f.color, "#ece8e0", 0.5), crack: 0 }), tool: "knife" },
  { match: /prime|primer/i, make: (f) => ({ ...f, color: PRIMER, rough: 0.9, crack: 0 }), tool: "roller" },
  { match: /first coat|apply|roll|brush or roll|start with the ceiling|two coats|thin coats/i, make: (f, c) => ({ ...f, color: hexMix(PRIMER, c.color, 0.62), rough: (0.92 + c.rough) / 2, crack: 0 }), tool: "roller" },
  { match: /second|each coat|another|deeper|perfect gloss|let each/i, make: (f, c) => ({ ...f, color: c.color, rough: c.rough, crack: 0 }), tool: "roller" },
];
const PUTTY: Stage[] = [
  { match: /open the crack|remove loose|clean/i, make: (f) => ({ ...f, color: lighten(f.color, 0.05), crack: 0.9 }), tool: "knife" },
  { match: /dampen|damp/i, make: (f) => ({ ...f, color: darken(f.color, 0.08) }), tool: "brush" },
  { match: /spread|press|bonding coat|use it as/i, make: (f, c) => ({ ...f, color: c.slug === "luxses-bond" ? "#b9b4aa" : "#ebe7df", crack: 0.18, rough: 0.9 }), tool: "knife" },
  { match: /build|layers|new mortar/i, make: (f, c) => ({ ...f, color: c.slug === "luxses-bond" ? "#cbc5b8" : "#eeeae3", crack: 0 }), tool: "knife" },
  { match: /sand|protect/i, make: (f) => ({ ...f, color: lighten(f.color, 0.25), crack: 0, rough: 0.97 }), tool: "brush" },
  { match: /prime/i, make: (f) => ({ ...f, color: "#f4f2ed", crack: 0, rough: 0.92 }), tool: "roller" },
];
const ROOF: Stage[] = [
  { match: /clean|remove dirt|dirt/i, make: (f) => ({ ...f, color: lighten(f.color, 0.06), crack: f.crack * 0.8 }), tool: "brush" },
  { match: /repair|large cracks/i, make: (f) => ({ ...f, color: "#a8a39b", crack: 0.12 }), tool: "knife" },
  { match: /damp/i, make: (f) => ({ ...f, color: darken(f.color, 0.1) }), tool: "brush" },
  { match: /first coat|thin the first|use it as|bonding/i, make: (f, c) => ({ ...f, color: hexMix(f.color, roofCoat(c.slug).color, 0.55), crack: Math.min(f.crack, 0.08), rough: 0.8 }), tool: "roller" },
  { match: /apply|spread|press|further|second|crosswise|lay|protect/i, make: (f, c) => ({ ...f, ...roofCoat(c.slug), crack: 0 }), tool: "roller" },
];
/** Stone enhancer, or a decorative paint in the colour its pack shows (they come in several). */
const featureCoat = (slug: string) =>
  slug.includes("super-bond") ? { color: "#dcc19a", rough: 0.42 } : slug === "km-antika-italian" ? { color: "#c3c79a", rough: 0.7 } : slug === "km-polo-tshento" ? { color: "#b98a5e", rough: 0.36 } : { color: "#c9a98a", rough: 0.45 };
const STONE: Stage[] = [
  { match: /clean/i, make: (f) => ({ ...f, color: "#f6f1e8", crack: 0 }), tool: "brush" },
  { match: /apply|coat/i, make: (f, c) => ({ ...f, ...featureCoat(c.slug), crack: 0 }), tool: "brush" },
];
const WOOD: Stage[] = [
  { match: /clean|sand|prepare/i, make: (f, c) => ({ ...f, color: c.slug.includes("linseed") ? "#bd9e7b" : "#a8896a", crack: 0.08 }), tool: "brush" },
  { match: /prime/i, make: (f) => ({ ...f, color: "#ebe6dc", rough: 0.8, crack: 0 }), tool: "brush" },
  { match: /apply|thin coat|coat/i, make: (f, c) => (c.slug.includes("linseed") ? { ...f, color: "#9e6c42", rough: 0.6, crack: 0 } : { ...f, color: hexMix("#ebe6dc", c.color, 0.7), rough: 0.3, crack: 0 }), tool: "brush" },
  { match: /wipe|soak|dry fully|each coat|perfect gloss|next coat/i, make: (f, c) => (c.slug.includes("linseed") ? { ...f, color: "#8c5d37", rough: 0.45, crack: 0 } : { ...f, color: c.color, rough: c.rough, crack: 0 }), tool: "brush" },
];
const METAL: Stage[] = [
  { match: /rust|wire|scale|flaking/i, make: (f) => ({ ...f, color: "#77726d", rust: 0.18, metal: 0.55, rough: 0.55 }), tool: "brush" },
  { match: /clean|oil|dry fully/i, make: (f) => ({ ...f, color: "#807b76", rust: 0, metal: 0.6, rough: 0.5 }), tool: "brush" },
  { match: /prime|stir|apply/i, make: (f) => ({ ...f, color: "#8a8885", rust: 0, metal: 0, rough: 0.78 }), tool: "brush" },
  { match: /cover|gloss|finish|after/i, make: (f, c) => ({ ...f, color: c.color, rust: 0, metal: 0.1, rough: c.rough }), tool: "brush" },
];
const STAGES: Record<PartId, Stage[]> = { inside: PAINT, facade: PAINT, prep: PUTTY, roof: ROOF, feature: STONE, door: WOOD, metal: METAL };
const PAUSE = /gloves|flames|children|rags|contact us|test first|swallow|disposal|thinner, not water/i;

/**
 * Plays a product's steps on a part: for each step, the stage it names (or a pause). If the steps never
 * reach the last stage, the last step finishes the job, so the demonstration always ends on the result.
 */
export function plan(part: PartId, steps: string[], ctx: Ctx): Run {
  const S = STAGES[part];
  let at = -1;
  let f = { ...START[part] };
  const run: Run = [];
  steps.forEach((text, i) => {
    if (PAUSE.test(text)) return;
    for (let k = S.length - 1; k > at; k--) {
      if (S[k].match.test(text)) { at = k; f = S[k].make(f, ctx); run.push({ step: i, finish: f, tool: S[k].tool }); return; }
    }
  });
  if (at < S.length - 1) {
    const last = Math.max(0, steps.length - 1);
    for (let k = at + 1; k < S.length; k++) { f = S[k].make(f, ctx); run.push({ step: last, finish: f, tool: S[k].tool }); }
  }
  return run;
}

/** The finished look straight away, for a change of product or colour after the demonstration. */
export function result(part: PartId, ctx: Ctx): Finish {
  const S = STAGES[part];
  return S.reduce((f, s) => s.make(f, ctx), { ...START[part] });
}
