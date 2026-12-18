import { brand } from "@/config/brand";
import type { Locale } from "@/i18n/config";
import { v10 } from "@/content/v10";
import { HeroStage } from "./HeroStage";

const H = v10.hero;

/**
 * V10 hero. The headline is one <h1> whose lines are masked spans (CSS entrance, no JS needed).
 * The light beam and the floor pool are CSS; the pack is the live WebGL stage or its static image.
 */
export function Hero({ locale }: { locale: Locale }) {
  return (
    // the pin's spacer is in the markup, so pinning never moves the hero in the DOM (a click made just then was lost)
    <div className="v-hero-pin" data-hero-pin>
      <section id="top" className="v-hero" data-hero data-wa-hide aria-labelledby="hero-title">
        <span className="v-hero__beam" aria-hidden="true" />
        <HeroStage locale={locale} />
        <div className="wrap v-hero__content">
          <p className="v-hero__kicker"><span className="v-dot" aria-hidden="true" />{H.kicker[locale]}</p>
          <h1 id="hero-title" className="v-hero__title">
            {H.lines.map((line, i) => (
              <span className="v-line" key={i}>
                <span style={{ animationDelay: `calc(${0.25 + i * 0.12}s + var(--intro-delay, 0s))` }}>{line[locale]}</span>
              </span>
            ))}
          </h1>
          <p className="v-hero__support">{H.support[locale]}</p>
          <div className="v-hero__actions">
            <a className="btn btn--solid v-magnet" href="#products">
              {H.products[locale]}
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true"><path d="M8 3v10M3.5 8.5 8 13l4.5-4.5" /></svg>
            </a>
            <a className="lux-link" href="#story">{H.story[locale]}</a>
          </div>
        </div>
        <div className="v-hero__foot-wrap"><div className="wrap v-hero__foot" aria-hidden="true">
          <span lang="en" className="v-latin">{brand.shortName.en}</span>
          <span className="v-hero__cue"><i />{H.scroll[locale]}</span>
          <span lang="en" className="v-latin">EST. {brand.established}</span>
        </div></div>
      </section>
    </div>
  );
}

/** Splits text into word spans for [data-words] scrubbing; the sentence stays one readable text node per word. */
export function Words({ text }: { text: string }) {
  const parts = text.split(/(\s+)/);
  return <>{parts.map((p, i) => (/^\s+$/.test(p) ? p : <span className="w" key={i}>{p}</span>))}</>;
}
