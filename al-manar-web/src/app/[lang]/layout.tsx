import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import {
  Alexandria, Bodoni_Moda, Cormorant_Garamond, El_Messiri, IBM_Plex_Sans_Arabic, Instrument_Serif, Jost, Manrope,
  Noto_Kufi_Arabic, Noto_Naskh_Arabic, Noto_Sans_Arabic, Reem_Kufi, Tajawal,
} from "next/font/google";
import "../globals.css";
import { brand } from "@/config/brand";
import { dirOf, isLocale, locales, type Locale } from "@/i18n/config";
import { ui } from "@/content/ui";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { WhatsAppFloat } from "@/components/WhatsAppFloat";
import { AgentInvite } from "@/components/AgentInvite";
import { Splash, splashScript } from "@/components/Splash";
import { hero3dScript } from "@/components/v10/hero3d-script";
import { headlines } from "@/content/company";
import { themeBootScript } from "@/lib/theme-boot";
import { StudioLoader, studioBootScript } from "@/components/studio/StudioLoader";
import { cssMediaVars } from "@/lib/asset";
import { Pail } from "@/components/collection/Pail";
import { CursorBrush } from "@/components/collection/fx/CursorBrush";
import { ProductModal } from "@/components/collection/ProductModal";
import "@/components/collection/collection.css";
import "@/components/collection/fx/fx.css";

/* V10 type system (all SIL Open Font License). Each stack puts the Latin face first and the Arabic face second.
   Latin faces use adjustFontFallback: false: their generated local fallback (Times/Arial) covers Arabic and would
   otherwise be picked for Arabic text before the Arabic face.
   Display: Instrument Serif (Latin) + Alexandria (variable Arabic, thin to heavy). Body: Manrope + IBM Plex Sans Arabic. */
const instrument = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--f-instrument", display: "swap", adjustFontFallback: false });
const manrope = Manrope({ subsets: ["latin"], variable: "--f-manrope", display: "swap", adjustFontFallback: false });
const alexandria = Alexandria({ subsets: ["arabic"], variable: "--f-alexandria", display: "swap" });
const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["300", "400", "500", "600"], variable: "--f-plex", display: "swap" });
/* V9 faces, still used by the dev Design Studio and the V5 inner pages. Not preloaded. */
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--f-cormorant", display: "swap", preload: false, adjustFontFallback: false });
const jost = Jost({ subsets: ["latin"], variable: "--f-jost", display: "swap", preload: false, adjustFontFallback: false });
/* Alternatives offered by the development Design Studio. Not preloaded; downloaded only if selected. */
const bodoni = Bodoni_Moda({ subsets: ["latin"], axes: ["opsz"], variable: "--f-bodoni", display: "swap", preload: false, adjustFontFallback: false });
const kufi = Noto_Kufi_Arabic({ subsets: ["arabic"], variable: "--f-kufi", display: "swap", preload: false });
const notoSans = Noto_Sans_Arabic({ subsets: ["arabic"], variable: "--f-notosans", display: "swap", preload: false });
const naskh = Noto_Naskh_Arabic({ subsets: ["arabic"], variable: "--f-naskh", display: "swap", preload: false });
const reem = Reem_Kufi({ subsets: ["arabic"], variable: "--f-reem", display: "swap", preload: false });
const messiri = El_Messiri({ subsets: ["arabic"], variable: "--f-messiri", display: "swap", preload: false });
const tajawal = Tajawal({ subsets: ["arabic"], weight: ["300", "400", "500"], variable: "--f-tajawal", display: "swap", preload: false });
const fontVars = [instrument, manrope, bodoni, jost, kufi, notoSans, naskh, reem, messiri, cormorant, alexandria, plex, tajawal].map((f) => f.variable).join(" ");

/** The V9 Design Studio (navy presets) is opt-in since V10: set NEXT_PUBLIC_AM_STUDIO=1 (dev or preview build). */
const studio = process.env.NEXT_PUBLIC_AM_STUDIO === "1";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export const viewport: Viewport = { themeColor: "#0B0A09", width: "device-width", initialScale: 1 };

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const l = (isLocale(lang) ? lang : "ar") as Locale;
  const indexable = process.env.AM_ALLOW_INDEX === "1";
  return {
    metadataBase: new URL(brand.siteUrl),
    title: { default: `${brand.name[l]} | ${headlines.primary[l]}`, template: `%s | ${brand.shortName[l]}` },
    description: l === "ar"
      ? "مؤسسة المنار الدولية لصناعة الدهانات والمعاجين: مؤسسة صناعية أردنية منذ عام 1990. اكتشف مجموعة منتجاتنا وتواصل معنا."
      : "Al Manar International Paints & Putties Establishment: a Jordanian manufacturer since 1990. Explore the product collection and get in touch.",
    alternates: { canonical: `/${l}`, languages: { ar: "/ar", en: "/en", "x-default": "/ar" } },
    openGraph: { type: "website", siteName: brand.shortName[l], locale: l === "ar" ? "ar_JO" : "en_US" },
    // Development and unapproved builds are never indexed.
    robots: indexable ? undefined : { index: false, follow: false },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <html lang={lang} dir={dirOf(lang)} className={fontVars} data-theme="dark" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: cssMediaVars }} />
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <script dangerouslySetInnerHTML={{ __html: splashScript }} />
        <script dangerouslySetInnerHTML={{ __html: hero3dScript }} />
        {studio && <script dangerouslySetInnerHTML={{ __html: studioBootScript }} />}
      </head>
      <body>
        <a className="skip-link" href="#main">{ui.skipToContent[lang]}</a>
        <Splash />
        <SiteHeader locale={lang} />
        <main id="main" tabIndex={-1}>{children}</main>
        <SiteFooter locale={lang} />
        <WhatsAppFloat locale={lang} />
        <ProductModal />
        <Pail />
        <CursorBrush />
        <AgentInvite locale={lang} />
        {studio && <StudioLoader />}
      </body>
    </html>
  );
}
