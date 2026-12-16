import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";
import { locales } from "@/i18n/config";
import { getCategoryById, getIndexableProducts } from "@/data/repository";

/** Only real, published products appear; fixtures never do. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/about", "/products", "/quality", "/business", "/contact", "/privacy"];
  const productPaths = getIndexableProducts().map((p) => `/products/${getCategoryById(p.categoryId)?.slug ?? "all"}/${p.slug}`);
  return [...pages, ...productPaths].map((path) => ({
    url: `${brand.siteUrl}/ar${path}`,
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${brand.siteUrl}/${l}${path}`])) },
  }));
}
