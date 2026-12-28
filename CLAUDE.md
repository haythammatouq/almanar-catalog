# Al Manar International — permanent project instructions

**Authoritative brief:** `AL_MANAR_MASTER_SPEC_V5.md` (read it before any significant work). Checkpoints: `PROJECT_STATUS.md`, `NEXT_ACTIONS.md`. Resume from them; never redo completed, verified work.

## Layout
- `al-manar-web/` — Next.js App Router app (strict TS, Arabic default `/ar`, English `/en`).
- `production/blender/` — editable Blender sources (`scenes/`, `scripts/`, `renders/`). Scenes are built by scripts so they can be regenerated; renders are reproducible.
- `Reference_Assets/` — client-supplied originals. Never modify or publish them.
- Docs at root: spec, status, storyboard, asset manifest, etc.

## Brand rules (non-negotiable)
- Only approved name: **مؤسسة المنار الدولية لصناعة الدهانات والمعاجين**. Working English: *Al Manar International Paints & Putties Establishment* / **AL MANAR INTERNATIONAL** (pending approval). EST. 1990.
- No invented logo, symbol, slogan claims, products, specs, certifications, customers, numbers, email, hours or map coordinates. Unknown fields stay hidden.
- The bucket image in `Reference_Assets/Products/Hero_Product/` shows KM Paints / Vinyl Silk / "Al Manar Paint" branding whose relation to the company is **unconfirmed**. V7 (2026-12-15): the client asked to keep the original pack design, so the 3D pack carries a faithful unwrap of that artwork (`production/blender/scripts/make_reference_label.py`). Never redesign or alter it. This is approved for internal preview only: confirm ownership/rights before any public use or deploy. 2026-12-17: the client added **KM** as a catalog brand (Vinyl Matt and Vinyl Silk, `src/data/collection/additions-2026-12-17-km.json`; sizes not given yet; three more KM products came with `additions-2026-12-29.json`). The hero is now five banners after the owner's example (2026-12-19, `src/components/hero/`, `src/content/hero.ts`, `build_banners.py`).
- Location: only the client's Google Maps link `https://maps.app.goo.gl/W1KRC7Ve4XWTT5L48` and the coordinates resolved from it (in `brand.ts`). The old Al-Rajeeb address and map search were rejected.
- Logo, colours and fonts are centralised in `al-manar-web/src/config/brand.ts` and `src/styles/tokens.css`; the real logo must drop in there without redesign.
- The Arabic spelling of Luxses is **لوكسيز** (client, 2026-12-29), never لوكسيس.
- Product fixtures are dev-only (`status: "fixture"`), never rendered in production builds or sitemaps.

## Engineering rules
- Content lives in `src/content/` and `src/data/`, never hard-coded in components. All essential text is semantic HTML (never baked into renders).
- One scroll controller (GSAP ScrollTrigger). No second smooth-scroll engine.
- Every animation has a reduced-motion path; core content works without WebGL/JS media.
- WhatsApp: build links with `encodeURIComponent`; opening WhatsApp is not "sent".
- Contact facts: tel `+962799920995`, WhatsApp `https://wa.me/962799920995`, Facebook `https://www.facebook.com/profile.php?id=100075695811818`.
- Blender: GTX 1650 Ti 4 GB. Prefer EEVEE for sequences, Cycles only for hero stills. Keep telemetry and cloud/generation services off; no paid services, no public deploys, no pushes without approval.
- Commit locally at milestones. Update `PROJECT_STATUS.md` / `NEXT_ACTIONS.md` after each milestone.

## Commands (in `al-manar-web`)
- `npm run dev` · `npm run build` · `npm run lint` · `npx tsc --noEmit` · `npx playwright test`
- Blender headless: `"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P production/blender/scripts/<script>.py`
