"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Locale } from "@/i18n/config";
import { chapters, FRAME_COUNT, frameAt, sceneIndexAt, sceneLocalAt, scenes } from "@/content/storyboard";
import { ui } from "@/content/ui";
import { FrameSequence, frameUrl, pickTier } from "./frameSequence";
import "./story.css";

gsap.registerPlugin(ScrollTrigger);

/**
 * The scroll-driven product film with 18 typographic scenes on top.
 * Scroll position (never a timer) picks the frame and the scene, so forward,
 * backward, fast scroll and anchor jumps always land in the same state. The canvas
 * draws the nearest loaded frame, so there is never a blank stage.
 * `--lp` (0..1, progress inside the active scene) drives per-scene motion in CSS.
 *
 * Without JS, or with reduced motion, the same semantic scenes render as a
 * stacked editorial sequence with still frames.
 */
export function StoryScroll({ locale }: { locale: Locale }) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const [enhanced, setEnhanced] = useState(false);
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const section = sectionRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (reduce || !section || !stage || !canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    // Enhancing makes the story much taller; a deep link to a later section (#products, #contact)
    // must land where it points, so remember the target if it sits below the story and re-scroll to it.
    const hashTarget = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    const below = !!hashTarget && !section.contains(hashTarget) && !!(section.compareDocumentPosition(hashTarget) & Node.DOCUMENT_POSITION_FOLLOWING);
    // Switch layouts without animating: otherwise every stacked scene would fade out at once.
    // (a data attribute, because React owns className and would drop an extra class on re-render)
    section.dataset.switching = "";
    section.classList.add("is-enhanced");
    setEnhanced(true);
    requestAnimationFrame(() => requestAnimationFrame(() => { delete section.dataset.switching; }));
    if (below) requestAnimationFrame(() => hashTarget.scrollIntoView({ block: "start", behavior: "instant" }));

    const seq = new FrameSequence(FRAME_COUNT, pickTier());
    let progress = 0;
    let shown = -1;
    let raf = 0;

    const draw = () => {
      raf = 0;
      const img = seq.nearest(frameAt(progress));
      if (!img) return;
      const key = Number(img.dataset.frame);
      const sizeKey = `${canvas.width}x${canvas.height}`;
      if (key === shown && canvas.dataset.size === sizeKey) return;
      shown = key;
      canvas.dataset.size = sizeKey;
      const cw = canvas.width, ch = canvas.height;
      const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      const focus = scenes[sceneIndexAt(progress)].focus;
      const dx = Math.min(0, Math.max(cw - dw, cw / 2 - focus * dw));
      ctx.drawImage(img, dx, (ch - dh) / 2, dw, dh);
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      shown = -1;
      draw();
    };

    const apply = (p: number) => {
      progress = p;
      const i = sceneIndexAt(p);
      const lp = sceneLocalAt(p);
      stage.style.setProperty("--lp", lp.toFixed(4));
      stage.style.setProperty("--p", p.toFixed(4));
      stage.dataset.chapter = scenes[i].chapter;
      setActive(i);
      if (scenes[i].variant === "counter" && counterRef.current) {
        counterRef.current.textContent = String(Math.round(30 * Math.min(1, lp * 1.8)));
      }
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
      seq.prioritize(frameAt(p));
      schedule();
    };

    seq.onLoad = (n) => {
      if (n === 1) setReady(true);
      if (Math.abs(n - frameAt(progress)) < 12) schedule();
    };
    seq.start();

    const st = ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => apply(self.progress),
      onRefresh: (self) => apply(self.progress),
    });

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    document.fonts?.ready.then(refresh).catch(() => {});
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    return () => {
      st.kill();
      window.removeEventListener("load", refresh);
      ro.disconnect();
      cancelAnimationFrame(raf);
      seq.dispose();
    };
  }, []);

  const jumpTo = (chapterId: string) => {
    const section = sectionRef.current;
    const first = scenes.find((s) => s.chapter === chapterId);
    if (!section || !first) return;
    const top = section.getBoundingClientRect().top + window.scrollY;
    const length = section.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + length * (first.range[0] + 0.004), behavior: "smooth" });
  };

  const activeChapter = scenes[active]?.chapter;
  let valueIndex = 0;

  return (
    <section
      ref={sectionRef}
      id="story"
      className={`story${enhanced ? " is-enhanced" : ""}${ready ? " is-ready" : ""}`}
      aria-label={ui.story.label[locale]}
    >
      <div ref={stageRef} className="story__stage" data-chapter="identity">
        <canvas ref={canvasRef} className="story__canvas" aria-hidden="true" />
        <div className="story__veil" aria-hidden="true" />
        {enhanced && !ready && <p className="story__loading" role="status">{ui.story.loading[locale]}</p>}

        <nav className="story__rail" aria-label={ui.story.chapters[locale]}>
          <ol>
            {chapters.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => jumpTo(c.id)} aria-current={enhanced && activeChapter === c.id ? "step" : undefined}>
                  <span>{c.label[locale]}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div className="story__scenes">
          {scenes.map((s, i) => {
            const vi = s.variant === "value" ? valueIndex++ : 0;
            return (
              <article
                key={s.id}
                id={s.id}
                className={`scene scene--${s.variant}${enhanced && i === active ? " is-active" : ""}${enhanced && i < active ? " is-past" : ""}`}
                style={{ "--swatch": s.swatch, "--i": vi } as CSSProperties}
                aria-hidden={enhanced && i !== active ? true : undefined}
              >
                {/* still frame for the stacked (no-JS / reduced-motion) presentation */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="scene__still" src={frameUrl("mobile", Math.round((s.frames[0] + s.frames[1]) / 2))} alt="" loading="lazy" decoding="async" width={960} height={540} />
                {s.numeral && (
                  <p className="scene__numeral" aria-hidden="true" lang="en">
                    {s.variant === "counter" ? <><span ref={counterRef}>{s.numeral}</span><sup>+</sup></> : s.numeral}
                  </p>
                )}
                <div className="scene__card">
                  {s.variant === "value" && <span className="scene__chip" aria-hidden="true" />}
                  {s.kicker && <p className="scene__kicker">{s.kicker[locale]}</p>}
                  <h2 className="scene__title">{s.title[locale]}</h2>
                  {s.body && <p className="scene__body">{s.body[locale]}</p>}
                  {s.items && (
                    <ul className="scene__items">
                      {s.items.map((it) => <li key={it.en}>{it[locale]}</li>)}
                    </ul>
                  )}
                  {s.variant === "universe" && (
                    <a className="btn btn--ink scene__cta" href="#products">{ui.home.explore[locale]}</a>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="story__progress" aria-hidden="true"><div ref={barRef} className="story__bar" /></div>
        <a className="story__skip" href="#products">{ui.story.skip[locale]}</a>
      </div>
    </section>
  );
}
