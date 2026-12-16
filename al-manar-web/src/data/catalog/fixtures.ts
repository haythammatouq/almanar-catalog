import type { ProductInput as Product } from "../schema";

/**
 * DEVELOPMENT FIXTURES — clearly fake, neutral data used only to exercise the
 * catalog UI locally. Excluded from production builds, sitemaps and indexing
 * (see repository.ts). Names are deliberately generic; sizes are dummy values.
 */
const views = [
  { src: "/media/v7/pack_front.webp", width: 500, height: 604 },
  { src: "/media/v7/pack_left.webp", width: 502, height: 604 },
  { src: "/media/v7/pack_right.webp", width: 502, height: 604 },
];
// Placeholder imagery for layout only: the client-supplied reference pack, rendered in 3D.
const pail = (n: number) => ({
  ...views[(n - 1) % views.length],
  alt: { ar: "صورة مرجعية مؤقتة لعبوة، لأغراض التطوير فقط", en: "Temporary reference pack image, for development only" },
  kind: "visualization" as const,
});

const base = { gallery: [], features: [], applications: [], technical: [], documents: [], related: [], status: "fixture" as const, source: "dev-fixture" };

const L = (value: number) => ({ value, unit: "L" as const });
const KG = (value: number) => ({ value, unit: "kg" as const });
const sample = (
  n: number, categoryId: string, sizes: { value: number; unit: "L" | "kg" }[],
  short: { ar: string; en: string }, extra: Partial<Product> = {},
): Product => {
  const nn = String(n).padStart(2, "0");
  const img = pail(((n - 1) % 3) + 1);
  return {
    ...base, id: `fx-${nn}`, slug: `dev-sample-${nn}`, categoryId,
    name: { ar: `عينة تطوير ${nn}`, en: `Dev sample ${nn}` },
    short,
    image: img, gallery: [img, pail((n % 3) + 1), pail(((n + 1) % 3) + 1)],
    variants: sizes.map((sz) => ({ id: `${nn}-${sz.value}${sz.unit}`, size: sz })),
    ...extra,
  };
};

const note = (ar: string, en: string) => ({ ar: `بيانات وهمية: ${ar}`, en: `Dummy data: ${en}` });

/** Clearly fake development samples that fill the layout. Never real products. */
export const fixtures: Product[] = [
  sample(1, "interior", [L(1), L(4), L(18)], note("لاختبار بطاقة بثلاثة أحجام.", "tests a card with three sizes."), { featured: true }),
  sample(2, "interior", [L(4), L(18)], note("لاختبار البحث بالعربية.", "tests Arabic search.")),
  sample(3, "exterior", [L(18)], note("لاختبار حجم واحد مختار تلقائيًا.", "tests a single, preselected size.")),
  sample(4, "exterior", [L(4), L(18)], note("لاختبار التصفية حسب الفئة.", "tests category filtering.")),
  sample(5, "putties", [KG(5), KG(25)], note("لاختبار الأحجام بالوزن.", "tests weight-based sizes.")),
  sample(6, "putties", [KG(25)], note("لاختبار التصفية حسب الحجم.", "tests size filtering.")),
  sample(7, "primers", [L(1), L(4)], note("لاختبار الأحجام الصغيرة.", "tests small sizes.")),
  sample(8, "decorative", [L(1)], note("لاختبار فئة إضافية.", "tests an additional category.")),
  sample(9, "specialty", [L(4)], note("لاختبار شبكة كاملة.", "tests a full grid.")),
  sample(10, "primers", [L(18)], note("لاختبار الصفوف الأخيرة.", "tests the last row.")),
];
