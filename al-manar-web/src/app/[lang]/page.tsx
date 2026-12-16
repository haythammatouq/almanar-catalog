import type { CSSProperties } from "react";
import { brand } from "@/config/brand";
import { asLocale } from "@/i18n/server";
import { ui } from "@/content/ui";
import { v10 } from "@/content/v10";
import { messages, whatsappUrl } from "@/lib/whatsapp";
import { HomeCatalog } from "@/components/catalog/HomeCatalog";
import { LocationCard } from "@/components/home/LocationCard";
import { WaIcon } from "@/components/WhatsAppFloat";
import { Hero, Words } from "@/components/v10/Hero";
import { Pour } from "@/components/v10/Pour";
import { LightWall } from "@/components/v10/LightWall";
import { Motion } from "@/components/v10/Motion";
import { PointerLight } from "@/components/v10/PointerLight";
import { getCategories, getProducts, showFixtures } from "@/data/repository";
import "./home.css";
import "@/components/v10/v10.css";

/*
 * V10 "Light reveals colour" homepage (2026-12-16, design proposal, not client-approved).
 * Hero (live 3D pack) → story: 1995 · quality (pour) · vision & mission · values → light & colour →
 * partners → the complete collection → contact. The V9 homepage is kept at tag backup/v9-midnight.
 * Every word is semantic HTML; motion is layered on by <Motion /> and stays optional.
 */
export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const l = asLocale(lang);
  const c = brand.contact;
  const C = v10.chapters;

  return (
    <>
      <Motion />
      <PointerLight />
      <Hero locale={l} />

      {/* ------------------------------------------------ 01 origin: 1995 */}
      <section id="story" className="v-origin" aria-labelledby="origin-title">
        <div className="wrap v-origin__grid">
          <p className="v-label"><span aria-hidden="true">01</span>{C.origin.label[l]}</p>
          <p className="v-year" data-sweep aria-hidden="true">{brand.established}</p>
          <div className="v-origin__text" data-reveal data-stagger>
            <h2 id="origin-title" className="v-h2">{C.origin.title[l]}</h2>
            <p className="v-body">{C.origin.body[l]}</p>
            <p className="v-origin__place">{C.origin.place[l]} <b>{brand.established}</b><span aria-hidden="true" />{c.location.city[l]}</p>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ 02 craft: the pour */}
      <Pour locale={l}>
        <p className="v-label"><span aria-hidden="true">02</span>{C.craft.label[l]}</p>
        <h2 id="craft-title" className="v-h2" data-reveal>{C.craft.title[l]}</h2>
        <p className="v-body" data-reveal>{C.craft.body[l]}</p>
      </Pour>

      {/* ------------------------------------------------ 03 vision & mission */}
      <section id="purpose" className="v-purpose" aria-labelledby="purpose-title">
        <div className="wrap">
          <p className="v-label"><span aria-hidden="true">03</span><span id="purpose-title">{C.purpose.label[l]}</span></p>
          {[C.purpose.vision, C.purpose.mission].map((b, i) => (
            <article className="v-statement" key={i}>
              <h3 className="v-statement__title">{b.title[l]}</h3>
              <p className="v-statement__body" data-words><Words text={b.body[l]} /></p>
            </article>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ 04 values: horizontal track on desktop */}
      <section id="values" className="v-values" data-track aria-labelledby="values-title">
        <div className="v-track">
          <header className="v-values__head">
            <p className="v-label"><span aria-hidden="true">04</span>{C.values.label[l]}</p>
            <h2 id="values-title" className="v-h2">{C.values.title[l]}</h2>
          </header>
          <ol className="v-values__list">
            {C.values.items.map((v, i) => (
              <li key={v.id} className="v-value" style={{ "--paint": v10.paints[i % v10.paints.length].hex } as CSSProperties}>
                <span className="v-value__n" aria-hidden="true">0{i + 1}</span>
                <h3 className="v-value__title">{v.title[l]}</h3>
                <p className="v-value__body">{v.body[l]}</p>
                <span className="v-value__en" lang="en" aria-hidden="true">{v.title.en}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ------------------------------------------------ 05 light & colour */}
      <LightWall locale={l} />

      {/* ------------------------------------------------ 06 partners */}
      <section id="partners" className="v-partners" aria-labelledby="partners-title">
        <div className="wrap">
          <p className="v-label"><span aria-hidden="true">06</span>{C.partners.label[l]}</p>
          <h2 id="partners-title" className="v-h2" data-reveal>{C.partners.title[l]}</h2>
        </div>
        <ul className="visually-hidden">
          {C.partners.items.map((a) => <li key={a.en}>{a[l]}</li>)}
        </ul>
        <div className="v-marquee" aria-hidden="true">
          {[0, 1].map((row) => (
            <div className="v-marquee__row" data-row={row} key={row}>
              {[0, 1].map((copy) => (
                <span className="v-marquee__set" key={copy}>
                  {(row ? [...C.partners.items].reverse() : C.partners.items).map((a) => (
                    <span key={a.en}>{a[l]}<i /></span>
                  ))}
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ 07 the complete collection */}
      <section id="products" className="shop v-shop" aria-labelledby="shop-title">
        <div className="wrap">
          <header className="shop__head v-shop__head">
            <p className="v-label"><span aria-hidden="true">07</span>{v10.products.label[l]}</p>
            <h2 id="shop-title" className="shop__title v-h2">{v10.products.title[l]}</h2>
            <p className="shop__line">{v10.products.line[l]}</p>
          </header>
          <HomeCatalog locale={l} products={getProducts()} categories={getCategories()} samples={showFixtures} />
        </div>
      </section>

      {/* ------------------------------------------------ 08 contact */}
      <section id="contact" className="reach v-reach" data-wa-hide aria-labelledby="reach-title">
        <span className="v-reach__glow" aria-hidden="true" />
        <div className="wrap">
          <p className="v-label"><span aria-hidden="true">08</span>{v10.contact.label[l]}</p>
          <h2 id="reach-title" className="v-reach__title" data-reveal>{v10.contact.title[l]}</h2>
          <p className="reach__intro" data-reveal>{ui.v8.reachIntro[l]}</p>
          <ul className="reach__actions" data-reveal data-stagger>
            <li>
              <a className="action action--main" href={whatsappUrl(messages.general[l])} target="_blank" rel="noopener noreferrer">
                <span className="action__icon" aria-hidden="true"><WaIcon /></span>
                <span className="action__label">{ui.reach.whatsapp[l]}</span>
                <span className="action__note" dir="ltr">{c.phoneIntl}</span>
              </a>
            </li>
            <li>
              <a className="action" href={c.phoneHref}>
                <span className="action__icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2Z" /></svg></span>
                <span className="action__label">{ui.reach.call[l]}</span>
                <span className="action__note" dir="ltr">{c.phoneDisplay}</span>
              </a>
            </li>
            <li>
              <a className="action" href={whatsappUrl(messages.b2b[l])} target="_blank" rel="noopener noreferrer">
                <span className="action__icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M3 8h18v12H3zM8 8V5h8v3M3 13h18" /></svg></span>
                <span className="action__label">{ui.v8.business[l]}</span>
                <span className="action__note">{ui.reach.whatsappNote[l]}</span>
              </a>
            </li>
            <li>
              <a className="action" href={c.facebook} target="_blank" rel="noopener noreferrer">
                <span className="action__icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21h2.9Z" /></svg></span>
                <span className="action__label">{ui.reach.facebook[l]}</span>
                <span className="action__note">{ui.reach.facebookNote[l]}</span>
              </a>
            </li>
            <li>
              <a className="action" href={c.location.directions} target="_blank" rel="noopener noreferrer">
                <span className="action__icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg></span>
                <span className="action__label">{ui.reach.directions[l]}</span>
                <span className="action__note">{ui.reach.directionsNote[l]}</span>
              </a>
            </li>
          </ul>
          <LocationCard locale={l} />
          <p className="v-reach__closing" data-reveal>{v10.contact.closing[l]}</p>
        </div>
      </section>
    </>
  );
}
