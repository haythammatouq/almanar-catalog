import { products, type CollectionProduct } from "@/data/collection";
import { DEFAULT_COLOUR, plan, productsFor, result, roughOf, type Ctx } from "../lab";
import type { Finish, PartId } from "../houseScene";
import type { Brush, SpotId, Stage } from "./walkScene";
import type { ToolKind } from "./tools";

/**
 * Which products paint what inside the house. The groups are the catalog's own categories (lab.ts), each
 * with the surfaces it may touch and the tool it is shown with; the steps are the products' own howToUse.
 */
export type GroupId = "walls" | "putty" | "doors" | "stone";
export const GROUPS: { id: GroupId; part: PartId; kinds: Brush["kinds"]; tool: ToolKind; /** Where to stand to see such a surface. */ spot: SpotId }[] = [
  { id: "walls", part: "inside", kinds: ["wall", "ceiling"], tool: "roller", spot: "living_a" },
  { id: "putty", part: "prep", kinds: ["wall"], tool: "knife", spot: "hall_mid" },
  { id: "doors", part: "door", kinds: ["door"], tool: "brush", spot: "hall_mid" },
  { id: "stone", part: "feature", kinds: ["stone"], tool: "brush", spot: "living_c" },
];
export const groupOf = (id: GroupId) => GROUPS.find((g) => g.id === id)!;
/** Decorative paints go on the walls; the stone keeps the stone materials. */
const forStone = (p: CollectionProduct) => p.slug.includes("super-bond");
export const listOf = (id: GroupId) => {
  const list = productsFor(groupOf(id).part);
  if (id === "stone") return list.filter(forStone);
  return id === "walls" ? [...list, ...productsFor("feature").filter((p) => !forStone(p) && !list.includes(p))] : list;
};
export const productBySlug = (slug: string): CollectionProduct | undefined => products.find((p) => p.slug === slug);

const oil = (slug: string) => slug.includes("linseed");
/** Walls and doors take a colour; putty, oils and stone materials show their own look. */
export const hasColour = (id: GroupId, slug: string) => id === "walls" || (id === "doors" && !oil(slug));
export const firstColour = (id: GroupId) => DEFAULT_COLOUR[groupOf(id).part];

const ctxOf = (p: CollectionProduct, hex: string): Ctx => ({ color: hex, rough: roughOf(p), slug: p.slug });
const toCoat = (id: GroupId, p: CollectionProduct, f: Finish, tag: string) => ({
  // oils and stone coats tint the grain instead of hiding it, so they start from a lighter tone
  color: id === "doors" && oil(p.slug) ? "#d79a63" : f.color, rough: f.rough,
  grain: id === "stone" || (id === "doors" && oil(p.slug)) ? 1 : 0, fill: id === "putty" && f.crack < 0.3, tag,
});
/** The finished coat of a product. The tag says what it was, for the visitor's list. */
export function brushFor(id: GroupId, p: CollectionProduct, colourId: string, hex: string): Brush {
  const g = groupOf(id);
  return { coat: toCoat(id, p, result(g.part, ctxOf(p, hex)), `${p.slug}|${hasColour(id, p.slug) ? colourId : ""}`), tool: g.tool, kinds: g.kinds };
}
/** The product's own steps as stages on the wall, with the step each one shows. */
export function stagesFor(id: GroupId, p: CollectionProduct, colourId: string, hex: string): { step: number; stage: Stage }[] {
  const g = groupOf(id), last = brushFor(id, p, colourId, hex);
  const run = plan(g.part, p.howToUse.en, ctxOf(p, hex));
  return run.map((r, i) => ({ step: r.step, stage: { tool: g.tool, coat: i === run.length - 1 ? last.coat : toCoat(id, p, r.finish, last.coat.tag) } }));
}
