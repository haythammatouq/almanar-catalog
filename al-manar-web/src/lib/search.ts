/**
 * Bilingual catalog search. Arabic is normalised so that common spelling
 * variants match: diacritics and tatweel are dropped, alef forms unified,
 * ى/ي, ة/ه, ؤ/و, ئ/ي folded. Latin is case-insensitive.
 */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[ً-ْٰـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Every query word must appear somewhere in the haystack (any language). */
export function matches(query: string, haystack: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  const h = normalize(haystack);
  return q.split(" ").every((w) => h.includes(w));
}
