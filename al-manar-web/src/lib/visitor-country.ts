/**
 * The visitor's country, guessed on the device alone: no permission prompt, no network call, nothing stored
 * or sent. The time zone the device is set to names a city, and the city names the country; failing that, the
 * region in the browser's language (ar-SA → SA). Good enough to greet someone with their country's name, and
 * the visitor can always change it.
 */
const ZONES: Record<string, string> = {
  // the Levant, the Gulf, Iraq, Yemen
  "Asia/Amman": "JO", "Asia/Riyadh": "SA", "Asia/Dubai": "AE", "Asia/Kuwait": "KW", "Asia/Qatar": "QA",
  "Asia/Bahrain": "BH", "Asia/Muscat": "OM", "Asia/Baghdad": "IQ", "Asia/Damascus": "SY", "Asia/Beirut": "LB",
  "Asia/Jerusalem": "PS", "Asia/Gaza": "PS", "Asia/Hebron": "PS", "Asia/Aden": "YE",
  // North Africa and the Horn
  "Africa/Cairo": "EG", "Africa/Tripoli": "LY", "Africa/Tunis": "TN", "Africa/Algiers": "DZ", "Africa/Casablanca": "MA",
  "Africa/El_Aaiun": "MA", "Africa/Khartoum": "SD", "Africa/Nouakchott": "MR", "Africa/Djibouti": "DJ",
  "Africa/Mogadishu": "SO", "Indian/Comoro": "KM", "Africa/Juba": "SS", "Africa/Addis_Ababa": "ET", "Africa/Asmara": "ER",
  // the wider region
  "Europe/Istanbul": "TR", "Asia/Istanbul": "TR", "Asia/Tehran": "IR", "Asia/Nicosia": "CY", "Asia/Famagusta": "CY",
  "Asia/Baku": "AZ", "Asia/Tbilisi": "GE", "Asia/Yerevan": "AM", "Asia/Karachi": "PK", "Asia/Kabul": "AF",
  "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Dhaka": "BD", "Asia/Colombo": "LK", "Asia/Tashkent": "UZ",
  "Asia/Almaty": "KZ",
  // Africa
  "Africa/Lagos": "NG", "Africa/Nairobi": "KE", "Africa/Johannesburg": "ZA", "Africa/Accra": "GH", "Africa/Dakar": "SN",
  "Africa/Kampala": "UG", "Africa/Dar_es_Salaam": "TZ", "Africa/Abidjan": "CI", "Africa/Douala": "CM", "Africa/Kinshasa": "CD",
  "Africa/Luanda": "AO", "Africa/Ndjamena": "TD", "Africa/Niamey": "NE", "Africa/Bamako": "ML",
  // Europe
  "Europe/London": "GB", "Europe/Dublin": "IE", "Europe/Paris": "FR", "Europe/Berlin": "DE", "Europe/Madrid": "ES",
  "Europe/Rome": "IT", "Europe/Amsterdam": "NL", "Europe/Brussels": "BE", "Europe/Vienna": "AT", "Europe/Zurich": "CH",
  "Europe/Stockholm": "SE", "Europe/Oslo": "NO", "Europe/Copenhagen": "DK", "Europe/Helsinki": "FI", "Europe/Warsaw": "PL",
  "Europe/Prague": "CZ", "Europe/Budapest": "HU", "Europe/Bucharest": "RO", "Europe/Sofia": "BG", "Europe/Athens": "GR",
  "Europe/Lisbon": "PT", "Europe/Kiev": "UA", "Europe/Kyiv": "UA", "Europe/Moscow": "RU", "Europe/Belgrade": "RS",
  "Europe/Zagreb": "HR", "Europe/Malta": "MT",
  // the Americas
  "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US", "America/Los_Angeles": "US",
  "America/Phoenix": "US", "America/Detroit": "US", "America/Anchorage": "US", "Pacific/Honolulu": "US",
  "America/Toronto": "CA", "America/Vancouver": "CA", "America/Edmonton": "CA", "America/Winnipeg": "CA", "America/Halifax": "CA",
  "America/Mexico_City": "MX", "America/Sao_Paulo": "BR", "America/Argentina/Buenos_Aires": "AR", "America/Santiago": "CL",
  "America/Bogota": "CO", "America/Lima": "PE", "America/Caracas": "VE",
  // Asia-Pacific
  "Asia/Shanghai": "CN", "Asia/Hong_Kong": "HK", "Asia/Tokyo": "JP", "Asia/Seoul": "KR", "Asia/Singapore": "SG",
  "Asia/Kuala_Lumpur": "MY", "Asia/Jakarta": "ID", "Asia/Manila": "PH", "Asia/Bangkok": "TH", "Asia/Ho_Chi_Minh": "VN",
  "Asia/Saigon": "VN", "Australia/Sydney": "AU", "Australia/Melbourne": "AU", "Australia/Perth": "AU",
  "Australia/Brisbane": "AU", "Pacific/Auckland": "NZ",
};

/** The countries the visitor can pick from, the Arab world first. */
export const AGENT_COUNTRIES = [
  "JO", "SA", "AE", "KW", "QA", "BH", "OM", "IQ", "SY", "LB", "PS", "YE", "EG", "LY", "TN", "DZ", "MA", "SD", "MR",
  "DJ", "SO", "KM", "TR", "CY", "IR", "PK", "IN", "NG", "KE", "ET", "ZA", "GB", "DE", "FR", "IT", "ES", "NL", "BE",
  "SE", "GR", "RU", "US", "CA", "BR", "AU", "CN", "MY", "ID",
];

export function detectCountry(): string | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone && ZONES[zone]) return ZONES[zone];
  } catch { /* old engines */ }
  for (const tag of navigator.languages ?? [navigator.language]) {
    const region = (() => { try { return new Intl.Locale(tag).maximize().region; } catch { return undefined; } })();
    if (region && /^[A-Z]{2}$/.test(region)) return region;
  }
  return null;
}

export function countryName(code: string, locale: string) {
  try { return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code; } catch { return code; }
}

/** The flag as two regional-indicator letters. Windows shows these as plain letters, so callers check flagsDrawn(). */
export function flagOf(code: string) {
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}
export function flagsDrawn() {
  return typeof navigator !== "undefined" && !/Windows/i.test(navigator.userAgent);
}

/** Flags the site serves (public/media/flags, copied by scripts/copy-flags.mjs): every country named in this file. */
const FLAGS = new Set([...Object.values(ZONES), ...AGENT_COUNTRIES]);
export const hasFlag = (code: string) => FLAGS.has(code);
