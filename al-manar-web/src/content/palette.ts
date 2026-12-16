import type { L10n } from "@/i18n/config";

/**
 * V10 colour library: 12 families x 10 colours, light to dark, for the light wall and the pour.
 * ILLUSTRATIVE ONLY: these are screen colours for previewing, not an official Al Manar range.
 * The "code" shown on the page is the colour's own HEX/RGB value, never a product code
 * (no product codes exist yet). Replace or extend with the client's approved range when supplied.
 */
export type PaletteColor = { id: string; hex: string; name: L10n; family: string };
export type PaletteFamily = { id: string; name: L10n; colors: PaletteColor[] };

type Row = [hex: string, ar: string, en: string];
const fam = (id: string, ar: string, en: string, rows: Row[]): PaletteFamily => ({
  id,
  name: { ar, en },
  colors: rows.map(([hex, nar, nen], i) => ({ id: `${id}-${String(i + 1).padStart(2, "0")}`, hex, name: { ar: nar, en: nen }, family: id })),
});

export const palette: PaletteFamily[] = [
  fam("whites", "الأبيض والعاجي", "Whites & ivories", [
    ["#F7F5F0", "أبيض ناصع", "Pure white"], ["#F4EFE4", "عاجي", "Ivory"], ["#F1EBDD", "قشدي", "Cream"],
    ["#EEE8DC", "مرمري", "Alabaster"], ["#ECE9E2", "خزفي", "Porcelain"], ["#EAE2D2", "كتّاني", "Linen"],
    ["#E8E3D8", "طباشيري", "Chalk"], ["#E6DCC8", "حليب اللوز", "Almond milk"], ["#E2DDD2", "أبيض حجري", "Stone white"],
    ["#DDD5C4", "صدفي", "Seashell"],
  ]),
  fam("neutrals", "المحايدة الدافئة", "Warm neutrals", [
    ["#DDD6CB", "ضباب دافئ", "Warm mist"], ["#D3CABC", "رمادي بيجي", "Greige"], ["#CABFAF", "معجوني", "Putty"],
    ["#BFB4A3", "حجر الوادي", "Valley stone"], ["#B5A897", "فطري", "Mushroom"], ["#A99B89", "تاوبي", "Taupe"],
    ["#9C8E7D", "خشب الطوف", "Driftwood"], ["#8C7E6E", "رمادي بني", "Mink"], ["#776A5C", "جوزي", "Walnut grey"],
    ["#5F5448", "بُنّي دخاني", "Smoked umber"],
  ]),
  fam("sand", "البيج والرملي", "Sand & beige", [
    ["#EFE3CC", "رمل الشاطئ", "Beach sand"], ["#E8D7B8", "شوفاني", "Oat"], ["#E0CDA8", "رملي", "Sand"],
    ["#D8C3A0", "بيج حجري", "Stone beige"], ["#D1B793", "قمحي", "Wheat"], ["#C7A780", "صحراوي", "Desert"],
    ["#BC9A72", "جملي", "Camel"], ["#AE8B63", "كراميل فاتح", "Light caramel"], ["#9C7A55", "قرفة", "Cinnamon"],
    ["#86684A", "بلّوطي", "Oak"],
  ]),
  fam("gold", "الذهبي والمغرة", "Gold & ochre", [
    ["#F3E5BC", "زبدي", "Butter"], ["#EDD69A", "قشّي", "Straw"], ["#E4C47A", "عسل فاتح", "Light honey"],
    ["#D9AE5C", "عسلي", "Honey"], ["#D7A84A", "زعفراني", "Saffron"], ["#C8922E", "مغرة", "Ochre"],
    ["#B8975A", "ذهبي عتيق", "Antique gold"], ["#A68B58", "نحاسي أصفر", "Brass"], ["#9A7430", "خردلي", "Mustard"],
    ["#7E5E26", "برونزي", "Bronze"],
  ]),
  fam("earth", "التيراكوتا والطين", "Terracotta & clay", [
    ["#EDCFBC", "طين وردي", "Pink clay"], ["#E2B79D", "مشمشي", "Apricot"], ["#D49B7C", "طوب لبن", "Adobe"],
    ["#C8835F", "طيني", "Clay"], ["#BD6E4D", "فخاري", "Pottery"], ["#B5523B", "تيراكوتا", "Terracotta"],
    ["#A2492F", "صدئي", "Rust"], ["#8E4A2F", "سيينا", "Sienna"], ["#76402B", "قرميدي", "Brick"],
    ["#5E3526", "كاكاو", "Cocoa"],
  ]),
  fam("reds", "الأحمر والنبيذي", "Reds & wines", [
    ["#E9C2BC", "ورد مجفف", "Dried rose"], ["#D99A92", "مرجاني باهت", "Faded coral"], ["#C9675C", "مرجاني", "Coral"],
    ["#B8463D", "أحمر رمّاني", "Pomegranate"], ["#A33532", "قرمزي", "Crimson"], ["#8A2E33", "ياقوتي", "Garnet"],
    ["#722F37", "نبيذي", "Wine"], ["#6B2737", "ميرلو", "Merlot"], ["#5A1A2B", "بوردو", "Bordeaux"],
    ["#45141F", "توت داكن", "Dark mulberry"],
  ]),
  fam("rose", "الوردي والخوخي", "Rose & peach", [
    ["#F6E3DC", "وردي خجول", "Blush"], ["#F1D5C8", "خوخي فاتح", "Pale peach"], ["#EFD0B9", "خوخي", "Peach"],
    ["#E8C0B4", "وردي ترابي", "Earthy pink"], ["#DDAFA5", "زهر اللوز", "Almond blossom"], ["#D19A94", "وردي عتيق", "Antique rose"],
    ["#C08A8A", "خشب الورد", "Rosewood"], ["#AD7A7E", "توتي", "Berry"], ["#9B6670", "موف دافئ", "Warm mauve"],
    ["#7E5059", "برقوقي", "Plum"],
  ]),
  fam("violet", "البنفسجي والليلكي", "Violet & lilac", [
    ["#ECE6EE", "لافندر ضبابي", "Lavender mist"], ["#DACFE1", "ليلكي", "Lilac"], ["#C8BAD3", "خزامى", "Lavender"],
    ["#B4A4C2", "بنفسج فاتح", "Soft violet"], ["#9C8AAE", "ليلكي عميق", "Deep lilac"], ["#857397", "أرجواني رمادي", "Heather"],
    ["#6E6A78", "غسقي", "Dusk"], ["#5E4E6E", "باذنجاني", "Aubergine"], ["#4A3A5A", "بنفسجي ملكي", "Royal violet"],
    ["#35293F", "ليل بنفسجي", "Violet night"],
  ]),
  fam("blues", "الأزرق والكحلي", "Blues & navies", [
    ["#E4ECF2", "سماء الصباح", "Morning sky"], ["#C9D7E1", "أزرق بودري", "Powder blue"], ["#B4C3D1", "أزرق ضبابي", "Mist blue"],
    ["#93A9BE", "أزرق الأفق", "Horizon"], ["#6F8AA6", "دنيم", "Denim"], ["#4A6078", "أزرق أردوازي", "Slate blue"],
    ["#2B3F8F", "لازوردي", "Ultramarine"], ["#2C4363", "أزرق حبري", "Ink blue"], ["#1F2F55", "كحلي ملكي", "Royal navy"],
    ["#101D35", "كحلي ليلي", "Midnight navy"],
  ]),
  fam("teal", "الفيروزي والبترولي", "Teal & aqua", [
    ["#DDEDEA", "رذاذ البحر", "Sea spray"], ["#BEDCD6", "زبرجدي", "Aqua"], ["#9CC6BF", "فيروزي هادئ", "Soft turquoise"],
    ["#74ABA4", "أخضر بحري", "Sea green"], ["#4F8E88", "يشمي", "Jade"], ["#2F7A75", "فيروزي عميق", "Deep turquoise"],
    ["#1F6F6B", "أزرق مخضرّ", "Teal"], ["#1A5C5A", "بترولي", "Petrol"], ["#174A4A", "طاووسي", "Peacock"],
    ["#11393A", "أعماق البحر", "Deep sea"],
  ]),
  fam("greens", "الأخضر والزيتوني", "Greens & olives", [
    ["#E6EBDD", "نعناعي باهت", "Pale mint"], ["#D0E0D4", "نعناعي", "Mint"], ["#C2CCB3", "شاي أخضر", "Green tea"],
    ["#A3AE95", "مريمية", "Sage"], ["#8C958A", "أخضر دخاني", "Smoke green"], ["#7E9483", "أوكالبتوس", "Eucalyptus"],
    ["#6E7350", "زيتوني", "Olive"], ["#4E5B3E", "طحلبي", "Moss"], ["#1F5C4A", "زمردي", "Emerald"],
    ["#103C32", "زمردي ملكي", "Royal emerald"],
  ]),
  fam("greys", "الرمادي والفحمي", "Greys & charcoal", [
    ["#E3E3E0", "رمادي لؤلؤي", "Pearl grey"], ["#CFCFCB", "فضي", "Silver"], ["#BAB8B3", "رمادي حمامي", "Dove grey"],
    ["#A9A59E", "خرساني", "Concrete"], ["#9E9C97", "رمادي الرماد", "Ash"], ["#7D8085", "قصديري", "Pewter"],
    ["#62666B", "رمادي العاصفة", "Storm grey"], ["#4B4E53", "غرافيت", "Graphite"], ["#34373B", "فحمي", "Charcoal"],
    ["#1F2022", "أونيكس", "Onyx"],
  ]),
];

export const paletteColors: PaletteColor[] = palette.flatMap((f) => f.colors);
export const colorById = (id: string) => paletteColors.find((c) => c.id === id);

/** "#B5523B" -> "181, 82, 59" */
export function hexToRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

/** Relative luminance (sRGB), for choosing readable text on a colour chip. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** Arabic and English search over names, family names and the code (with or without #). */
export function searchPalette(query: string): PaletteColor[] {
  const q = query.trim().toLowerCase().replace(/^#/, "");
  if (!q) return paletteColors;
  const norm = (s: string) => s.toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
  const nq = norm(q);
  const famName = Object.fromEntries(palette.map((f) => [f.id, norm(f.name.ar + " " + f.name.en)]));
  return paletteColors.filter((c) =>
    c.hex.toLowerCase().slice(1).startsWith(q) ||
    norm(c.name.ar).includes(nq) || norm(c.name.en).includes(nq) || famName[c.family].includes(nq),
  );
}
