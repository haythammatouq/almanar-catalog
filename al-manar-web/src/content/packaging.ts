import type { Locale } from "@/i18n/config";
import { packLabel, sizeClass, type L10n, type Pack } from "@/data/collection";

/** What a pack is called. The client's words (2026-12-30): the large packs are drums, the small ones plastic packs. */
const small: Record<string, L10n> = {
  plastic: { ar: "عبوة بلاستيكية", en: "Plastic pail" },
  plastic_black_lid: { ar: "عبوة بلاستيكية", en: "Plastic pail" },
  plastic_tub: { ar: "عبوة بلاستيكية شفافة", en: "Clear plastic tub" },
  metal: { ar: "تنكة معدنية", en: "Metal tin" },
  rectangular_metal: { ar: "تنكة معدنية مستطيلة", en: "Rectangular metal tin" },
};
const drum: Record<string, L10n> = {
  plastic: { ar: "درم", en: "Drum" },
  white_metal: { ar: "درم معدني أبيض", en: "White metal drum" },
  yellow_metal: { ar: "درم معدني أصفر", en: "Yellow metal drum" },
};
export const packType = (v: Pack, l: Locale) => ((sizeClass(v) === "large" && drum[v.packaging]) || small[v.packaging] || drum[v.packaging])[l];
/** The pack in full: "درم 25 كغم", "Plastic pail, 5 kg". */
export const packFull = (v: Pack, l: Locale) => (l === "ar" ? `${packType(v, l)} ${packLabel(v, l)}` : `${packType(v, l)}, ${packLabel(v, l)}`);
