"use client";

import { useEffect, useRef, type ElementType, type ReactNode } from "react";

/**
 * A heading that a brush writes when it comes into view: the words are uncovered in the reading direction
 * behind a loaded amber brush head, and a hand-drawn stroke is laid under them. The text is real and always
 * in the DOM; without JS or with reduced motion it is simply there (the hidden state is only set by JS).
 */
export function BrushTitle({ as: Tag = "h2", className = "", children, id, lang, delay = 0 }: {
  as?: ElementType; className?: string; children: ReactNode; id?: string; lang?: string; delay?: number;
}) {
  const ref = useRef<HTMLElement>(null);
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
      <span className="brush__line"><span className="brush__ink">{children}</span><span className="brush__head" aria-hidden="true" /></span>
      <svg className="brush__stroke" viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden="true">
        <path d="M3 9C40 4 80 11 120 7S200 3 240 8 285 6 297 5" pathLength="1" />
      </svg>
    </Tag>
  );
}
