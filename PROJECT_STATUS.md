# Project Status: Al Manar International

## Catalog sizes from the supplier's WhatsApp (2026-12-17)
`Reference_Assets/Catalog_34_V2/whatsapp-updates-2026-12-17.json` (the client's patch) is applied by `scripts/import-catalog.mjs` on top of the untouched bundle: 23 packs get a confirmed size (kg or L, never converted), the supplier's name for the pack, and colours where given (kerb emulsion black/yellow; gloss oil paint "several colours"). The size status reads "Size confirmed by the company", distinct from "Printed on the pack". Luxses Hardware was split into hot black bitumen (am-28 15 kg, am-23 20 kg) and cold black petroleum bitumen (am-01 1 kg); Polycoat lost am-21 (white water-based, 25 kg) and am-18 (cold petroleum, 10 kg) to their own products. Now 24 products, 34 packs. Contradicted copy (kerb paint, RT eggshell sheen) is corrected in `src/data/collection/copy-fixes.json`; split products show no usage steps until the TDS arrives. The catalog hero's size ladder now shows confirmed sizes from 0.5 L to 25 kg. Images untouched.

## Product collection: Catalog 34 V2 (2026-12-17, branch `redesign/homepage-v10`, local only)
The client's product bundle (`Al_Manar_Claude_Catalog_34_V2.zip`) is live in the site: 21 products, 34 packs, 7 categories, 6 brands (Luxses, RT, Lakers, OPTEMA PLAST, SISAR, STEEL).
- **Source:** the bundle's docs and `catalog.json` are kept in `Reference_Assets/Catalog_34_V2/` (never published). `al-manar-web/scripts/import-catalog.mjs` writes `src/data/collection/catalog.json` with internal size estimates, review notes and original-photo references stripped, measures each pack's visible box, and writes WebP copies (`public/media/products/w480`, `w1200`). The 34 PNGs are in `public/media/products/` unchanged.
- **Sizes:** only the 5 sizes printed on the original labels are shown as quantities (RT primer 0.5/0.9/3.6 L, linseed oil 830 mL and 3.6 kg). Every other pack shows its packaging label (small, gallon, drum, …) and "Ask about size and availability". Packs are drawn at a relative scale by packaging class (`packScale` in `src/data/collection/index.ts`); this compares pack shapes and is never presented as a capacity.
- **Catalog** `/[lang]/products`: hero with a size ladder (0.5 L tin up to the drum), brand plates, sticky search (Arabic/English, normalised) plus category tabs, sidebar or phone sheet filters for category, brand and pack size, results grouped by brand. Filters live in the URL (`?q=&cat=&brand=&size=`). One card per product; size chips swap the pack on the card.
- **Product pages** `/[lang]/products/[slug]` (42 prerendered): lit stage, size lineup as a keyboard radio group, `?v=<variant.id>` deep links with fallback to the default pack, WhatsApp inquiry carrying product, pack label and pack id, how-to-use with the manufacturer-precedence note, linseed fire-safety note, related products.
- **Homepage chapter 07** shows the widest range of each brand and links to the catalog. The old `[category]` routes and the dev-fixture catalog spec are removed; the old `components/catalog/*` files are no longer used.
- **Checks:** tsc, lint, build and the GitHub Pages export pass; vitest 20/20; new `tests/e2e/collection.spec.ts` 15 passed / 1 skipped (exact image per pack for all products, no duplicate cards, no estimates published). Full prod e2e: the 3 splash/hero tests that failed once passed on rerun (flaky under load).

## V10 "Light reveals colour" (2026-12-16, branch `redesign/homepage-v10`, local only, from V9)
**Not approved by the client.** The concept plays on المنار as a lighthouse: light moves across a dark stage, and wherever it lands, colour appears.
Design: `docs/superpowers/specs/2026-12-16-homepage-v10-light-design.md`. Plan: `docs/superpowers/plans/2026-12-16-homepage-v10-light.md`.
- **Backup:** V9 is kept as tag `backup/v9-midnight` and branch `redesign/homepage-v9-midnight`. Nothing was deleted.
- **Homepage order:** splash (light beam, ≤1.6 s) → hero → 01 origin (1995) → 02 craft (film excerpt) → 03 vision/mission → 04 five values → 05 light wall → 06 partners → 07 catalog → 08 contact → footer.
- **Hero:** a live three.js scene of the pack, loaded from `public/media/v10/pack.glb` (2.1 MB).
  - The GLB is exported from the V7 Blender scene by `production/blender/scripts/export_pack_glb.py`.
  - A spotlight follows the pointer, and the lid opens as you scroll.
  - Falls back to `/media/v7/pack_hero.webp` without WebGL, with reduced motion, or with Save-Data.
- **Motion:** one GSAP ScrollTrigger controller (`components/v10/Motion.tsx`), driven by data attributes:
  - pinned hero, sweeps, word scrubs, wipes, parallax, and a horizontal values track
  - no pinning on mobile or with reduced motion
- **Light wall** (`components/v10/LightWall.tsx`): a pointer- or touch-driven light pool reveals one of five illustrative paint colours on a plaster wall, with a "paint the whole wall" toggle.
- **Tokens and fonts:** obsidian, bone, lamp and amber, plus five paint colours (proposed, unofficial). Type is Instrument Serif and Alexandria (display), Manrope and IBM Plex Sans Arabic (body), all OFL.
  - The theme switch is removed; V10 is one art-directed theme.
- **Design Studio:** now opt-in (`NEXT_PUBLIC_AM_STUDIO=1`). It still carries V9 presets.
- **Checks:** tsc, lint and build pass; vitest 15/15; prod e2e 32 passed / 2 skipped; dev e2e 10 passed / 4 skipped (Studio opt-in).
  - Reviewed on the production build at 1920, 1440 and 390 px, in Arabic and English.
  - Screenshots: `production/design/v10-review/`.
- **Round 2, after client feedback (2026-12-16):**
  - **Light mode ("daylight"):** warm bone palette with ink type; the switch is back in the header and the 3D hero follows it.
  - **Smaller type:** headings, statements and the five value cards are all smaller.
  - **Product cards:** clicking the product image opens the product card.
  - **Colour library** (`src/content/palette.ts`):
    - 120 illustrative colours in 12 families, with Arabic and English names and their on-screen codes (HEX and RGB). These are not product codes.
    - Search, copy the code, and ask about a close shade on WhatsApp.
    - The chosen colour is shared across the page (`lib/paint-store.ts`).
  - **Light wall:** a furnished living room rendered in Blender (`build_room_v10.py`) plus a wall matte.
    - The chosen colour is multiplied onto the wall only, under the room's real light.
    - A "paint the whole wall" toggle.
  - **Pour:** a live three.js pour (`components/v10/pourScene.ts`) over a Blender office backdrop (`build_office_v10.py`), using the same camera (`officeCam.json`).
    - A thin, glossy stream on a ballistic path, and a spreading pool.
    - Each new colour pours a new pool over the last one.
    - The old V7 film frames are no longer used on the homepage.
  - **Checks:** vitest 20/20; prod e2e 34 passed / 2 skipped; dev e2e 12 passed / 4 skipped. Reviewed in dark and light at 1440 and 390 px.
- **Launch blockers unchanged:** rights to the KM Paints pack artwork (now also in the 3D hero and the pour), real logo, real products, factory photos, English name, deploy approval.

---

## V9 "Midnight luxury, catalog-first" (2026-12-15, branch `redesign/homepage-v9-midnight`, local only, from V8)
**Not approved by the client.** Homepage and catalog only; no Blender, 3D or video work.
- Homepage is now: splash (2D, ≤1.4 s, once per session) → nav → compact hero (~76svh) → full catalog → company (1995) → contact & location → footer.
  The V8 story, values band and colour studio are off the homepage; their source files are kept.
- Theme: Midnight dark (default) and Platinum light, both separately art-directed in `src/styles/tokens.css` (proposed tokens, not official branding).
  The switch is in the nav, persisted in `localStorage am-theme`, and applied by an inline head script (no flash).
- Catalog: large search, desktop sidebar of categories and sizes, a mobile bottom-sheet drawer with category chips, active-filter chips, counts, empty state, Load More (12).
  Cards are lit navy stages; the overlay is redesigned. Search, filter, overlay and history logic are unchanged.
- Fonts: Cormorant Garamond + Alexandria (display), Jost + IBM Plex Sans Arabic (body), all OFL.
  Latin faces use `adjustFontFallback:false` so Arabic text gets the Arabic face.
- Design Studio (dev only) was rewritten for navy tokens per mode: 3 presets, grid density, radius, shadow and motion, JSON v2 import/export.
- Checks: tsc, lint and build pass; vitest 11/11; prod e2e 31 passed / 1 skipped; dev e2e 12 passed / 2 skipped.
  Reviewed in the browser at 1920, 1440 and 390 px in both modes.
- Launch blockers unchanged: rights to the KM Paints pack artwork, real logo, real products, English name, deploy approval.

---


Checkpoint **2026-12-15**, V8 "Luxury design first" homepage, branch `redesign/homepage-v8-luxury` (local commits only, from `redesign/homepage-v7`).
**Design not yet approved by the client.** Blender/3D/film production is paused for this phase; every Blender asset is preserved untouched.

## V8: built and verified locally
- **Identity system:** proposed (unofficial) palette, burgundy #50152A + midnight navy #101D35 + champagne gold #C8A96B + ivory #FAF7F2. Six alternate themes in `al-manar-web/src/config/themes.ts`. Type: Bodoni Moda + Noto Kufi Arabic (display), Jost + Noto Sans Arabic (body). Tokens are in `src/styles/tokens.css`.
- **Splash** (`components/Splash.tsx`): 2D gold hairline with masked type (AL MANAR INTERNATIONAL / Arabic name / EST. 1995), about 1.7 s.
  - No Skip button; it never blocks the page.
  - A 2.4 s watchdog, Escape, and a CSS failsafe all dismiss it.
  - Plays once per session; off with reduced motion or without JS.
- **Navigation:** الرئيسية / من نحن / منتجاتنا / جرّب الألوان / تواصل معنا, plus language and WhatsApp. The header follows the tone of the section under it. Phones get a full-screen menu.
- **Hero:** three directions:
  - A Royal Burgundy: niche + plinth. This is the default (`defaultHero` in themes.ts).
  - B Midnight Navy: editorial, centred.
  - C Ivory: burgundy type with a primary-colour panel.
  - All use the existing pack render (`/media/v7/pack_hero.webp`).
- **Story** (1995, one viewport) and **vision / mission / five values** (one compact dark band).
- **Colour experience** (`components/home/ColorStudio.tsx`, `RoomScene.tsx`):
  - Room: a 2D SVG architectural room. Only the wall is painted; light, texture and mouldings stay on top.
  - Scroll: a scroll-driven, reversible paint edge over about one viewport.
  - Colours: 10 curated groups (60 illustrative colours, `content/colors.ts`), a custom picker and a validated HEX field.
  - Tools: random, reset, preview-finished, before/after slider, and favourites in localStorage.
  - Labelling: the colours are marked as illustrative and not official.
- **Catalog:** logic unchanged, restyled as the showroom "مجموعة منتجاتنا". **Contact** "لنصنع النجاح معًا." **Location**: approved Google Maps link only. **Footer**: navy, with gold rule.
- **Design Studio (development/preview only):** `components/studio/`. It is enabled when `NODE_ENV !== "production"` or `NEXT_PUBLIC_AM_STUDIO=1`, and never ships in a normal production build.
  - Controls: themes, 13 colour tokens (picker + HEX), fonts, heading scale, width, spacing, radius, shadow, motion, hero A/B/C.
  - History: undo and reset.
  - Persistence: save (localStorage, applied before paint), export, and import with zod validation. URL overrides `?theme=` and `?hero=`.
- Old V7 story/film components are kept but no longer used on the homepage (`components/story/`, `components/home/StoryScroll`, `TransformWipe`).

## Verification (2026-12-15)
- `tsc`, `eslint`, `next build`: clean. Vitest: 11/11.
- Playwright against the production build: 33 passed, 1 skipped.
  - Splash ≤ 2.5 s, CSS failsafe and slow network.
  - No-JS content; anchors; AR/EN.
  - Wall scroll paint (reversible), swatches/HEX/compare/reset/favourites.
  - Contact, map and WhatsApp links; mobile overflow and menu; reduced motion; no studio in production.
- Playwright against dev: 12 passed (catalog search/filters/overlay, Design Studio themes/tokens/persistence/import/URL overrides).
- Screenshots reviewed (1440×900 and 375×812): hero A/B/C, splash, story, values, colour room (burgundy, navy, ivory, compare), catalog, overlay, contact, footer, mobile hero/menu/story/colours, English mobile.

---

## Earlier: V7 (rejected by the client for visual design; kept for reference)


## V7: done and verified locally

### Homepage (`al-manar-web/src/app/[lang]/page.tsx`): one page, anchor navigation
- **Splash** (`components/Splash.tsx`): about 2.2 s. It cannot get stuck:
  - It is controlled by an inline head script, with no React involvement.
  - A 2.6 s watchdog removes it, plus Skip and Escape.
  - A CSS animation hides it on its own even if every timer fails.
  - It never takes pointer events and never locks scrolling.
  - It plays once per session and is off under reduced motion or without JS.
- **Navigation:** wordmark, floating anchor capsule (الرئيسية / قصتنا / منتجاتنا / تواصل معنا) with the in-view section highlighted, language switch, WhatsApp. Phones get a bottom sheet.
- **Hero** (direction A of three browser explorations in `production/design/hero-explorations.html`):
  - The 3D pack stands in a forest arch.
  - Copy: "منذ 1995 / نصنع الجودة… ونمنح الأسطح حياة." (EN: "More Than Color. A Legacy of Quality.").
  - Headlines are editable in `content/company.ts`.
- **Story:** 18 scroll-driven scenes over the new 240-frame film (`content/storyboard.ts`, `components/story/`), one GSAP ScrollTrigger. Each scene has its own composition:
  - Outlined 1995 that recedes as you scroll; a counter running to 30+.
  - Forest and mineral panels that paint in.
  - Value "paint chips" that collect into a fanned deck.
  - A flowing partner line and a serif closing.
  - A chapter rail, a progress bar and a skip link.
- **About:** paragraphs, a vision card (arch) and a mission card, and the five values as paint chips.
- **Paint transformation:** raw plaster → painted wall, a scroll-driven brush-edged wipe between two renders from the same camera.
- **Catalog** (`components/catalog/HomeCatalog.tsx`, `ProductOverlay.tsx`):
  - Search in Arabic and English, normalised for alef, ta marbuta and diacritics.
  - Category and size filters, a live result count, clear-all and an empty state.
  - A grid with arch image wells.
  - A modal overlay with gallery, zoom, full screen, size choice (the size goes into the WhatsApp message) and call. It keeps a history entry (`?product=slug`), closes on Escape or Back, and returns focus to the card.
  - Production shows an honest "being prepared" state. Ten badged dev-only samples exist only in `next dev`.
- **Contact:** "لنصنع النجاح معًا." with WhatsApp (business message), call 0799920995, Facebook and Get Directions. The location card loads the Google map only on click.
- **Location:** only the client link `https://maps.app.goo.gl/W1KRC7Ve4XWTT5L48`. It resolves in Google Maps to the establishment's listing; coordinates 31.8839011, 35.9728383 and plus code VXMF+H7J come from that listing. The old Al-Rajeeb text and map search were removed.
- **Floating WhatsApp:** a small round button that hides over the hero, contact, footer and dialogs.

### Blender (`production/blender/`)
- **Pack:** the label is a faithful unwrap of the client's reference image (`scripts/make_reference_label.py`), kept unaltered at the client's request.
- **Film** (`scripts/build_v7_scene.py`, scene `AM_V7`, 240 frames):
  - Orbit, label close-up, lid lift, paint reveal and tilt.
  - **Real Mantaflow liquid pour** (resolution 128, viscous, baked with `bake_v7_fluid.py`): stream, contact, pooling and spreading.
  - Roller application on raw plaster, sunlit architectural reveal, and the pack on a plinth.
- **Rendering:** `render_v7_film.py` (keys / full / walls) renders the film headless with EEVEE at 1600×900. `tweak_v7_wall.py` applies the wall-contrast fix to the baked file without invalidating the cache.
- **Web media:** `al-manar-web/scripts/convert-film.mjs` writes the desktop (1600) and mobile (960) WebP tiers to `public/media/v7/film/`. Pack cut-outs and wall stills are in `public/media/v7/`.

### Tests
- Last run (2026-12-15, commit `53c6519`): unit 11 passed; production e2e 34 passed, 2 skipped (viewport-specific); catalog dev e2e 10 passed. Lint and `tsc` clean. Suites:
  - `npx vitest run`
  - `npx playwright test` (production build: splash failsafes, anchors, story, links, map, AR/EN, mobile, reduced motion, no-JS)
  - `npx playwright test -c playwright.dev.config.ts` (catalog interactions with dev samples)

## Not ready for public launch
| Blocker | Owner |
|---|---|
| Confirm rights to the KM Paints / Vinyl Silk pack artwork shown in the hero, film and samples | Client |
| Official logo; approval of palette, fonts, English name and headlines | Client |
| Real product data and photography | Client |
| Deploy approval and hosting | Client |
| Lighthouse/performance pass; Safari, Firefox, tablet, 4K QA | Dev |

## Known visual limitations
- Paint macro shot (frames 100–121) is soft and nearly featureless.
- No portrait film pass; phones crop the 16:9 frames.
- The pour leaves a small column of liquid when the inflow stops (around frame 200).
