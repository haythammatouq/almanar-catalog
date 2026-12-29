import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale } from "@/i18n/config";
import { brands, products } from "@/data/collection";

const SLUGS = new Set([...products.map((p) => p.slug), "warehouse", "print", "brands"]);
const BRANDS = new Set(brands.map((b) => b.id));

/**
 * A product or brand path that does not exist. The pages call notFound() too, but with streamed
 * rendering the very first visit to an unknown path could still answer 200; answering here keeps it a
 * real 404 every time.
 */
function unknownCatalogPath(pathname: string) {
  const m = pathname.match(/^\/[a-z]{2}\/products\/([^/]+)(?:\/([^/]+))?\/?$/);
  if (!m) return false;
  const [, a, b] = m;
  if (a === "brands") return !b || !BRANDS.has(b);
  if (a === "print" && b) return !BRANDS.has(b); // one brand's own printed catalog
  return !SLUGS.has(a) || (b !== undefined);
}

const COOKIE = "am-lang";

/**
 * Locale routing. Arabic is the default for every first visit (spec: Arabic default).
 * The last language a visitor actually viewed is remembered in a first-party cookie,
 * so returning to an unprefixed path keeps their choice.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const first = pathname.split("/")[1] ?? "";
  if (isLocale(first)) {
    if (unknownCatalogPath(pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = `/${first}/products/brands/_/missing`; // no route lives here: the app's own 404
      return NextResponse.rewrite(url);
    }
    if (request.cookies.get(COOKIE)?.value === first) return;
    const res = NextResponse.next();
    res.cookies.set(COOKIE, first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return res;
  }

  const saved = request.cookies.get(COOKIE)?.value ?? "";
  const lang = isLocale(saved) ? saved : defaultLocale;
  const url = request.nextUrl.clone();
  url.pathname = `/${lang}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next|_explore|media|catalog|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:webp|png|jpg|svg|ico|txt|xml|html|woff2|mp4|webm|json|pdf)$).*)"],
};
