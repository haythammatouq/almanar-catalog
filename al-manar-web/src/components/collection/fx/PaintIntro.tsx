"use client";

import { useEffect, useState } from "react";

/**
 * Entering the catalog: a curtain of amber paint pours from the top, covers the screen for a beat, then
 * keeps falling and uncovers the page, and the size ladder lights up pack by pack. Once per session, never
 * with reduced motion, never on top of the site splash (that is the intro then). It mounts after hydration,
 * takes no pointer events and holds no content, so the page is complete without it.
 */
export function PaintIntro({ label }: { label: string }) {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const d = document.documentElement;
    if (sessionStorage.getItem("am-paint") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let relight = 0, end = 0;
    const start = requestAnimationFrame(() => {
      sessionStorage.setItem("am-paint", "1");
      if (d.hasAttribute("data-splash")) return;
      setOn(true);
      relight = window.setTimeout(() => {
        document.querySelector(".cx-ladder")?.classList.add("is-relit");
        // the title is written again, now that it can be seen
        const t = document.querySelector(".cx-hero .brush.is-armed");
        if (t) { t.classList.remove("is-painted"); void (t as HTMLElement).offsetWidth; t.classList.add("is-painted"); }
      }, 1150);
      end = window.setTimeout(() => setOn(false), 2100);
    });
    return () => { cancelAnimationFrame(start); clearTimeout(relight); clearTimeout(end); };
  }, []);

  if (!on) return null;
  return (
    <div className="fx-paint" aria-hidden="true">
      <svg className="fx-paint__body" viewBox="0 0 1000 1000" preserveAspectRatio="none">
        <defs>
          <linearGradient id="fx-paint-g" x1="0" y1="0" x2="1" y2="0.2">
            <stop offset="0" stopColor="#b8771f" />
            <stop offset="0.38" stopColor="#f0b04c" />
            <stop offset="0.52" stopColor="#ffd98f" />
            <stop offset="0.66" stopColor="#e9a23b" />
            <stop offset="1" stopColor="#9a6418" />
          </linearGradient>
        </defs>
        <path fill="url(#fx-paint-g)" d="M0 0H1000V900C960 900 952 960 930 960S902 905 860 905 830 1000 800 1000 772 915 720 915 690 948 660 948 632 900 590 900 552 985 520 985 492 910 450 910 418 940 390 940 362 898 320 898 290 990 258 990 230 912 190 912 160 950 130 950 104 902 70 902 44 970 24 970 0 920 0 920Z" />
      </svg>
      <span className="fx-paint__sheen" />
      <p className="fx-paint__label">{label}</p>
    </div>
  );
}
