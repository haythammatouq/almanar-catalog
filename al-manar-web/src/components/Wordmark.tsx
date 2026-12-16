import Link from "next/link";
import { brand } from "@/config/brand";
import type { Locale } from "@/i18n/config";
import { href } from "@/lib/paths";

/**
 * Interim typographic identity (no logo has been supplied, none is invented).
 * When brand.logo is set, the official logo is rendered instead; nothing else changes.
 */
export function Wordmark({ locale, tone = "dark" }: { locale: Locale; tone?: "dark" | "light" }) {
  const label = brand.name[locale];
  if (brand.logo) {
    return (
      <Link href={href(locale)} className="wordmark" aria-label={label}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tone === "dark" ? brand.logo.light : brand.logo.dark} alt={brand.logo.alt[locale]} />
      </Link>
    );
  }
  return (
    <Link href={href(locale)} className="wordmark" aria-label={label}>
      <span className="wordmark__name" aria-hidden="true">{locale === "ar" ? brand.shortName.ar : "AL MANAR"}</span>
      <span className="wordmark__meta" aria-hidden="true">
        {locale === "ar" ? <>Al Manar International <b>{brand.established}</b></> : <>International <b>Est. {brand.established}</b></>}
      </span>
    </Link>
  );
}
