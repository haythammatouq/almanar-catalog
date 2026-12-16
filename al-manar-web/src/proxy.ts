import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale } from "@/i18n/config";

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
  matcher: ["/((?!_next|_explore|media|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:webp|png|jpg|svg|ico|txt|xml|html|woff2|mp4|webm|json)$).*)"],
};
