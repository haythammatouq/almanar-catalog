# V10 homepage: "Light reveals colour" (النور يكشف اللون)

Date: 2026-12-16 · Branch `redesign/homepage-v10` (from V9) · Status: approved direction, design proposal only (not client-approved).

## Intent
The owner asked for a creative, elite, motion-rich site at the level of global brands, with full creative freedom.
V9 (calm, catalog-first) stays as the backup: branch `redesign/homepage-v9-midnight`, tag `backup/v9-midnight`.
V7 (long cinematic film, bright grey studio) was rejected by the client for its look; V10 must not be a long silent film.

## Concept
*Al Manar* means the lighthouse, the source of light. Light is the motion language. A beam sweeps a dark surface, and colour appears wherever the light lands.
This is a motion idea, not a logo or a registered symbol. It can be removed without touching the content.

## Goals
- An unmistakable first impression: a real-time 3D pack (from the existing Blender model, with the faithful reference label), lit by a light that follows the pointer.
- The company is the narrative: 1990, quality, vision, mission, five values and audiences. Each chapter has its own composition; no repeated card grid.
- The catalog is one click away at all times (hero CTA plus nav) and keeps all of its V9 logic.
- Contact stays big, clear and direct.

## Non-goals and anti-goals
- No long autoplay or scroll-jacked film. No second smooth-scroll engine. No fake content.
- No hidden essential content: every word is semantic HTML. Without JS, WebGL or motion, the page still reads completely.
- No cheap effects: no neon, no particles for their own sake, no glassmorphism everywhere.

## Constraints (CLAUDE.md)
Brand facts only from `brand.ts` and `company.ts`. The KM pack art is internal preview only. One scroll controller (GSAP ScrollTrigger).
Every animation has a reduced-motion path. Local commits only.

## Approaches considered
1. **Vanilla three.js hero + GSAP ScrollTrigger chapters (chosen).** Full control, small bundle, lazy-loaded only on capable devices, image fallback.
2. React Three Fiber + drei: faster to write, but heavier, and adds a React render loop on top of GSAP.
3. Pre-rendered frames only (as V7): photoreal, but this is the look the client rejected, and it is not interactive.

## Design (builder decisions)
- **Identity tokens (proposal):** obsidian warm black `#0B0A09`, bone `#EFE9DF`, lamp light `#FFE7C2`, signature accent "Manar amber" `#E9A23B`.
  Per-chapter paint colours (illustrative): terracotta, teal, ochre, ultramarine, olive. One art-directed theme; the V9 light/dark switch is not shown.
- **Type:** Display Arabic Alexandria (variable, heavy for big type), Latin display Instrument Serif. Body IBM Plex Sans Arabic + Manrope. All OFL via next/font.
- **Sections:**
  1. Splash (≤1.6 s, CSS only, same failsafes as V9): a light line sweeps and lights the wordmark.
  2. Hero (pinned ~1.6 viewports): WebGL pack with spot light following the pointer and a soft floor reflection.
     Scroll rotates the pack and lifts the lid, and the headline splits. Spec headline: "أكثر من لون… جودة تصنع الفرق." / "Beyond Color. Built on Trust.".
     CTAs: explore products and our story.
  3. 1990: a giant numeral revealed by a scroll-driven light sweep, plus the founding paragraph in line reveals.
  4. The pour: bone studio band; the V7 pour frames 133–205 scrubbed on a canvas next to "الجودة تبدأ من التفاصيل".
  5. Vision and mission: words light up as you read (scroll-scrubbed highlight).
  6. Values: a horizontal pinned track of five tall paint panels, each its own colour (RTL-aware). Vertical stack on mobile.
  7. Light & colour: a wall photo with a pointer-driven light that reveals the painted state; swatches change the paint.
  8. Audiences: a large-type marquee.
  9. Catalog: V9 HomeCatalog logic, restyled to V10 tokens.
  10. Contact: a huge statement, magnetic actions, the location card.
  11. Footer: an oversized wordmark.
- **Global:** a soft light halo following the pointer on dark sections (fine pointers only), film grain, clip-path wipes between chapters, a chapter progress rail.
- **Fallbacks:** reduced motion, no WebGL, low-power or save-data → a static pack image and fully visible text. Mobile gets its own shorter composition.

## Left to the builder
Exact timings and easings, GLB compression, which motion runs on mobile, and the test updates for the new structure.
