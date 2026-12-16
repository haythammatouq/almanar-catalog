import type { L10n } from "@/i18n/config";
import { about, headlines } from "./company";

/**
 * V10 "Light reveals colour" homepage copy. Facts come only from company.ts (client-supplied, spec §13).
 * Headlines are the spec §5 creative proposals: editable, not registered slogans.
 */
export const v10 = {
  hero: {
    kicker: { ar: "منذ 1995 · عمّان", en: "Since 1995 · Amman" } satisfies L10n,
    lines: [
      { ar: "أكثر من لون…", en: "Beyond Color." },
      { ar: "جودة تصنع الفرق.", en: "Built on Trust." },
    ] satisfies L10n[],
    support: headlines.supporting,
    products: { ar: "استكشف المنتجات", en: "Explore the products" } satisfies L10n,
    story: { ar: "اكتشف قصتنا", en: "Discover our story" } satisfies L10n,
    scroll: { ar: "مرّر للأسفل", en: "Scroll" } satisfies L10n,
  },
  chapters: {
    origin: {
      label: { ar: "قصتنا", en: "Our story" } satisfies L10n,
      title: { ar: "من هنا بدأت المسيرة.", en: "Where the journey began." } satisfies L10n,
      body: about.paragraphs[0],
      place: { ar: "صناعة أردنية منذ عام", en: "Made in Jordan since" } satisfies L10n,
    },
    craft: {
      label: { ar: "الجودة", en: "Quality" } satisfies L10n,
      title: { ar: "الجودة تبدأ من التفاصيل.", en: "Quality starts in the details." } satisfies L10n,
      body: about.paragraphs[1],
      caption: {
        ar: "تصوّر ثلاثي الأبعاد للمعاينة الداخلية، وليس تصويرًا لمنتج فعلي.",
        en: "3D visualisation for internal preview, not a photograph of an actual product.",
      } satisfies L10n,
      pick: { ar: "اختر لونًا، وشاهده يُسكب.", en: "Pick a colour and watch it pour." } satisfies L10n,
      alt: {
        ar: "تصوّر ثلاثي الأبعاد: عبوة دهان تسكب اللون المختار على مكتب في استوديو مضاء بنور النهار.",
        en: "3D visualisation: a paint pail pours the chosen colour onto a desk in a daylit studio.",
      } satisfies L10n,
    },
    purpose: {
      label: { ar: "رؤيتنا ورسالتنا", en: "Vision & mission" } satisfies L10n,
      vision: about.vision,
      mission: about.mission,
    },
    values: {
      label: { ar: "قيمنا", en: "Our values" } satisfies L10n,
      title: { ar: "خمس قيم، لون واحد: الثقة.", en: "Five values. One colour: trust." } satisfies L10n,
      items: about.values,
    },
    light: {
      label: { ar: "النور واللون", en: "Light & colour" } satisfies L10n,
      title: { ar: "النور يكشف اللون.", en: "Light reveals colour." } satisfies L10n,
      intro: {
        ar: "حرّك الضوء في الغرفة، واختر من مكتبة الألوان لترى الجدار يتحوّل إلى لمسة نهائية.",
        en: "Move the light through the room and choose from the colour library to watch the wall become a finished surface.",
      } satisfies L10n,
      touch: { ar: "المس الجدار واسحب لتحريك الضوء.", en: "Touch and drag the wall to move the light." } satisfies L10n,
      swatches: { ar: "ألوان توضيحية", en: "Illustrative colours" } satisfies L10n,
      fill: { ar: "اطلِ الجدار كاملًا", en: "Paint the whole wall" } satisfies L10n,
      unfill: { ar: "أعد الضوء", en: "Back to the light" } satisfies L10n,
      note: {
        ar: "الألوان المعروضة توضيحية، وقد تختلف عن عيّنات الدهان الفعلية. ليست قائمة ألوان رسمية من المؤسسة.",
        en: "On-screen colours are illustrative and may differ from physical paint samples. They are not an official Al Manar colour range.",
      } satisfies L10n,
      alt: {
        ar: "غرفة معيشة توضيحية (تصوّر ثلاثي الأبعاد): يتلوّن الجدار الخلفي حيث يقع الضوء. اللون:",
        en: "Illustrative living room (3D visualisation): the back wall takes the colour where the light falls. Colour:",
      } satisfies L10n,
    },
    deck: {
      label: { ar: "مكتبة الألوان", en: "Colour library" } satisfies L10n,
      search: { ar: "ابحث باسم اللون أو الكود", en: "Search by name or code" } satisfies L10n,
      families: { ar: "عائلات الألوان", en: "Colour families" } satisfies L10n,
      colors: { ar: "الألوان", en: "Colours" } satisfies L10n,
      all: { ar: "الكل", en: "All" } satisfies L10n,
      prev: { ar: "العائلات السابقة", en: "Previous families" } satisfies L10n,
      next: { ar: "المزيد من العائلات", en: "More families" } satisfies L10n,
      results: { ar: (n: number) => `${n} من 120 لونًا`, en: (n: number) => `${n} of 120 colours` },
      empty: { ar: "لا يوجد لون بهذا الاسم أو الكود.", en: "No colour matches that name or code." } satisfies L10n,
      selected: { ar: "اللون المختار", en: "Selected colour" } satisfies L10n,
      code: { ar: "الكود", en: "Code" } satisfies L10n,
      copy: { ar: "انسخ الكود", en: "Copy code" } satisfies L10n,
      copied: { ar: "تم النسخ", en: "Copied" } satisfies L10n,
      ask: { ar: "اسأل عن لون قريب", en: "Ask about a close shade" } satisfies L10n,
      askMessage: {
        ar: (name: string, hex: string) => `مرحبًا، أرغب بالاستفسار عن لون قريب من «${name}» (${hex}).`,
        en: (name: string, hex: string) => `Hello, I'd like to ask about a shade close to "${name}" (${hex}).`,
      },
      codeNote: {
        ar: "الكود المعروض هو الكود الرقمي للون على الشاشة (HEX / RGB)، وليس رقم منتج.",
        en: "The code shown is the colour's on-screen value (HEX / RGB), not a product number.",
      } satisfies L10n,
    },
    partners: {
      label: { ar: "شركاؤنا", en: "Who we serve" } satisfies L10n,
      title: { ar: "نعمل من أجل شركائنا.", en: "We work for our partners." } satisfies L10n,
      items: about.audiences,
    },
  },
  products: {
    label: { ar: "منتجاتنا", en: "Products" } satisfies L10n,
    title: { ar: "مجموعة المنتجات", en: "The Collection" } satisfies L10n,
    line: { ar: "الدهانات والمعاجين ومواد التشطيب، في مجموعة واحدة.", en: "Paints, putties and finishing materials, in one collection." } satisfies L10n,
  },
  contact: {
    label: { ar: "تواصل معنا", en: "Contact" } satisfies L10n,
    title: { ar: "لنصنع النجاح معًا.", en: "Let’s build success together." } satisfies L10n,
    closing: about.closing,
  },
  /** Illustrative chapter paints, keyed to the --p-* tokens. Not an official colour range. */
  paints: [
    { id: "terracotta", hex: "#B5523B", name: { ar: "تيراكوتا", en: "Terracotta" } },
    { id: "teal", hex: "#1F6F6B", name: { ar: "أزرق مخضرّ", en: "Deep teal" } },
    { id: "ochre", hex: "#C8922E", name: { ar: "مغرة", en: "Ochre" } },
    { id: "ultramarine", hex: "#2B3F8F", name: { ar: "لازوردي", en: "Ultramarine" } },
    { id: "olive", hex: "#6B6B3A", name: { ar: "زيتوني", en: "Olive" } },
  ],
};
