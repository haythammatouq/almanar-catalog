import { notFound } from "next/navigation";
import { locales } from "@/i18n/config";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang, missing: ["_"] }));
}

/** Any unknown path under a locale renders the localized 404. */
export default function Missing() {
  notFound();
}
