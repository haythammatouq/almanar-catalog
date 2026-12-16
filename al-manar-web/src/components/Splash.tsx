import { brand } from "@/config/brand";
import "./splash.css";

/**
 * V10 splash, about 1.5 s, CSS only: in the dark, a vertical beam of light sweeps across the screen and
 * lights the name as it passes (Arabic, then AL MANAR INTERNATIONAL · EST. 1995), then everything fades.
 * It cannot get stuck, because nothing in React controls it:
 *  1. The inline head script (splashScript) shows it once per session, and only without
 *     reduced motion, by setting html[data-splash="1"] before first paint.
 *  2. The same script removes the attribute after 1.8 s (watchdog) or on Escape,
 *     with no dependency on hydration, media or fonts.
 *  3. CSS ends it by itself at 1.6 s, even if every script failed after the first paint.
 *  4. It never takes pointer events and never locks scrolling; no button is ever needed.
 */
export function Splash() {
  return (
    <div className="splash" aria-hidden="true">
      <span className="splash__beam" />
      <div className="splash__inner">
        <p className="splash__ar" lang="ar">{brand.shortName.ar}</p>
        <p className="splash__en" lang="en">{brand.shortName.en}<i /> EST. {brand.established}</p>
      </div>
    </div>
  );
}

/** Runs in <head> before first paint. Kept dependency-free on purpose. data-intro tells the hero to wait for the splash. */
export const splashScript = `(function(){try{var d=document.documentElement;if(sessionStorage.getItem('am-splash')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;sessionStorage.setItem('am-splash','1');d.setAttribute('data-splash','1');d.setAttribute('data-intro','after-splash');var done=function(){d.removeAttribute('data-splash');document.removeEventListener('keydown',onKey,true)};var onKey=function(e){if(e.key==='Escape')done()};document.addEventListener('keydown',onKey,true);setTimeout(done,1800)}catch(e){}})();`;
