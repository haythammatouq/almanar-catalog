/**
 * The first page's banners (2026-12-19, after the company owner's example). Each banner is a subject of its own:
 * one picture, one thing to try in it, and the way to its products. The first headline, the three space names and
 * the four promises are the owner's own words; the rest only describes what the picture shows.
 * Pictures: production/blender/scripts/build_banners.py (our own renders with the real packs).
 */
export type L10n = { ar: string; en: string };
export type HeroColor = { id: string; hex: string; name: L10n };

/** Where a banner's button goes: a section of this page, or the catalog filtered to a category, or a brand's popup. */
export type HeroLink = { text: L10n; section?: string; category?: string; brand?: string };

export type Banner = {
  id: "living" | "villa" | "putty" | "roof" | "luxses";
  tab: L10n;
  title: [L10n, L10n];
  body: L10n;
  alt: L10n;
  /** the colour the roller paints with on the way to this banner */
  paint: string;
  /** which part of the picture stays in view when it is cropped: 0 left … 1 right */
  focus: number;
  links: [HeroLink, HeroLink];
};

export const hero = {
  label: { ar: "مجالاتنا", en: "What we make" },
  slide: { ar: "بانر", en: "banner" },
  prev: { ar: "السابق", en: "Previous" },
  next: { ar: "التالي", en: "Next" },
  pause: { ar: "أوقف التنقل التلقائي", en: "Stop moving on by itself" },
  play: { ar: "شغّل التنقل التلقائي", en: "Move on by itself" },

  colorsLabel: { ar: "غيّر لون الجدران", en: "Change the wall colour" },
  /** illustrative colours, not an official range */
  colors: [
    { id: "sage", hex: "#a9b596", name: { ar: "أخضر هادئ", en: "Soft green" } },
    { id: "white", hex: "#f1eee8", name: { ar: "أبيض", en: "White" } },
    { id: "sand", hex: "#d8c3a0", name: { ar: "رملي", en: "Sand" } },
    { id: "clay", hex: "#bf7d62", name: { ar: "طيني", en: "Clay" } },
    { id: "sky", hex: "#9db9cc", name: { ar: "أزرق فاتح", en: "Light blue" } },
    { id: "navy", hex: "#2f4a6b", name: { ar: "كحلي", en: "Navy" } },
  ] satisfies HeroColor[] as HeroColor[],
  timeLabel: { ar: "وقت الصورة", en: "Time of day" },
  day: { ar: "نهار", en: "Day" },
  night: { ar: "ليل", en: "Night" },
  compare: { ar: "اسحب لترى الجدار قبل المعجونة وبعدها", en: "Drag to see the wall before and after" },
  before: { ar: "قبل", en: "Before" },
  after: { ar: "بعد", en: "After" },
  openPack: { ar: "تفاصيل", en: "Details of" },

  banners: [
    {
      id: "living",
      tab: { ar: "مساحات داخلية", en: "Interiors" },
      title: [{ ar: "لون يعبّر عنك…", en: "A colour that speaks for you…" }, { ar: "وجودة تدوم", en: "and quality that lasts" }],
      body: { ar: "خبرة المنار الدولية في صناعة الدهانات والمعاجين منذ 1990.", en: "Al Manar International, making paints and putties since 1990." },
      alt: { ar: "غرفة معيشة (تصوّر ثلاثي الأبعاد) بجدران ملوّنة. لون الجدران:", en: "Living room (3D visualisation) with painted walls. Wall colour:" },
      paint: "#a9b596", focus: 0.6,
      links: [{ text: { ar: "اكتشف مجموعتنا", en: "Explore our range" }, section: "products" }, { text: { ar: "اكتشف الألوان", en: "Explore the colours" }, section: "light" }],
    },
    {
      id: "villa",
      tab: { ar: "واجهات خارجية", en: "Exteriors" },
      title: [{ ar: "واجهة بيتك،", en: "The face of your home," }, { ar: "نهارًا وليلًا", en: "day and night" }],
      body: { ar: "شاهد دهانات الواجهات، أو ادخل البيت ثلاثي الأبعاد ولوّنه بيدك.", en: "See the exterior paints, or walk into the 3D house and paint it yourself." },
      alt: { ar: "فيلا من الحجر والدهان (تصوّر ثلاثي الأبعاد)", en: "A villa in stone and paint (3D visualisation)" },
      paint: "#6f9cc4", focus: 0.42,
      links: [{ text: { ar: "الدهانات الخارجية", en: "Exterior paints" }, category: "exterior-paints" }, { text: { ar: "ادخل البيت ولوّنه", en: "Walk in and paint" }, section: "guide" }],
    },
    {
      id: "putty",
      tab: { ar: "معاجين", en: "Putties" },
      title: [{ ar: "الجدار الأملس", en: "A smooth wall" }, { ar: "يبدأ بالمعجونة", en: "starts with putty" }],
      body: { ar: "اسحب المؤشر على الصورة لترى الجدار نفسه قبل المعجونة والدهان وبعدهما.", en: "Drag across the picture to see the same wall before and after putty and paint." },
      alt: { ar: "جدار متشقق قبل المعجونة، ثم أملس ومدهون، وأمامه عبوة معجونة لوكسيز", en: "A cracked wall, then smooth and painted, with a pail of Luxses Wall Putty in front" },
      paint: "#e3d6c1", focus: 0.8,
      links: [{ text: { ar: "المعاجين وتجهيز الأسطح", en: "Putties and surface preparation" }, category: "wall-preparation" }, { text: { ar: "كيف تختار لبيتك؟", en: "What suits your home?" }, section: "guide" }],
    },
    {
      id: "roof",
      tab: { ar: "عزل مائي", en: "Waterproofing" },
      title: [{ ar: "سطح معزول", en: "A sealed roof" }, { ar: "قبل المطر", en: "before the rain" }],
      body: { ar: "مواد العزل ومقاومة الرطوبة للأسطح، بعبوات من الصغيرة إلى الدرم.", en: "Waterproofing and moisture protection for roofs, from small packs to drums." },
      alt: { ar: "سطح مبنى نصفه مطلي بمادة العزل السوداء، مع رول وعبوة لوكسيز بوليكوت", en: "A flat roof half coated in black waterproofing, with a roller and a pail of Luxses Polycoat" },
      paint: "#2b2826", focus: 0.12,
      links: [{ text: { ar: "منتجات العزل", en: "Waterproofing products" }, category: "waterproofing" }, { text: { ar: "تواصل معنا", en: "Talk to us" }, section: "contact" }],
    },
    {
      id: "luxses",
      tab: { ar: "لوكسيز", en: "Luxses" },
      title: [{ ar: "عائلة لوكسيز", en: "The Luxses family" }, { ar: "من الجدار إلى السطح", en: "from wall to roof" }],
      body: { ar: "دهان ومعجونة وعزل. اضغط على أي عبوة لترى تفاصيلها.", en: "Paint, putty and waterproofing. Press any pail for its details." },
      alt: { ar: "خمس عبوات من لوكسيز على منصّة زرقاء، تتقدّمها عبوة فاينل مات البيضاء", en: "Five Luxses pails on a blue stage, the white Vinyl Matt pail in front" },
      paint: "#1c3566", focus: 0.5,
      links: [{ text: { ar: "كل منتجات لوكسيز", en: "Every Luxses product" }, brand: "luxses" }, { text: { ar: "شاهد الممر ثلاثي الأبعاد", en: "Walk the 3D aisle" }, section: "warehouse" }],
    },
  ] satisfies Banner[] as Banner[],

  shelf: { ar: "اختر ما تحتاجه", en: "Pick what you need" },
  /** one real pack stands for each catalog category */
  shelfPacks: [
    ["interior-paints", "am-22"], ["exterior-paints", "am-08"], ["wall-preparation", "am-12"], ["waterproofing", "am-19"],
    ["decorative-materials", "am-47"], ["gloss-paints", "am-10"], ["metal-primers", "am-05"], ["adhesives", "am-42"],
  ] as [string, string][],

  spacesTitle: { ar: "اكتشف اللون المناسب لمساحتك", en: "Find the colour for your space" },
  spaces: [
    { id: "interior", title: { ar: "المساحات الداخلية", en: "Interior spaces" }, note: { ar: "جرّب الألوان على الجدار", en: "Try colours on the wall" }, section: "light" },
    { id: "exterior", title: { ar: "الواجهات الخارجية", en: "Exterior façades" }, note: { ar: "لوّن البيت ثلاثي الأبعاد", en: "Paint the 3D house" }, section: "guide" },
    { id: "decor", title: { ar: "التشطيبات الديكورية", en: "Decorative finishes" }, note: { ar: "شاهد المواد الديكورية", en: "See the decorative materials" }, category: "decorative-materials" },
  ] as { id: string; title: L10n; note: L10n; section?: string; category?: string }[],

  promises: [
    { id: "since", text: { ar: "خبرة منذ 1990", en: "Experience since 1990" } },
    { id: "quality", text: { ar: "جودة موثوقة", en: "Trusted quality" } },
    { id: "complete", text: { ar: "حلول متكاملة", en: "Complete solutions" } },
    { id: "support", text: { ar: "دعم فني", en: "Technical support" } },
  ] as { id: "since" | "quality" | "complete" | "support"; text: L10n }[],
};
