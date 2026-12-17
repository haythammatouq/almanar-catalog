import type { L10n } from "@/i18n/config";
import { about } from "./company";

/**
 * V7 "The Art of Color" storyboard: 18 scenes over the scroll-controlled product film
 * (production/blender/scripts/build_v7_scene.py, 240 frames).
 *   frames   1-63  closed pack, orbit, label close-up
 *   frames  64-99  lid separation and elevation
 *   frames 100-121 paint material reveal
 *   frames 122-149 controlled tilt
 *   frames 150-204 Mantaflow pour, contact, spreading
 *   frames 205-240 roller application, architectural reveal
 * `range` is scroll progress of the pinned section; `frames` the span each scene scrubs.
 * `variant` gives each scene its own composition and motion (see story.css).
 * All copy comes from the official company narrative; nothing is invented.
 */
export type ChapterId = "identity" | "story" | "making" | "vision" | "values" | "partners";

export type Variant =
  | "title" | "product" | "year" | "heritage" | "counter" | "editorial" | "reveal" | "material"
  | "panel-dark" | "panel-light" | "value" | "partners" | "closing" | "universe";

export type Scene = {
  id: string;
  chapter: ChapterId;
  range: [number, number];
  frames: [number, number];
  /** horizontal crop focus for narrow screens: 0 = left edge of the frame, 1 = right */
  focus: number;
  variant: Variant;
  kicker?: L10n;
  title: L10n;
  body?: L10n;
  numeral?: string;
  items?: L10n[];
  /** accent colour for value scenes */
  swatch?: string;
};

export const FRAME_COUNT = 240;

export const chapters: { id: ChapterId; label: L10n }[] = [
  { id: "identity", label: { ar: "الهوية", en: "Identity" } },
  { id: "story", label: { ar: "قصتنا", en: "Our story" } },
  { id: "making", label: { ar: "الصناعة", en: "The making" } },
  { id: "vision", label: { ar: "الرؤية والرسالة", en: "Vision & mission" } },
  { id: "values", label: { ar: "قيمنا", en: "Our values" } },
  { id: "partners", label: { ar: "شركاؤنا", en: "Partners" } },
];

const v = about.values;
const p = about.paragraphs;

type Draft = Omit<Scene, "range"> & { weight: number };

const drafts: Draft[] = [
  { id: "s01-identity", chapter: "identity", weight: 4.5, frames: [1, 12], focus: 0.5, variant: "title",
    title: { ar: "مؤسسة المنار الدولية لصناعة الدهانات والمعاجين", en: "Al Manar International Paints & Putties Establishment" },
    body: about.tagline },
  { id: "s02-product", chapter: "identity", weight: 5.5, frames: [12, 30], focus: 0.5, variant: "product",
    kicker: { ar: "المنتج", en: "The product" },
    title: { ar: "منتجات تلبي احتياجات الأسواق.", en: "Products made for real market needs." },
    body: { ar: "دهانات ومعاجين تواكب تطورات قطاع البناء والتشطيبات.", en: "Paints and putties that keep pace with the construction and finishing sector." } },
  { id: "s03-1990", chapter: "story", weight: 6, frames: [30, 40], focus: 0.55, variant: "year", numeral: "1990",
    title: { ar: "من هنا بدأت المسيرة.", en: "Where the journey began." },
    body: { ar: "انطلقت المؤسسة عام 1990 برؤية طموحة.", en: "The establishment began in 1990 with an ambitious vision." } },
  { id: "s04-heritage", chapter: "story", weight: 5.5, frames: [40, 50], focus: 0.5, variant: "heritage",
    kicker: { ar: "إرث صناعي أردني", en: "Jordanian industrial heritage" },
    title: { ar: "مؤسسة صناعية أردنية.", en: "A Jordanian industrial establishment." },
    body: p[0] },
  { id: "s05-experience", chapter: "story", weight: 5.5, frames: [50, 58], focus: 0.5, variant: "counter", numeral: "30",
    title: { ar: "أكثر من ثلاثة عقود من الخبرة.", en: "More than three decades of experience." },
    body: { ar: "على مدار أكثر من ثلاثة عقود، حرصت المؤسسة على ترسيخ مكانتها.", en: "For more than three decades, the establishment has strengthened its position." } },
  { id: "s06-philosophy", chapter: "making", weight: 6, frames: [58, 64], focus: 0.45, variant: "editorial",
    kicker: { ar: "فلسفة التصنيع", en: "Manufacturing philosophy" },
    title: { ar: "ثلاثة أسس نبني عليها.", en: "Three foundations we build on." },
    items: [
      { ar: "جودة التصنيع", en: "Manufacturing quality" },
      { ar: "تطوير المنتجات", en: "Product development" },
      { ar: "اختيار المواد الخام بعناية", en: "Careful selection of raw materials" },
    ] },
  { id: "s07-opening", chapter: "making", weight: 7, frames: [64, 99], focus: 0.5, variant: "reveal",
    kicker: { ar: "لحظة الكشف", en: "The reveal" },
    title: { ar: "الجودة تبدأ من الداخل.", en: "Quality begins inside." } },
  { id: "s08-material", chapter: "making", weight: 5.5, frames: [100, 121], focus: 0.5, variant: "material",
    kicker: { ar: "المادة", en: "The material" },
    title: { ar: "أداء، موثوقية، وقيمة حقيقية.", en: "Performance, reliability and real value." },
    body: { ar: "حلول عملية تجمع بين الأداء المتميز والموثوقية والقيمة الحقيقية للعملاء.", en: "Practical solutions that combine outstanding performance, reliability and real value for customers." } },
  { id: "s09-vision", chapter: "vision", weight: 7, frames: [122, 136], focus: 0.62, variant: "panel-dark",
    title: about.vision.title, body: about.vision.body },
  { id: "s10-mission", chapter: "vision", weight: 7, frames: [136, 150], focus: 0.62, variant: "panel-light",
    title: about.mission.title, body: about.mission.body },
  { id: "s11-quality", chapter: "values", weight: 4.5, frames: [150, 162], focus: 0.62, variant: "value", swatch: "var(--am-orange)", title: v[0].title, body: v[0].body },
  { id: "s12-trust", chapter: "values", weight: 4.5, frames: [162, 174], focus: 0.66, variant: "value", swatch: "var(--am-amber)", title: v[1].title, body: v[1].body },
  { id: "s13-development", chapter: "values", weight: 4.5, frames: [174, 186], focus: 0.68, variant: "value", swatch: "var(--am-forest-3)", title: v[2].title, body: v[2].body },
  { id: "s14-innovation", chapter: "values", weight: 5, frames: [186, 198], focus: 0.7, variant: "value", swatch: "#456779", title: v[3].title, body: v[3].body },
  { id: "s15-commitment", chapter: "values", weight: 6, frames: [198, 212], focus: 0.4, variant: "value", swatch: "var(--am-orange-deep)", title: v[4].title, body: v[4].body },
  { id: "s16-partners", chapter: "partners", weight: 7, frames: [212, 226], focus: 0.45, variant: "partners",
    kicker: { ar: "شركاؤنا", en: "Our partners" },
    title: { ar: "منتجات تلبي تطلعات شركائنا.", en: "Products that meet our partners' expectations." },
    items: about.audiences },
  { id: "s17-legacy", chapter: "partners", weight: 5, frames: [226, 236], focus: 0.6, variant: "closing", numeral: "1990",
    title: about.closing },
  { id: "s18-universe", chapter: "partners", weight: 4, frames: [236, 240], focus: 0.6, variant: "universe",
    kicker: { ar: "عالم منتجات المنار الدولية", en: "The Al Manar International product world" },
    title: { ar: "اكتشف مجموعتنا.", en: "Discover the collection." } },
];

const total = drafts.reduce((a, d) => a + d.weight, 0);
let acc = 0;
export const scenes: Scene[] = drafts.map(({ weight, ...d }) => {
  const start = acc / total;
  acc += weight;
  return { ...d, range: [start, acc / total] as [number, number] };
});

/** Deterministic progress -> frame mapping (piecewise linear per scene). */
export function frameAt(progress: number): number {
  const t = Math.min(Math.max(progress, 0), 0.999999);
  const s = scenes.find((x) => t >= x.range[0] && t < x.range[1]) ?? scenes[scenes.length - 1];
  const local = (t - s.range[0]) / (s.range[1] - s.range[0]);
  return Math.round(s.frames[0] + (s.frames[1] - s.frames[0]) * local);
}

export function sceneIndexAt(progress: number): number {
  const t = Math.min(Math.max(progress, 0), 0.999999);
  const i = scenes.findIndex((x) => t >= x.range[0] && t < x.range[1]);
  return i < 0 ? scenes.length - 1 : i;
}

/** progress within the active scene, 0..1 */
export function sceneLocalAt(progress: number): number {
  const t = Math.min(Math.max(progress, 0), 0.999999);
  const s = scenes[sceneIndexAt(t)];
  return (t - s.range[0]) / (s.range[1] - s.range[0]);
}
