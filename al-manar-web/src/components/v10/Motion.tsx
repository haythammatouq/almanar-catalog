"use client";


import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * The V10 motion layer: the one place where homepage scroll scenes are created (GSAP ScrollTrigger is
 * the only scroll controller; there is no smooth-scroll engine). Scenes are declared in markup with data
 * attributes, so the page stays server-rendered and fully readable without JS or with reduced motion:
 *
 *   [data-hero]          pinned on desktop; progress is sent as window event "am:hero" (0..1)
 *   [data-reveal]        rises and fades in once; children of [data-stagger] go one after another
 *   [data-sweep]         a light band sweeps across the text (CSS var --sweep), scrubbed
 *   [data-words]         its .w words light up while it crosses the viewport, scrubbed
 *   [data-track]         pinned horizontal track on desktop, moving in the reading direction
 *   [data-wipe]          opens from a framed window to full bleed, scrubbed
 *   [data-drift="n"]     parallax drift of n % of its height, scrubbed
 *
 * Everything is reverted on unmount. With reduced motion nothing is created (no pin spacers).
 */
export function Motion() {

  useGSAP(() => {
    const root = document.documentElement;
    const rtl = root.dir === "rtl";
    const mm = gsap.matchMedia();

    // page progress for the header hairline (runs with reduced motion too: it is a state, not an animation)
    ScrollTrigger.create({
      start: 0, end: "max",
      onUpdate: (s) => root.style.setProperty("--page-progress", s.progress.toFixed(4)),
    });

    mm.add({ motion: "(prefers-reduced-motion: no-preference)", desk: "(min-width: 900px)" }, (ctx) => {
      const { motion, desk } = ctx.conditions as { motion: boolean; desk: boolean };
      if (!motion) {
        window.dispatchEvent(new CustomEvent("am:hero", { detail: 0 }));
        return;
      }

      // ---- hero
      const hero = document.querySelector<HTMLElement>("[data-hero]");
      if (hero) {
        const send = (p: number) => window.dispatchEvent(new CustomEvent("am:hero", { detail: p }));
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: hero, start: "top top", end: desk ? "+=120%" : "bottom top",
            pin: desk, pinSpacer: hero.closest<HTMLElement>("[data-hero-pin]") ?? undefined,
            scrub: true, onUpdate: (s) => send(s.progress),
          },
        });
        // Only elements without CSS entrance animations are tweened, always with explicit start values:
        // GSAP must never sample a CSS keyframe mid-flight (it would freeze that frame as the start state).
        const content = hero.querySelector(".v-hero__content");
        tl.fromTo(hero.querySelector(".v-hero__title .v-line:nth-child(1)"), { xPercent: 0 }, { xPercent: rtl ? 12 : -12, ease: "none" }, 0)
          .fromTo(hero.querySelector(".v-hero__title .v-line:nth-child(2)"), { xPercent: 0 }, { xPercent: rtl ? -8 : 8, ease: "none" }, 0)
          .fromTo(content, { y: 0, autoAlpha: 1 }, { y: -90, ease: "none", duration: 1 }, 0)
          .fromTo(content, { autoAlpha: 1 }, { autoAlpha: 0, ease: "none", duration: 0.45 }, 0.55)
          .fromTo(hero.querySelector(".v-hero__foot-wrap"), { autoAlpha: 1 }, { autoAlpha: 0, ease: "none", duration: 0.25 }, 0);
      }

      // ---- reveals
      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
        const items = el.hasAttribute("data-stagger") ? Array.from(el.children) : [el];
        gsap.from(items, {
          y: 48, autoAlpha: 0, duration: 1.1, ease: "expo.out", stagger: 0.09,
          scrollTrigger: { trigger: el, start: "top 86%", once: true },
        });
      });

      // ---- light sweep across type
      gsap.utils.toArray<HTMLElement>("[data-sweep]").forEach((el) => {
        gsap.fromTo(el, { "--sweep": "-40%" }, {
          "--sweep": "140%", ease: "none",
          scrollTrigger: { trigger: el, start: "top 90%", end: "bottom 20%", scrub: true },
        });
      });

      // ---- words light up as they are read
      gsap.utils.toArray<HTMLElement>("[data-words]").forEach((el) => {
        gsap.fromTo(el.querySelectorAll(".w"), { opacity: 0.16 }, {
          opacity: 1, ease: "none", stagger: 0.12,
          scrollTrigger: { trigger: el, start: "top 78%", end: "bottom 50%", scrub: true },
        });
      });

      // ---- framed window opens to full bleed
      gsap.utils.toArray<HTMLElement>("[data-wipe]").forEach((el) => {
        gsap.fromTo(el, { clipPath: "inset(9% 7% 9% 7% round 6px)" }, {
          clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "none",
          scrollTrigger: { trigger: el, start: "top 95%", end: "top 25%", scrub: true },
        });
      });

      // ---- parallax drift
      gsap.utils.toArray<HTMLElement>("[data-drift]").forEach((el) => {
        const n = Number(el.dataset.drift) || 10;
        gsap.fromTo(el, { yPercent: -n / 2 }, {
          yPercent: n / 2, ease: "none",
          scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true },
        });
      });

      // ---- horizontal values track (desktop only; mobile stacks vertically in CSS)
      if (desk) {
        gsap.utils.toArray<HTMLElement>("[data-track]").forEach((section) => {
          const track = section.querySelector<HTMLElement>(".v-track");
          if (!track) return;
          const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
          gsap.to(track, {
            x: () => (rtl ? distance() : -distance()), ease: "none",
            scrollTrigger: {
              trigger: section, start: "top top", end: () => `+=${distance()}`,
              pin: true, scrub: true, invalidateOnRefresh: true, anticipatePin: 1,
            },
          });
        });
      }
    });

    // A refresh puts the scroll back where it was. If the visitor has just followed a link to a section (the
    // menu, early in the load), that would stop them short: take them on to the section afterwards.
    // Jumps to a section (the menu, the hero buttons, a link straight to one). The browser's own smooth scroll
    // can be cut short while the page starts (a ScrollTrigger refresh or pin writes the scroll position), so the
    // page carries the jump itself: it goes on until the section is reached, the visitor scrolls by themselves,
    // or 8 s have passed (a single refresh writes the scroll several times, so tries are not counted).
    let pending: string | null = decodeURIComponent(location.hash.slice(1)) || null;
    let since = performance.now(), again = 0;
    const target = () => (pending && performance.now() - since < 8000 ? document.getElementById(pending) : null);
    const resume = () => { if (target()) requestAnimationFrame(() => target()?.scrollIntoView()); };
    const retry = () => { clearTimeout(again); again = window.setTimeout(resume, 120); };
    const reached = (t: HTMLElement) => {
      const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      return Math.abs(t.getBoundingClientRect().top - pad) < 40 || bottom;
    };
    const onEnd = () => { const t = target(); if (!t) return; if (reached(t)) pending = null; else retry(); };
    const own = () => { pending = null; };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      const id = a ? decodeURIComponent(a.getAttribute("href")!.slice(1)) : "";
      if (!id || !document.getElementById(id)) return;
      e.preventDefault();
      history.pushState(history.state, "", `#${encodeURIComponent(id)}`);
      pending = id; since = performance.now();
      resume();
    };
    const onHash = () => { pending = decodeURIComponent(location.hash.slice(1)) || null; since = performance.now(); resume(); };
    const refresh = () => ScrollTrigger.refresh();
    const mine = ["wheel", "touchstart", "keydown"] as const;
    document.addEventListener("click", onClick);
    window.addEventListener("hashchange", onHash);
    window.addEventListener("scrollend", onEnd);
    for (const e of mine) window.addEventListener(e, own, { passive: true });
    ScrollTrigger.addEventListener("refresh", resume);
    resume();   // the pins above now exist: finish a jump made before they did
    document.fonts?.ready.then(refresh);
    window.addEventListener("load", refresh);
    return () => {
      window.removeEventListener("load", refresh);
      clearTimeout(again);
      document.removeEventListener("click", onClick);
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("scrollend", onEnd);
      for (const e of mine) window.removeEventListener(e, own);
      ScrollTrigger.removeEventListener("refresh", resume);
      mm.revert();
    };
  }, []);

  return null;
}
