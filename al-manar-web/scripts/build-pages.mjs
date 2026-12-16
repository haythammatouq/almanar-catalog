// Static export for GitHub Pages. Usage: node scripts/build-pages.mjs  (env NEXT_PUBLIC_BASE_PATH, NEXT_PUBLIC_SITE_URL)
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
// Server-only files are parked during the export: the locale proxy needs a server, and the generated
// robots/sitemap routes need segment config that the regular (cacheComponents) build refuses.
// A static robots.txt is written instead; this preview is not meant to be indexed yet.
const park = ["src/proxy.ts", "src/app/robots.ts", "src/app/sitemap.ts"].filter((f) => fs.existsSync(f));
for (const f of park) fs.renameSync(f, f + ".pages-off");
try {
  execSync("npx next build", { stdio: "inherit", env: { ...process.env, PAGES_EXPORT: "1" } });
} finally {
  for (const f of park) fs.renameSync(f + ".pages-off", f);
}

const out = "out";
// Root: Arabic by default, or the language the visitor chose last time (same cookie the proxy uses).
const root = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<title>مؤسسة المنار الدولية لصناعة الدهانات والمعاجين</title>
<script>var m=document.cookie.match(/(?:^|; )am-lang=(ar|en)/);location.replace("${base}/"+(m?m[1]:"ar")+"/");</script>
<meta http-equiv="refresh" content="0; url=${base}/ar/"></head><body><a href="${base}/ar/">المنار الدولية</a></body></html>`;
fs.writeFileSync(path.join(out, "index.html"), root);
// Unknown paths: GitHub Pages serves /404.html. Use the Arabic not-found page Next exported.
const nf = [path.join(out, "ar", "404", "index.html"), path.join(out, "404.html")].find((f) => fs.existsSync(f));
if (nf && nf !== path.join(out, "404.html")) fs.copyFileSync(nf, path.join(out, "404.html"));
// Segment prefetches: the client asks for "__next.<seg>.<file>.txt" while the export writes
// "__next.<seg>/<file>.txt". Mirror each one to the flat name so prefetching works on a static host.
(function flatten(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (!e.isDirectory()) continue;
    if (e.name.startsWith("__next.")) {
      (function copy(d, prefix) {
        for (const f of fs.readdirSync(d, { withFileTypes: true })) {
          const src = path.join(d, f.name), flat = prefix + "." + f.name;
          if (f.isDirectory()) copy(src, flat);
          else if (!fs.existsSync(flat)) fs.copyFileSync(src, flat);
        }
      })(full, full);
    } else flatten(full);
  }
})(out);
fs.writeFileSync(path.join(out, ".nojekyll"), "");
fs.writeFileSync(path.join(out, "robots.txt"), "User-agent: *\nDisallow: /\n");
console.log("pages export ready in out/ (base path: " + (base || "/") + ")");
