"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { otherLocale, type Locale } from "@/i18n/config";
import { ui } from "@/content/ui";
import { anchors, swapLocale } from "@/lib/paths";
import { setTheme, useTheme } from "@/lib/theme";
import { whatsappUrl, messages } from "@/lib/whatsapp";
import { asset } from "@/lib/asset";
import { Wordmark } from "./Wordmark";
import { WaIcon } from "./WhatsAppFloat";

/** Dark/light switch: a small track with a bead; role="switch", checked = light mode. */
export function ThemeSwitch({ locale }: { locale: Locale }) {
  const mode = useTheme();
  const light = mode === "light";
  return (
    <button
      type="button" role="switch" className="theme-switch" aria-checked={light}
      aria-label={ui.v9.themeLight[locale]} title={light ? ui.v9.themeToDark[locale] : ui.v9.themeToLight[locale]}
      onClick={() => setTheme(light ? "dark" : "light")}
    >
      <svg className="theme-switch__moon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true"><path d="M13 9.6A5.5 5.5 0 0 1 6.4 3 5.5 5.5 0 1 0 13 9.6Z" /></svg>
      <svg className="theme-switch__sun" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true"><circle cx="8" cy="8" r="2.8" /><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1" /></svg>
      <span className="theme-switch__bead" aria-hidden="true" />
    </button>
  );
}

/**
 * Compact navigation: wordmark, four section anchors (gold hairline under the section
 * in view), theme switch, language and WhatsApp. One quiet band over every section.
 * On small screens a full-screen menu opens.
 */
export function SiteHeader({ locale }: { locale: Locale }) {
  const pathname = usePathname() ?? `/${locale}`;
  const onHome = pathname === `/${locale}` || pathname === `/${locale}/`;
  const [open, setOpen] = useState(false);
  const [lifted, setLifted] = useState(false);
  const [paper, setPaper] = useState(true);   // over the homepage's first page, which is light in both themes
  const [current, setCurrent] = useState<string>("top");
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let raf = 0;
    const probe = () => {
      raf = 0;
      setLifted(window.scrollY > 16);
      if (onHome) {
        const first = document.getElementById("top");
        setPaper(!!first && first.getBoundingClientRect().bottom > 68);
        const mid = window.innerHeight * 0.35;
        let id = "top";
        for (const [, a] of anchors) {
          const s = document.getElementById(a);
          if (s && s.getBoundingClientRect().top <= mid) id = a;
        }
        setCurrent(id);
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(probe); };
    probe();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, [pathname, onHome]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); toggleRef.current?.focus(); } };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); root.style.overflow = prev; };
  }, [open]);

  const other = otherLocale(locale);
  const link = (id: string) => (onHome ? `#${id}` : asset(`/${locale}#${id}`));
  const otherHref = asset(onHome ? `/${other}` : swapLocale(pathname, other));

  return (
    <header className={`site-header${lifted ? " is-lifted" : ""}${onHome && paper && !open ? " is-paper" : ""}`}>
      <div className="site-header__bar">
        <Wordmark locale={locale} />
        <nav className="primary-nav" aria-label={ui.nav.main[locale]}>
          <ul>
            {anchors.map(([k, id]) => (
              <li key={k}>
                <a href={link(id)} aria-current={onHome && current === id ? "location" : undefined}>{ui.nav.anchors[k][locale]}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="header-actions">
          <ThemeSwitch locale={locale} />
          <a className="hdr-lang" href={otherHref} hrefLang={other} lang={other} aria-label={ui.nav.switchLabel[locale]}>
            {ui.nav.switchTo[locale]}
          </a>
          <a className="hdr-wa" href={whatsappUrl(messages.general[locale])} target="_blank" rel="noopener noreferrer">
            <WaIcon /><span>{ui.nav.whatsapp[locale]}</span>
          </a>
          <button ref={toggleRef} type="button" className="menu-toggle" aria-expanded={open} aria-controls="mobile-menu" aria-label={ui.nav.menu[locale]} onClick={() => setOpen(true)}>
            <span>{ui.nav.menu[locale]}</span><i aria-hidden="true" />
          </button>
        </div>
      </div>
      <i className="site-header__progress" data-progress aria-hidden="true" />

      <div id="mobile-menu" className="sheet" data-open={open} hidden={!open} role="dialog" aria-modal="true" aria-label={ui.nav.menu[locale]}>
        <div className="sheet__top">
          <Wordmark locale={locale} />
          <button ref={closeRef} type="button" className="sheet__close" onClick={() => { setOpen(false); toggleRef.current?.focus(); }}>{ui.nav.close[locale]}</button>
        </div>
        <ul>
          {anchors.map(([k, id], i) => (
            <li key={k}>
              <a href={link(id)} onClick={() => setOpen(false)} style={{ "--i": i } as CSSProperties}>
                {ui.nav.anchors[k][locale]}<small aria-hidden="true">0{i + 1}</small>
              </a>
            </li>
          ))}
        </ul>
        <div className="sheet__actions">
          <a className="btn btn--solid" href={whatsappUrl(messages.general[locale])} target="_blank" rel="noopener noreferrer">{ui.nav.whatsapp[locale]}</a>
          <a className="btn btn--ghost" href={otherHref} hrefLang={other} lang={other}>{ui.nav.switchTo[locale]}</a>
        </div>
      </div>
    </header>
  );
}
