import type { NextConfig } from "next";

/**
 * PAGES_EXPORT=1 builds the static GitHub Pages site (scripts/build-pages.mjs, .github/workflows/pages.yml):
 * a plain file export under NEXT_PUBLIC_BASE_PATH. Locale routing (src/proxy.ts) needs a server, so the
 * export replaces it with a small redirect page at the root.
 */
const pages = process.env.PAGES_EXPORT === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = pages
  ? { output: "export", basePath, trailingSlash: true, images: { unoptimized: true } }
  : { cacheComponents: true, partialPrefetching: true };

export default nextConfig;
