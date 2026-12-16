import type { Metadata } from "next";
import { brand } from "@/config/brand";
import { asLocale } from "@/i18n/server";
import { ui } from "@/content/ui";
import { messages, whatsappUrl } from "@/lib/whatsapp";
import { CopyNumber } from "@/components/CopyNumber";
import "../pages.css";

export async function generateMetadata({ params }: PageProps<"/[lang]/contact">): Promise<Metadata> {
  const { lang } = await params;
  const l = asLocale(lang);
  return { title: ui.contact.title[l], description: ui.contact.intro[l] };
}

export default async function ContactPage({ params }: PageProps<"/[lang]/contact">) {
  const { lang } = await params;
  const l = asLocale(lang);
  const c = brand.contact;
  const orgLd = {
    "@context": "https://schema.org", "@type": "Organization", name: brand.name.ar, alternateName: brand.name.en,
    foundingDate: String(brand.established), telephone: "+962799920995", sameAs: [c.facebook],
    address: { "@type": "PostalAddress", addressLocality: "Amman", addressCountry: "JO" }, geo: { "@type": "GeoCoordinates", latitude: c.location.lat, longitude: c.location.lng }, hasMap: c.location.directions,
  };
  return (
    <>
      <header className="page-hero wrap">
        <h1>{ui.contact.title[l]}</h1>
        <p className="lede">{ui.contact.intro[l]}</p>
      </header>
      <section className="wrap section--tight" style={{ paddingTop: 0 }}>
        <p style={{ fontFamily: "var(--font-display)", fontSize: "var(--step-2)", marginBottom: "2.5rem" }}>{brand.name[l]} <span className="muted">— {l === "ar" ? "منذ" : "since"} {brand.established}</span></p>
        <div className="contact-grid">
          <div>
            <h2>{ui.contact.phone[l]}</h2>
            <a className="big" href={c.phoneHref} dir="ltr">{c.phoneIntl}</a>
            <div className="btn-row">
              <a className="btn btn--ink" href={c.phoneHref}>{ui.contact.call[l]}</a>
              <CopyNumber value={c.phoneDisplay} label={ui.contact.copy[l]} done={ui.contact.copied[l]} />
            </div>
          </div>
          <div>
            <h2>{ui.nav.whatsapp[l]} / Facebook</h2>
            <div className="btn-row" style={{ marginTop: 0, flexDirection: "column", alignItems: "flex-start" }}>
              <a className="btn btn--ink" href={whatsappUrl(messages.general[l])} target="_blank" rel="noopener noreferrer">{ui.contact.whatsapp[l]}</a>
              <a className="text-link" href={c.facebook} target="_blank" rel="noopener noreferrer">{ui.contact.facebook[l]}</a>
              <a className="text-link" href={c.facebookReel} target="_blank" rel="noopener noreferrer">{ui.contact.reel[l]}</a>
            </div>
          </div>
          <div>
            <h2>{ui.contact.address[l]}</h2>
            <p className="big" style={{ fontSize: "var(--step-1)" }}>{c.location.city[l]}</p>
            <div className="btn-row"><a className="btn" href={c.location.directions} target="_blank" rel="noopener noreferrer">{ui.contact.directions[l]}</a></div>
            <p className="muted" style={{ fontSize: "var(--step--1)", marginTop: "0.75rem" }}>{ui.contact.mapNote[l]}</p>
          </div>
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
