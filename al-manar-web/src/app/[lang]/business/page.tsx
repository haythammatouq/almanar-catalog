import type { Metadata } from "next";
import { asLocale } from "@/i18n/server";
import { about } from "@/content/company";
import { ui } from "@/content/ui";
import { InquiryForm } from "@/components/InquiryForm";
import "../pages.css";

export async function generateMetadata({ params }: PageProps<"/[lang]/business">): Promise<Metadata> {
  const { lang } = await params;
  return { title: ui.nav.business[asLocale(lang)] };
}

export default async function BusinessPage({ params }: PageProps<"/[lang]/business">) {
  const { lang } = await params;
  const l = asLocale(lang);
  const ar = l === "ar";
  return (
    <>
      <header className="page-hero on-dark" data-tone="dark">
        <div className="wrap">
          <h1>{ar ? "شراكات تُبنى على الثقة." : "Partnerships built on trust."}</h1>
          <p className="lede">{about.mission.body[l]}</p>
        </div>
      </header>
      <section className="section wrap grid-2" aria-labelledby="serve-title">
        <div>
          <h2 id="serve-title" className="section-title">{ar ? "نعمل من أجل شركائنا" : "We work for our partners"}</h2>
          <ul className="audiences">{about.audiences.map((a) => <li key={a.en}>{a[l]}</li>)}</ul>
        </div>
        <div className="prose" style={{ fontSize: "var(--step-1)" }}><p>{about.paragraphs[2][l]}</p></div>
      </section>
      <section className="section rule-top wrap" aria-labelledby="form-title">
        <div className="grid-2">
          <div>
            <h2 id="form-title" className="section-title">{ui.form.title[l]}</h2>
            <p className="muted">{ui.form.intro[l]}</p>
          </div>
          <InquiryForm locale={l} />
        </div>
      </section>
    </>
  );
}
