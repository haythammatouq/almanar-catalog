# V10 "Light reveals colour" homepage: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the V9 homepage with an art-directed, motion-rich V10 homepage. V9 stays restorable from tag `backup/v9-midnight`.

**Architecture:**
- The page and its copy stay server components; the copy is in `src/content/v10.ts`.
- One client `Motion` component owns every GSAP ScrollTrigger scene, wired through `data-*` attributes. It creates one `gsap.context` and reverts it on unmount.
- The hero 3D pack is vanilla three.js, dynamically imported only when WebGL is available, motion is allowed and saveData is off. Otherwise a static WebP is shown.
- Pure maths lives in `src/lib/motion-math.ts` and is unit-tested.

**Tech stack:** Next.js 16 App Router, React 19, strict TS, GSAP 3 + ScrollTrigger (already installed), three (new dependency), Vitest, Playwright. Blender 5.3 headless for the GLB export.

**Spec:** `docs/superpowers/specs/2026-12-16-homepage-v10-light-design.md`

## Global constraints
- Facts only from `src/config/brand.ts` and `src/content/company.ts`. No new numbers, claims, logo or products.
- Headline: "أكثر من لون… جودة تصنع الفرق." / "Beyond Color. Built on Trust." (spec §5 proposal, editable).
- The pack label art (KM Paints) is internal preview only. Keep the existing `ui.v8.packAlt` wording.
- One scroll controller: GSAP ScrollTrigger only. No Lenis or ScrollSmoother.
- Reduced motion: no splash, no pinning, no WebGL, all text visible. No-JS: all text visible (initial hidden states only under `html.js`).
- Keep the token names that `shop.css` / `catalog.css` / studio use: `--c-bg`, `--c-bg-2`, `--c-surface`, `--c-interactive`, `--c-gold`, `--c-heading`, `--c-text`, `--c-muted`, `--c-border`, `--c-card`, `--c-well`, `--c-light`, `--c-button`, `--c-button-text`.
- WhatsApp links via `whatsappUrl()` only. No push or deploy.

## Review focus
1. Fast scroll or anchor jump (nav → #products) through pinned sections must land on the target. Test: the anchor test checks `#products` is in view after a click.
2. RTL horizontal values track must move in the reading direction and not overflow. Test: mobile no-overflow plus a desktop `scrollWidth` check on `/ar` and `/en`.
3. A WebGL failure or slow GLB must leave the static pack visible. Test: reduced-motion and no-JS tests assert the `.hero__fallback` img is visible.
4. Reduced motion must give no pin spacers. Test: reduced-motion asserts `.pin-spacer` count is 0.
5. Splash failsafes must keep working with the new splash markup. Existing splash tests are kept.

---

### Task 1: Pack GLB from Blender
**Files:** Create `production/blender/scripts/export_pack_glb.py`, output `al-manar-web/public/media/v10/pack.glb`.
- [ ] Script opens `scenes/am_v7.blend`, frame 1.
  - Duplicate the `V7_PailRig` hierarchy (body, label, ears, lid group, paint surface, bail converted to mesh).
  - Name nodes `Pack`, `Body`, `Label`, `Lid` (lid group root), `Bail`.
  - Export glTF binary: Y-up, WebP or JPEG textures, the label texture ≤2048 px wide, no animations, no cameras, no lights. Never save the .blend.
- [ ] Run headless; expect a file under 3 MB. Check it in a node script: the node names exist (parse the JSON chunk).
- [ ] Commit.

### Task 2: Tokens, fonts, motion maths
**Files:** Modify `src/styles/tokens.css`, `src/app/[lang]/layout.tsx`. Create `src/lib/motion-math.ts`, `tests/unit/motion-math.test.ts`.
**Produces:**
- `clamp(v,min,max)`
- `progressIn(p:number, start:number, end:number): number` (0..1, clamped)
- `frameAt(p:number, first:number, last:number): number` (integer, clamped)
- `mixHex(a:string,b:string,t:number): string`
- [ ] Tests:
  - `progressIn(0.5,0.4,0.6)===0.5`, `progressIn(0.1,0.4,0.6)===0`, `progressIn(1,0.4,0.6)===1`
  - `frameAt(0,133,205)===133`, `frameAt(1,133,205)===205`, `frameAt(0.5,133,205)===169`
  - `mixHex("#000000","#ffffff",0.5)==="#808080"`
  - all inputs out of range clamp
- [ ] Implement. Then tokens:
  - Values: obsidian `#0B0A09` bg, `#141210` bg-2, `#1C1915` surface, bone `#EFE9DF` heading, `#CFC6B8` text, `#8E857A` muted, amber `#E9A23B` as `--c-gold`.
  - Add `--c-bone`, `--c-ink`, `--c-lamp #FFE7C2`.
  - Paint colours: `--p-terracotta #B5523B`, `--p-teal #1F6F6B`, `--p-ochre #C8922E`, `--p-ultramarine #2B3F8F`, `--p-olive #6B6B3A`.
  - Light mode block uses the same values (V10 is one art-directed theme).
- [ ] Fonts: add Instrument Serif and Manrope; Alexandria gets weights 200–800. Set `--font-display`, `--font-body` and `--font-latin-display`.
- [ ] `npx vitest run`, `npx tsc --noEmit` pass. Commit.

### Task 3: Splash, header, footer, global layer
**Files:** Modify `Splash.tsx`, `splash.css`, `SiteHeader.tsx`, `SiteFooter.tsx`, `globals.css`, `lib/paths.ts`, `content/ui.ts`. Create `components/v10/PointerLight.tsx`.
- [ ] Splash: same `splashScript` and the same three failsafes (watchdog 1.8 s, Escape, CSS end at 1.6 s). The markup is a light beam sweeping across the Arabic + Latin wordmark, done with a moving mask gradient.
- [ ] Header: anchors `home→top`, `story→story`, `products→products`, `contact→contact`. The theme switch is removed from V10. Add a thin scroll-progress hairline in amber.
- [ ] Footer: oversized Latin wordmark line, plus the existing verified links.
- [ ] PointerLight: on fine pointers, without reduced motion, it sets `--mx`/`--my` on `<html>` through rAF. It also adds the film grain overlay (`aria-hidden`).
- [ ] Commit.

### Task 4: Hero with WebGL pack
**Files:** Create `components/v10/Hero.tsx` (server markup), `components/v10/HeroStage.tsx` (client), `components/v10/packScene.ts`, `components/v10/hero.css`.
**Produces:** `createPackScene(canvas: HTMLCanvasElement, opts:{ url:string; onReady():void; onError(e:unknown):void }): { setProgress(p:number):void; setPointer(x:number,y:number):void; dispose():void }`
- [ ] Scene:
  - Pack centred on a dark floor with a soft reflection (a mirrored, faded copy or a planar gradient).
  - A spot light follows the pointer; a warm rim light; ACES tone mapping; `pixelRatio ≤ 1.75`.
  - `setProgress` maps 0→1 to a Y rotation of 0→1.2π, the lid rising to 0.12 m and tilting, and a camera dolly.
  - The loop renders only while the hero is on screen (IntersectionObserver).
- [ ] HeroStage shows `/media/v7/pack_hero.webp` as `.hero__fallback`. It loads three only when `canUseWebGL() && !reduceMotion && !saveData`, then crossfades to the canvas on ready.
- [ ] Hero markup: kicker "EST. 1990 · AMMAN", the split-line headline, the support line, CTAs `#products` and `#story`, and a scroll cue.
- [ ] Commit.

### Task 5: Story chapters and the Motion controller
**Files:** Create `content/v10.ts`, `components/v10/Motion.tsx`, `components/v10/Pour.tsx`, `components/v10/LightWall.tsx`, `components/v10/story.css`. Modify `app/[lang]/page.tsx`, `app/[lang]/home.css`.
- [ ] `Motion.tsx`: one `useGSAP`/`gsap.context`, `matchMedia` for `(prefers-reduced-motion: no-preference)` and `(min-width: 900px)`. Scenes:
  - `[data-lines]` line reveals
  - `[data-sweep]` 1990 light sweep
  - `[data-words]` word highlight scrub
  - `[data-track]` horizontal values pin (desktop only, direction from `dir`)
  - `[data-wipe]` clip-path wipes
  - the hero pin, driving `HeroStage` through a `am:hero-progress` CustomEvent
- [ ] `Pour.tsx`: a canvas scrub of frames 133–205 using the existing `FrameSequence` (with a frame-offset parameter added) and `frameAt`. Uses a static poster frame when motion is reduced.
- [ ] `LightWall.tsx`: the `wall_raw` photo; the painted layer is revealed by a radial mask at the pointer (or by a drag or tap on touch). Five swatches (the paint tokens) tint the paint layer. A note says the colours are illustrative.
- [ ] Page order:
  1. Hero
  2. `#story`: 1990, pour/quality, vision and mission, values track
  3. Light wall
  4. Audiences marquee
  5. `#products`: catalog, restyled heading
  6. `#contact`: statement, actions, LocationCard
- [ ] Commit.

### Task 6: Catalog and contact restyle
**Files:** Modify `components/catalog/shop.css` (only where the tokens do not carry it), the contact styles in `story.css`.
- [ ] Cards on obsidian with an amber focus/hover light. The search and filter logic is untouched.
- [ ] Commit.

### Task 7: Tests and verification
**Files:** Modify `tests/e2e/site.spec.ts`.
- [ ] Update:
  - The headline assertion becomes the V10 headline.
  - The anchors become `top/story/products/contact`.
  - The theme-switch test is replaced by "no theme switch in V10".
  - Reduced motion: `.pin-spacer` count is 0 and `.hero__fallback` is visible.
  - Desktop `/ar` and `/en`: `document.documentElement.scrollWidth <= innerWidth`.
- [ ] Run lint, tsc, vitest, build, prod e2e and dev e2e. Fix failures.
- [ ] Browser review at 1440, 1920 and 390 px, AR and EN.
- [ ] Update `PROJECT_STATUS.md` / `NEXT_ACTIONS.md`. Commit.
