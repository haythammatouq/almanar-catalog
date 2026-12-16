"use client";

import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";

/**
 * Marks a block for its one entrance animation when it scrolls into view.
 * Server HTML is fully visible (no JS, no reduced-motion cost): only after hydration,
 * and only with motion allowed, does it become "pending" and then "in".
 * The animation itself lives in CSS ([data-reveal]).
 */
export function Reveal({ as = "div", children, ...rest }: { as?: "div" | "article"; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  const divRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const [state, setState] = useState<"static" | "pending" | "in">("static");

  useEffect(() => {
    const el = divRef.current ?? articleRef.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < innerHeight * 0.9) return; // already on screen: never hide what was seen
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setState("in"); io.disconnect(); }
    }, { rootMargin: "0px 0px -12% 0px" });
    const raf = requestAnimationFrame(() => setState((s) => (s === "static" ? "pending" : s)));
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  return as === "article"
    ? <article ref={articleRef} data-reveal={state} {...rest}>{children}</article>
    : <div ref={divRef} data-reveal={state} {...rest}>{children}</div>;
}
