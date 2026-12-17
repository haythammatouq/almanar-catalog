"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { agent as A } from "@/content/agent";
import { brands, products } from "@/data/collection";
import { whatsappUrl } from "@/lib/whatsapp";
import { AGENT_COUNTRIES, countryName, detectCountry, hasFlag } from "@/lib/visitor-country";
import { asset } from "@/lib/asset";
import { WaIcon } from "./WhatsAppFloat";
import "./agent.css";

const KEY = "am-agent";
const QUIET_DAYS = 7;
const DELAY = 9000;
const STRIPS = 40;

/**
 * "Become our agent in <your country>": a lighthouse beam (al-manar is the lighthouse) sweeps a dotted globe and
 * settles on the visitor's country, guessed on the device (see visitor-country.ts). Shown once, a while after
 * arrival, never over an open dialog; dismissed, it stays quiet for a week. ?agent=XX shows it at once for XX.
 */
export function AgentInvite({ locale: l }: { locale: Locale }) {
  const [code, setCode] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const titleId = useId();
  const cta = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const forced = new URLSearchParams(location.search).get("agent")?.toUpperCase();
    if (forced && /^[A-Z]{2}$/.test(forced)) { const t = window.setTimeout(() => { setCode(forced); setOpen(true); }, 600); return () => window.clearTimeout(t); }
    if (navigator.webdriver) return;
    try {
      const last = Number(localStorage.getItem(KEY) ?? 0);
      if (Date.now() - last < QUIET_DAYS * 864e5) return;
    } catch { return; }
    const found = detectCountry();
    if (!found) return;
    let t = 0;
    const tryOpen = () => {
      const d = document.documentElement;
      if (d.hasAttribute("data-dialog") || d.hasAttribute("data-splash")) { t = window.setTimeout(tryOpen, 4000); return; }
      setCode(found);
      setOpen(true);
    };
    t = window.setTimeout(tryOpen, DELAY);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  function close() {
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* private mode */ }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setOpen(false); return; }
    setLeaving(true);
    window.setTimeout(() => { setOpen(false); setLeaving(false); }, 520);
  }

  if (!open || !code) return null;
  const name = countryName(code, l);
  const fill = (s: string) => s.replaceAll("{country}", name)
    .replaceAll("{brands}", new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(brands.length))
    .replaceAll("{products}", new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-US").format(products.length));
  const home = code === "JO";

  return (
    <aside className={`ag${leaving ? " is-leaving" : ""}`} role="dialog" aria-modal="false" aria-labelledby={titleId} lang={l} dir={l === "ar" ? "rtl" : "ltr"}>
      <button type="button" className="ag__x" onClick={close} aria-label={A.close[l]}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>

      <div className="ag__stage" aria-hidden="true">
        <svg className="ag__globe" viewBox="-100 -100 200 200">
          <defs>
            <radialGradient id="ag-glow"><stop offset="0" stopColor="#E9A23B" stopOpacity="0.35" /><stop offset="1" stopColor="#E9A23B" stopOpacity="0" /></radialGradient>
          </defs>
          <circle r="96" fill="url(#ag-glow)" />
          <g className="ag__meridians">
            {[0, 30, 60, 90, 120, 150].map((a) => (
              <ellipse key={a} rx={Math.abs(Math.cos((a * Math.PI) / 180)) * 78 + 0.5} ry="78" />
            ))}
          </g>
          {[-52, -26, 0, 26, 52].map((y) => <ellipse key={y} className="ag__lat" cy={y} rx={Math.sqrt(78 * 78 - y * y)} ry={Math.sqrt(78 * 78 - y * y) * 0.16} />)}
          <circle className="ag__rim" r="78" />
        </svg>
        <span className="ag__beam" />
        {hasFlag(code) ? (
          <span className="ag__mast" key={code}>
            <span className="ag__pole"><i /></span>
            {/* the flag cut in vertical strips that ripple one after another: a flag in the wind, no WebGL */}
            <span className="ag__cloth" style={{ "--flag": `url(${asset(`/media/flags/${code.toLowerCase()}.svg`)})`, "--n": STRIPS } as React.CSSProperties}>
              {Array.from({ length: STRIPS }, (_, i) => <span key={i} style={{ "--i": i } as React.CSSProperties} />)}
            </span>
          </span>
        ) : <span className="ag__code" key={code}>{code}</span>}
        <span className="ag__pin"><i /><i /><b /></span>
        <span className="ag__tower"><span /></span>
      </div>

      <div className="ag__body">
        <p className="ag__kicker">{A.kicker[l]}</p>
        <h2 className="ag__title" id={titleId}>
          <span className="ag__lead">{(home ? A.titleHome : A.title)[l]}</span>
          <span className="ag__in">{A.in[l]}</span>
          <span className="ag__country" key={code}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {hasFlag(code) && <img className="ag__chip" src={asset(`/media/flags/${code.toLowerCase()}.svg`)} alt="" width={36} height={36} />}
            <span className="ag__name">{name}</span>
          </span>
        </h2>
        <p className="ag__text">{fill(A.body[l])}</p>

        <a ref={cta} className="ag__cta" href={whatsappUrl(fill(A.message[l]))} target="_blank" rel="noopener noreferrer" onClick={close}>
          <WaIcon /><span>{A.cta[l]}</span>
        </a>
        <div className="ag__foot">
          <button type="button" className="ag__later" onClick={close}>{A.later[l]}</button>
          {picking ? (
            <select
              className="ag__pick" autoFocus aria-label={A.change[l]} value={AGENT_COUNTRIES.includes(code) ? code : ""}
              onChange={(e) => { if (e.target.value) setCode(e.target.value); setPicking(false); }}
              onBlur={() => setPicking(false)}
            >
              {!AGENT_COUNTRIES.includes(code) && <option value="">{name}</option>}
              {AGENT_COUNTRIES.map((c) => <option key={c} value={c}>{countryName(c, l)}</option>)}
            </select>
          ) : (
            <button type="button" className="ag__change" onClick={() => setPicking(true)} title={A.guessed[l]}>{A.change[l]}</button>
          )}
        </div>
      </div>
    </aside>
  );
}
