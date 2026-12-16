import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";

/** Indexing stays closed until AM_ALLOW_INDEX=1 is set for an approved public deployment. */
export default function robots(): MetadataRoute.Robots {
  if (process.env.AM_ALLOW_INDEX !== "1") return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${brand.siteUrl}/sitemap.xml` };
}
