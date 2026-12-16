import type { L10n } from "@/i18n/config";

/**
 * Illustrative colours for the wall visualiser. These are NOT an official Al Manar
 * colour range and carry no product codes: the page says so beside the picker.
 * Replace with approved colours once the client supplies them.
 */
export type Swatch = { hex: string; name: L10n };
export type SwatchGroup = { id: string; name: L10n; swatches: Swatch[] };

const s = (hex: string, ar: string, en: string): Swatch => ({ hex, name: { ar, en } });

export const swatchGroups: SwatchGroup[] = [
  { id: "burgundy", name: { ar: "العنابي والنبيذي", en: "Burgundy & wine" }, swatches: [
    s("#50152A", "عنابي ملكي", "Royal burgundy"), s("#5A1A2B", "بوردو", "Bordeaux"), s("#722F37", "نبيذي", "Wine"),
    s("#6B2737", "ميرلو", "Merlot"), s("#8A3B48", "ياقوتي", "Garnet"), s("#9B6670", "خشب الورد", "Rosewood"),
  ] },
  { id: "navy", name: { ar: "الكحلي والأزرق", en: "Navy & blue" }, swatches: [
    s("#101D35", "كحلي ليلي", "Midnight navy"), s("#1F2F55", "كحلي ملكي", "Royal navy"), s("#2C4363", "أزرق حبري", "Ink blue"),
    s("#4A6078", "أزرق أردوازي", "Slate blue"), s("#6F8AA6", "أزرق دنيم", "Denim"), s("#B4C3D1", "أزرق ضبابي", "Mist blue"),
  ] },
  { id: "white", name: { ar: "الأبيض والعاجي", en: "White & ivory" }, swatches: [
    s("#F6F5F1", "أبيض نقي", "Pure white"), s("#F2ECDF", "عاجي", "Ivory"), s("#ECE6DA", "مرمري", "Alabaster"),
    s("#EDEDE8", "خزفي", "Porcelain"), s("#E6E1D6", "طباشيري", "Chalk"), s("#EAE0CD", "كتّاني", "Linen"),
  ] },
  { id: "sand", name: { ar: "البيج والرملي", en: "Beige & sand" }, swatches: [
    s("#D9C8A9", "رملي", "Sand"), s("#CBB99E", "بيج حجري", "Stone beige"), s("#DDD2BD", "شوفاني", "Oat"),
    s("#C7A780", "صحراوي", "Desert"), s("#A49482", "رمادي بني", "Taupe"), s("#D8C8B5", "كشميري", "Cashmere"),
  ] },
  { id: "gold", name: { ar: "درجات ذهبية دافئة", en: "Warm gold tones" }, swatches: [
    s("#D6C4A0", "شمباني", "Champagne"), s("#B8975A", "ذهبي عتيق", "Antique gold"), s("#D1A35E", "عسلي", "Honey"),
    s("#BF8A42", "مغرة", "Ochre"), s("#D7A84A", "زعفراني", "Saffron"), s("#A68B58", "نحاسي أصفر", "Brass"),
  ] },
  { id: "emerald", name: { ar: "الزمردي والأخضر", en: "Emerald & green" }, swatches: [
    s("#103C32", "زمردي ملكي", "Royal emerald"), s("#1F5C4A", "زمردي", "Emerald"), s("#4E5B3E", "طحلبي", "Moss"),
    s("#6E7350", "زيتوني", "Olive"), s("#7E9483", "أوكالبتوس", "Eucalyptus"), s("#A3AE95", "مريمية", "Sage"),
  ] },
  { id: "grey", name: { ar: "الرمادي والفحمي", en: "Grey & charcoal" }, swatches: [
    s("#1F2022", "أونيكس", "Onyx"), s("#34373B", "فحمي", "Charcoal"), s("#4B4E53", "غرافيت", "Graphite"),
    s("#7D8085", "قصديري", "Pewter"), s("#9E9C97", "رمادي الرماد", "Ash"), s("#BAB8B3", "رمادي حمامي", "Dove grey"),
  ] },
  { id: "earth", name: { ar: "التيراكوتا والترابي", en: "Terracotta & earth" }, swatches: [
    s("#B5603F", "تيراكوتا", "Terracotta"), s("#A66A4E", "طيني", "Clay"), s("#8E4A2F", "سيينا", "Sienna"),
    s("#9A4A2F", "صدئي", "Rust"), s("#C08467", "طوب لبن", "Adobe"), s("#6B4A3A", "كاكاو", "Cocoa"),
  ] },
  { id: "pastel", name: { ar: "الألوان الهادئة", en: "Pastels" }, swatches: [
    s("#E8CFC8", "وردي خجول", "Blush"), s("#C9D7E1", "أزرق بودري", "Powder blue"), s("#D0E0D4", "نعناعي", "Mint"),
    s("#DACFE1", "ليلكي", "Lilac"), s("#F0E3B8", "زبدي", "Butter"), s("#EFD0B9", "خوخي", "Peach"),
  ] },
  { id: "architectural", name: { ar: "ألوان معمارية معاصرة", en: "Contemporary architectural" }, swatches: [
    s("#BEB6A9", "رمادي بيجي", "Greige"), s("#A9A59E", "خرساني", "Concrete"), s("#A8998A", "فطري", "Mushroom"),
    s("#CABFAF", "معجوني", "Putty"), s("#8C958A", "أخضر دخاني", "Smoke green"), s("#6E6A78", "غسقي", "Dusk"),
  ] },
];

export const allSwatches = swatchGroups.flatMap((g) => g.swatches);
export const defaultWallColor = swatchGroups[0].swatches[0].hex;

/** #RGB or #RRGGBB, case-insensitive. Returns the normalised #RRGGBB or null. */
export function normalizeHex(input: string): string | null {
  const v = input.trim().replace(/^#?/, "#");
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toUpperCase();
  if (/^#[0-9a-f]{3}$/i.test(v)) return ("#" + v.slice(1).split("").map((c) => c + c).join("")).toUpperCase();
  return null;
}
