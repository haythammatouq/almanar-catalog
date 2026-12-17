"use client";

import { useEffect, useId, useRef, type ElementType, type ReactNode } from "react";

/**
 * A heading that a brush writes when it comes into view: the words are uncovered in the reading direction
 * behind a loaded amber brush head, and a hand-drawn stroke is laid under them. The text is real and always
 * in the DOM; without JS or with reduced motion it is simply there (the hidden state is only set by JS).
 */
export function BrushTitle({ as: Tag = "h2", className = "", children, id, lang, delay = 0 }: {
  as?: ElementType; className?: string; children: ReactNode; id?: string; lang?: string; delay?: number;
}) {
  const ref = useRef<HTMLElement>(null);
  const grad = `bt-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.add("is-armed");
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      el.classList.add("is-painted");
      io.disconnect();
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} id={id} lang={lang} className={`brush ${className}`} style={{ "--brush-delay": `${delay}ms` } as React.CSSProperties}>
      <span className="brush__line"><span className="brush__ink">{children}</span><span className="brush__head" aria-hidden="true" />
      <span className="brush__swash" aria-hidden="true">
        {/* one tapered calligraphic stroke: hairline at the ends, full in the middle, in a gold gradient */}
        <svg className="brush__stroke" viewBox="0 0 300 16" preserveAspectRatio="none">
          <defs>
            <linearGradient id={grad} x1="0" x2="1">
              <stop offset="0" stopColor="var(--brush-color, var(--c-gold))" stopOpacity="0.15" />
              <stop offset="0.35" stopColor="var(--brush-color, var(--c-gold))" />
              <stop offset="0.7" stopColor="#F6CF86" />
              <stop offset="1" stopColor="var(--brush-color, var(--c-gold))" stopOpacity="0.9" />
            </linearGradient>
          </defs>
          <path fill={`url(#${grad})`} d="M1 10.5C46 7.6 102 5.2 160 5.4S262 7.2 299 6.2C278 9.6 230 11.7 168 11.6S62 11.3 1 10.5Z" />
        </svg>
        <span className="brush__gem" />
      </span></span>
    </Tag>
  );
}
