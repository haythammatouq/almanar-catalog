import type { CategoryInput as Category } from "../schema";

/**
 * Category TEMPLATES from master spec section 12 — not confirmed product lines.
 * Status "draft": never shown publicly until the client approves them and real
 * products exist. Change status to "published" only with approved data.
 */
export const categories: Category[] = [
  { id: "interior", slug: "interior-paints", order: 1, status: "draft", source: "spec-template",
    name: { ar: "الدهانات الداخلية", en: "Interior Paints" } },
  { id: "exterior", slug: "exterior-paints", order: 2, status: "draft", source: "spec-template",
    name: { ar: "الدهانات الخارجية", en: "Exterior Paints" } },
  { id: "putties", slug: "putties-fillers", order: 3, status: "draft", source: "spec-template",
    name: { ar: "المعاجين", en: "Putties & Fillers" } },
  { id: "primers", slug: "primers-sealers", order: 4, status: "draft", source: "spec-template",
    name: { ar: "الدهانات التأسيسية", en: "Primers & Sealers" } },
  { id: "decorative", slug: "decorative-paints", order: 5, status: "draft", source: "spec-template",
    name: { ar: "الدهانات الديكورية", en: "Decorative Paints" } },
  { id: "specialty", slug: "specialty-coatings", order: 6, status: "draft", source: "spec-template",
    name: { ar: "الطلاءات المتخصصة", en: "Specialty Coatings" } },
];
