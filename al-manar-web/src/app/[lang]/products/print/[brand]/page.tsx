import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asLocale } from "@/i18n/server";
import { locales } from "@/i18n/config";
import { catalogPrint as T } from "@/content/catalogPrint";
import { brands, getBrand } from "@/data/collection";
import { Catalog } from "@/components/collection/print/Catalog";

type Props = { params: Promise<{ lang: string; brand: string }> };
export const generateStaticParams = () => locales.flatMap((lang) => brands.map((b) => ({ lang, brand: b.id })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, brand } = await params;
  return { title: `${T.title[asLocale(lang)]} · ${getBrand(brand)?.name ?? ""}`, robots: { index: false, follow: false } };
}

/** One brand's own catalog. */
export default async function BrandCatalogPrint({ params }: Props) {
  const { lang, brand } = await params;
  if (!getBrand(brand)) notFound();
  return <Catalog l={asLocale(lang)} only={brand} />;
}
