import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/config/brand";
import { asLocale } from "@/i18n/server";
import { about } from "@/content/company";
import { ui } from "@/content/ui";
import { href, routes } from "@/lib/paths";
import { messages, whatsappUrl } from "@/lib/whatsapp";
import "../pages.css";

export async function generateMetadata({ params }: PageProps<"/[lang]/about">): Promise<Metadata> {
  const { lang } = await params;
  const l = asLocale(lang);
  return { title: ui.nav.about[l], description: about.tagline[l] };
}

export default async function AboutPage({ params }: PageProps<"/[lang]/about">) {
  const { lang } = await params;
  const l = asLocale(lang);
  const ar = l === "ar";
  return (
    <>
      <header className="page-hero on-dark about-hero" data-tone="dark">
        <div className="wrap">
          <p className="about-hero__year" aria-hidden="true">{brand.established}</p>
          <h1>{brand.name[l]}</h1>
          <p className="lede">{about.tagline[l]}</p>
        </div>
      </header>

      <section className="section wrap grid-2" aria-labelledby="profile-title">
        <h2 id="profile-title" className="section-title">{ar ? "من نحن" : "Who we are"}</h2>
        <div className="prose about-prose">{about.paragraphs.map((p, i) => <p key={i}>{p[l]}</p>)}</div>
      </section>

      <section className="section rule-top wrap" aria-labelledby="timeline-title">
        <h2 id="timeline-title" className="section-title">{ar ? "المسيرة" : "Our journey"}</h2>
        <ol className="timeline">
          <li><span className="timeline__mark">1995</span><p>{ar ? "انطلاق مؤسسة المنار الدولية لصناعة الدهانات والمعاجين في الأردن، برؤية طموحة لتقديم منتجات عالية الجودة." : "Al Manar International Paints & Putties Establishment begins in Jordan, with an ambitious vision of high-quality products."}</p></li>
          <li><span className="timeline__mark">{ar ? "اليوم" : "Today"}</span><p>{ar ? "أكثر من ثلاثة عقود من الخبرة في صناعة الدهانات والمعاجين، مع التزام مستمر بالجودة والتطوير." : "More than three decades of expertise in paints and putties, with an ongoing commitment to quality and development."}</p></li>
        </ol>
      </section>

      <section className="on-dark vm" data-tone="dark" aria-label={ar ? "الرؤية والرسالة" : "Vision and mission"}>
        <div className="wrap vm__grid">
          {[about.vision, about.mission].map((b) => (
            <div key={b.title.en}>
              <h2 className="vm__title">{b.title[l]}</h2>
              <p className="vm__body">{b.body[l]}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section wrap" aria-labelledby="values-title">
        <h2 id="values-title" className="section-title">{ar ? "قيمنا" : "Our values"}</h2>
        <ol className="values">
          {about.values.map((v) => (
            <li key={v.id}><h3>{v.title[l]}</h3><p>{v.body[l]}</p></li>
          ))}
        </ol>
      </section>

      <section className="section rule-top wrap grid-2" aria-labelledby="audience-title">
        <h2 id="audience-title" className="section-title">{ar ? "لمن نعمل" : "Who we serve"}</h2>
        <ul className="audiences">{about.audiences.map((a) => <li key={a.en}>{a[l]}</li>)}</ul>
      </section>

      <section className="section rule-top wrap grid-2" aria-labelledby="loc-title">
        <h2 id="loc-title" className="section-title">{about.location.title[l]}</h2>
        <div>
          <p style={{ fontSize: "var(--step-1)" }}>{about.location.body[l]}</p>
          <p className="about-closing">{about.closing[l]}</p>
          <div className="btn-row" style={{ marginTop: "2rem" }}>
            <a className="btn btn--ink" href={whatsappUrl(messages.b2b[l])} target="_blank" rel="noopener noreferrer">{ar ? "ناقش فرص التعاون" : "Discuss a partnership"}</a>
            <Link className="btn" href={href(l, routes.contact)}>{ui.nav.contact[l]}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
