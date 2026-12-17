import type { L10n } from "@/i18n/config";

/**
 * Corporate narrative. Arabic is the authoritative client-supplied copy
 * (master spec section 13). English is a working translation pending approval.
 * Do not add dates, numbers or achievements that are not in the source.
 */
export const about = {
  tagline: {
    ar: "خبرة تمتد منذ عام 1990… جودة نبني بها الثقة ونصنع بها الفرق.",
    en: "Expertise since 1990… quality on which we build trust and make the difference.",
  },
  paragraphs: [
    {
      ar: "تُعد مؤسسة المنار الدولية لصناعة الدهانات والمعاجين من المؤسسات الصناعية الأردنية التي تمتلك مسيرة تمتد منذ عام 1990 في مجال صناعة الدهانات والمعاجين، حيث انطلقت برؤية طموحة تهدف إلى تقديم منتجات عالية الجودة تلبي احتياجات الأسواق وتواكب تطورات قطاع البناء والتشطيبات.",
      en: "Al Manar International Paints & Putties Establishment is a Jordanian industrial establishment whose journey in manufacturing paints and putties dates back to 1990. It began with an ambitious vision: to deliver high-quality products that meet market needs and keep pace with developments in the construction and finishing sector.",
    },
    {
      ar: "على مدار أكثر من ثلاثة عقود، حرصت المؤسسة على ترسيخ مكانتها من خلال الاهتمام بجودة التصنيع، وتطوير المنتجات، واختيار المواد الخام بعناية، بما يضمن تقديم حلول عملية تجمع بين الأداء المتميز والموثوقية والقيمة الحقيقية للعملاء.",
      en: "For more than three decades, the establishment has strengthened its position through close attention to manufacturing quality, product development and the careful selection of raw materials, delivering practical solutions that combine outstanding performance, reliability and real value for customers.",
    },
    {
      ar: "نعمل برؤية تقوم على التطوير المستمر والابتكار ومواكبة أحدث التوجهات في صناعة الدهانات ومواد التشطيب، مع الالتزام بتقديم منتجات تلبي تطلعات المقاولين، وشركات الإنشاءات، ومحلات مواد البناء، والموزعين، والأفراد.",
      en: "We work with a vision built on continuous development, innovation and keeping pace with the latest trends in paints and finishing materials, committed to products that meet the expectations of contractors, construction companies, building-materials stores, distributors and individuals.",
    },
  ] satisfies L10n[],
  vision: {
    title: { ar: "رؤيتنا", en: "Our vision" },
    body: {
      ar: "أن نكون من المؤسسات الصناعية الرائدة في صناعة الدهانات والمعاجين في الأردن والمنطقة، وأن نساهم في تطوير قطاع الدهانات ومواد البناء من خلال الجودة والابتكار والاستمرارية.",
      en: "To be among the leading industrial establishments in paints and putties manufacturing in Jordan and the region, and to contribute to developing the paints and building-materials sector through quality, innovation and continuity.",
    },
  },
  mission: {
    title: { ar: "رسالتنا", en: "Our mission" },
    body: {
      ar: "تقديم منتجات صناعية موثوقة تجمع بين الجودة والكفاءة والتطوير المستمر، وبناء علاقات طويلة الأمد مع عملائنا وشركائنا قائمة على الثقة والمصداقية.",
      en: "To provide reliable industrial products that combine quality, efficiency and continuous development, and to build long-term relationships with our customers and partners founded on trust and credibility.",
    },
  },
  values: [
    { id: "quality", title: { ar: "الجودة", en: "Quality" }, body: { ar: "الالتزام بمعايير الجودة في مختلف مراحل التصنيع.", en: "Commitment to quality standards at every stage of manufacturing." } },
    { id: "trust", title: { ar: "الثقة", en: "Trust" }, body: { ar: "بناء علاقات مستدامة مع العملاء والشركاء.", en: "Building lasting relationships with customers and partners." } },
    { id: "development", title: { ar: "التطوير", en: "Development" }, body: { ar: "مواكبة التقنيات الحديثة وتطوير المنتجات باستمرار.", en: "Keeping pace with modern technologies and continuously developing our products." } },
    { id: "innovation", title: { ar: "الابتكار", en: "Innovation" }, body: { ar: "تقديم حلول ومنتجات تلبي احتياجات السوق المتغيرة.", en: "Offering solutions and products that meet changing market needs." } },
    { id: "commitment", title: { ar: "الالتزام", en: "Commitment" }, body: { ar: "الحرص على رضا العملاء وتلبية تطلعاتهم.", en: "Dedication to customer satisfaction and meeting their expectations." } },
  ],
  audiences: [
    { ar: "التجار", en: "Merchants" },
    { ar: "الموزعون", en: "Distributors" },
    { ar: "المقاولون", en: "Contractors" },
    { ar: "شركات الإنشاءات", en: "Construction companies" },
    { ar: "محلات مواد البناء", en: "Building-materials stores" },
    { ar: "الأفراد", en: "Individuals" },
  ] satisfies L10n[],
  location: {
    title: { ar: "موقعنا", en: "Our location" },
    body: { ar: "عمّان، المملكة الأردنية الهاشمية.", en: "Amman, Hashemite Kingdom of Jordan." },
  },
  closing: {
    ar: "المنار الدولية… خبرة عريقة، جودة مستمرة، وثقة تُبنى منذ عام 1990.",
    en: "Al Manar International… deep-rooted expertise, consistent quality and trust built since 1990.",
  },
};

/** Homepage headlines (V8 brief). Editable copy, not registered slogans. */
export const headlines = {
  since: { ar: "منذ 1990", en: "Since 1990" },
  primary: { ar: "جودة تتجاوز اللون.", en: "Quality beyond colour." },
  v8: { ar: "أكثر من لون… إرث من الجودة.", en: "Beyond Color. A Legacy of Quality." },
  alternative: { ar: "منذ 1990، نصنع الفرق في كل سطح.", en: "Since 1990, making the difference on every surface." },
  v7: { ar: "نصنع الجودة… ونمنح الأسطح حياة.", en: "More Than Color. A Legacy of Quality." },
  supporting: {
    ar: "مؤسسة المنار الدولية لصناعة الدهانات والمعاجين، خبرة تمتد منذ عام 1990.",
    en: "Al Manar International Paints & Putties Establishment, with experience dating back to 1990.",
  },
  madeIn: { ar: "صناعة أردنية منذ عام 1990", en: "Made in Jordan since 1990" },
};
