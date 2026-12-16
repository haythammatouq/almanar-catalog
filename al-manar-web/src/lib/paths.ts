import type { Locale } from "@/i18n/config";

export const routes = {
  home: "",
  about: "/about",
  products: "/products",
  quality: "/quality",
  business: "/business",
  contact: "/contact",
  privacy: "/privacy",
} as const;

export const href = (locale: Locale, path: string = "") => `/${locale}${path}`;

/** Same page in the other language. */
export const swapLocale = (pathname: string, to: Locale) => {
  const parts = pathname.split("/");
  parts[1] = to;
  return parts.join("/") || `/${to}`;
};

/** Homepage section anchors (V10), in navigation order. */
export const anchors = [
  ["home", "top"], ["about", "story"], ["products", "products"], ["contact", "contact"],
] as const;
