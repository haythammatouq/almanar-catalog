import { z } from "zod";

/**
 * Catalog entity schema (see PRODUCT_SCHEMA.md). Unknown fields stay
 * undefined and are hidden in the UI — never fill them with guesses.
 */
export const l10n = z.object({ ar: z.string().min(1), en: z.string().min(1) });

/** published = approved real data; draft = real but unapproved; fixture = dev-only fake */
export const publication = z.enum(["published", "draft", "fixture"]);

export const media = z.object({
  src: z.string().min(1),
  alt: l10n,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /** authentic | render | visualization — renders must not be passed off as photos */
  kind: z.enum(["photo", "render", "visualization"]),
});

export const variant = z.object({
  id: z.string().min(1),
  sku: z.string().optional(),
  /** Actual size as printed on the pack, e.g. value 18 unit "L" */
  size: z.object({ value: z.number().positive(), unit: z.enum(["L", "mL", "kg", "g", "gal"]) }),
  label: l10n.optional(),
  image: media.optional(),
});

export const document = z.object({
  type: z.enum(["TDS", "SDS", "brochure", "certificate", "other"]),
  title: l10n,
  href: z.string().min(1),
  lang: z.enum(["ar", "en", "both"]),
});

export const category = z.object({
  id: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: l10n,
  description: l10n.optional(),
  image: media.optional(),
  order: z.number().int().default(0),
  status: publication,
  source: z.string().optional(),
});

export const product = z.object({
  id: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  sku: z.string().optional(),
  name: l10n,
  short: l10n.optional(),
  description: l10n.optional(),
  categoryId: z.string().min(1),
  image: media.optional(),
  gallery: z.array(media).default([]),
  variants: z.array(variant).default([]),
  features: z.array(l10n).default([]),
  applications: z.array(l10n).default([]),
  /** Only approved technical attributes, each with its own label and value */
  technical: z.array(z.object({ label: l10n, value: l10n })).default([]),
  storage: l10n.optional(),
  safety: l10n.optional(),
  documents: z.array(document).default([]),
  related: z.array(z.string()).default([]),
  featured: z.boolean().default(false),
  status: publication,
  source: z.string().optional(),
  seo: z.object({ title: l10n.optional(), description: l10n.optional() }).optional(),
});

export type L10nText = z.infer<typeof l10n>;
export type Media = z.infer<typeof media>;
export type Variant = z.infer<typeof variant>;
export type Category = z.infer<typeof category>;
export type Product = z.infer<typeof product>;

export const formatSize = (v: Variant["size"], locale: "ar" | "en") => {
  const units = { L: { ar: "لتر", en: "L" }, mL: { ar: "مل", en: "mL" }, kg: { ar: "كغ", en: "kg" }, g: { ar: "غ", en: "g" }, gal: { ar: "غالون", en: "gal" } } as const;
  const n = new Intl.NumberFormat(locale === "ar" ? "ar-JO" : "en-US").format(v.value);
  return `${n} ${units[v.unit][locale]}`;
};

/** Authoring types (defaults optional) for content files and imports. */
export type ProductInput = z.input<typeof product>;
export type CategoryInput = z.input<typeof category>;
