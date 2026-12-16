import Link from "next/link";
import { ui } from "@/content/ui";

/** Bilingual 404: not-found has no params, so both languages are shown. */
export default function NotFound() {
  return (
    <section className="page-hero wrap" style={{ minHeight: "70vh" }}>
      <p className="muted" style={{ fontFamily: "var(--font-display)", fontSize: "var(--step-3)" }} dir="ltr">404</p>
      <h1 lang="ar">{ui.notFound.title.ar}</h1>
      <p className="lede" lang="ar">{ui.notFound.body.ar}</p>
      <p className="lede" lang="en" dir="ltr">{ui.notFound.title.en}. {ui.notFound.body.en}</p>
      <div className="btn-row" style={{ marginTop: "2rem" }}>
        <Link className="btn btn--ink" href="/ar">{ui.notFound.home.ar}</Link>
        <Link className="btn" href="/en" lang="en">{ui.notFound.home.en}</Link>
      </div>
    </section>
  );
}
