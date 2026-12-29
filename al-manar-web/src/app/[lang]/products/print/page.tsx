import type { Metadata } from "next";
import { asLocale } from "@/i18n/server";
import { brand } from "@/config/brand";
import { catalogPrint as T } from "@/content/catalogPrint";
import { Catalog } from "@/components/collection/print/Catalog";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = asLocale((await params).lang);
  return { title: `${T.title[l]} · ${brand.shortName[l]}`, robots: { index: false, follow: false } };
}

export default async function CatalogPrint({ params }: Props) {
  return <Catalog l={asLocale((await params).lang)} />;
}
