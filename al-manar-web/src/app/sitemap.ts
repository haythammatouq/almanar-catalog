import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";
import { locales } from "@/i18n/config";
import { brands, products } from "@/data/collection";

/** Site pages and every product page of the client's collection (fixtures never appear). */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/about", "/products", "/quality", "/business", "/contact", "/privacy"];
  const productPaths = [...products.map((p) => `/products/${p.slug}`), ...brands.map((b) => `/products/brands/${b.id}`)];
  return [...pages, ...productPaths].map((path) => ({
    url: `${brand.siteUrl}/ar${path}`,
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${brand.siteUrl}/${l}${path}`])) },
  }));
}
