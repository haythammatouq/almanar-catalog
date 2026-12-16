"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Locale } from "@/i18n/config";
import { ui } from "@/content/ui";
import { asset } from "@/lib/asset";

gsap.registerPlugin(ScrollTrigger);

/**
 * Raw plaster to finished wall. Two renders from the same camera; the painted one
 * is revealed through a brush-edged mask whose position follows scroll (--reveal).
 * Without JS or with reduced motion it rests half painted, so both states show.
 */
export function TransformWipe({ locale }: { locale: Locale }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.add("is-live");
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => el.style.setProperty("--reveal", self.progress.toFixed(4)),
      onRefresh: (self) => el.style.setProperty("--reveal", self.progress.toFixed(4)),
    });
    return () => st.kill();
  }, []);

  return (
    <section ref={ref} className="wipe" aria-labelledby="wipe-title">
      <div className="wipe__stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="wipe__img" src={asset("/media/v7/wall_raw.webp")} srcSet={`${asset("/media/v7/wall_raw-960.webp")} 960w, ${asset("/media/v7/wall_raw.webp")} 1600w`} sizes="100vw" alt="" width={1600} height={900} loading="lazy" decoding="async" />
        <div className="wipe__paint">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="wipe__img" src={asset("/media/v7/wall_painted.webp")} srcSet={`${asset("/media/v7/wall_painted-960.webp")} 960w, ${asset("/media/v7/wall_painted.webp")} 1600w`} sizes="100vw" alt="" width={1600} height={900} loading="lazy" decoding="async" />
        </div>
        <span className="wipe__edge" aria-hidden="true" />
        <div className="wipe__copy">
          <h2 id="wipe-title">{ui.home.transformTitle[locale]}</h2>
          <p>{ui.home.transformBody[locale]}</p>
        </div>
        <span className="wipe__tag wipe__tag--before" aria-hidden="true">{ui.home.before[locale]}</span>
        <span className="wipe__tag wipe__tag--after" aria-hidden="true">{ui.home.after[locale]}</span>
      </div>
    </section>
  );
}
