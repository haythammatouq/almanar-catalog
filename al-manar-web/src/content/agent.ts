/** The "become our agent" invitation, shown once to visitors with their country's name. {country} is filled in. */
export const agent = {
  kicker: { ar: "منارتنا تصل إلى", en: "Our light reaches" },
  title: { ar: "كن وكيلاً للمنار الدولية", en: "Become Al Manar International's agent" },
  titleHome: { ar: "كن موزّعاً معتمداً للمنار الدولية", en: "Become an Al Manar International distributor" },
  in: { ar: "في", en: "in" },
  body: {
    ar: "{brands} علامات تجارية و{products} منتجاً من الدهانات والمعاجين ومواد العزل، من الأردن منذ 1990. نبحث عن شركاء يحملونها إلى {country}.",
    en: "{brands} brands and {products} products in paints, putties and waterproofing, from Jordan since 1990. We are looking for partners to bring them to {country}.",
  },
  cta: { ar: "استفسر عن شراكتنا عبر واتساب", en: "Ask about partnering with us on WhatsApp" },
  later: { ar: "ليس الآن", en: "Not now" },
  close: { ar: "إغلاق", en: "Close" },
  guessed: { ar: "حدّدنا بلدك من إعدادات جهازك", en: "We picked your country from your device settings" },
  change: { ar: "غيّر البلد", en: "Change country" },
  message: {
    ar: "مرحباً، أرغب أن أكون وكيلاً للمنار الدولية في {country}. أودّ معرفة شروط الوكالة والمنتجات المتاحة.",
    en: "Hello, I would like to become Al Manar International's agent in {country}. I'd like to know the agency terms and the available products.",
  },
} as const;
