import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";

/** Narrow a route's [lang] param. Pages render alongside the layout, so each guards itself: an unknown locale is a 404, not a crash. */
export function asLocale(lang: string): Locale {
  if (!isLocale(lang)) notFound();
  return lang;
}
