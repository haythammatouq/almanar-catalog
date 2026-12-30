# Next actions

In priority order. Read `CLAUDE.md` and `PROJECT_STATUS.md` first. Current work: V10 on branch `redesign/homepage-v10` (local only). V9 is backed up as tag `backup/v9-midnight` and its branch; V8 is on `redesign/homepage-v8-luxury`.

## KM 5 kg packs of 2026-12-30
- Publish once the client agrees.
- Replace the three composed pictures with photos of the real 5 kg pails when they are available.
- "بلاستيكي / Plastic Pail" is still part of some product names (KM Vinyl Silk, Luxses and RT Eggshell) whose large pack is now called a drum: ask whether to drop it.

## Light site and catalog of 2026-12-29
- Print a few pages and scan a QR code with a real phone.
- The same one-brand catalog can be made for any other brand (`--brand=luxses`, `rt`, ...).

## Phone layout of 2026-12-29
- Publish it once the client agrees (command under "Public preview on GitHub Pages"), then have it tried on a real iPhone and Android phone.

## New products of 2026-12-29: ask the client
- The larger Luxses Polo + Tshento pail: the client confirmed 5 kg (2026-12-29), but the label in the picture prints 4 Kg. Ask for a photo of a 5 kg pail.
- Confirm that the three flake tubs are Antika and the bronze tub is Polo + Tshento, and get the full colour lists.
- Confirm the new category "الغراء واللواصق / Glues & Adhesives", and the general usage steps (or send the TDS).
- KM artwork: the same rights confirmation as before is needed before publishing.

## First page (published 2026-12-19)
- Show the owner the banners. Confirm the strip wording from their example ("جودة موثوقة", "حلول متكاملة", "دعم فني") and the category names.
- The banner colours are illustrative; use the official range when it is supplied.
- Try the new page on real phones. `public/media/v10/lux-pyramid.webp` is no longer used and can be deleted.

## Catalog experience follow-ups
- Show the client the walk-in house (room guide, "Enter the house") and try it on real phones (iPhone and a mid-range Android): speed, memory and touch painting.
- Show the client the full light room. The lab's colours are site swatches, not an official range; when the client supplies one, the lab uses it through `palette.ts`.
- The lab maps each part to one category (roof → waterproofing, door → gloss paints and linseed oils, and so on, in `house/lab.ts`). Confirm with the client that these pairings and the step-by-step stages read right.
- The room's Luxses stand and the agent card's flags are new (2026-12-17): show them to the client. The stand uses the Luxses wordmark from the pack photo, the same rights caveat as the pack artwork.
- Rebuild the PDFs whenever the catalog data changes: `npm run build && npx next start -p 3100`, then `node scripts/build-catalog-pdf.mjs`. The script stops if any text runs off a page.
- The PDF and the warehouse show the pack artwork, including the KM Paints / "Al Manar Paint" pail: internal preview only until the rights are confirmed.
- Optional: real 3D models (or photos from several angles) of the drum, pail and small tin would let the warehouse show true 3D packs instead of the flat artwork.
- Optional: the client's best sellers, if they want a "most requested" mark.

## Product collection follow-ups (Catalog 34 V2)
- Every pack has a size. Any later change goes in a `src/data/collection/size-updates-*.json` file; a size printed on the pack always wins.
- Ask for the TDS/SDS of every product. The four bitumen products and the kerb emulsion show no usage steps until then.
- Confirm with the company: Super Bond 2000 under Decorative Materials, STEEL Matt Emulsion and Luxses Vinyl Eggshell listed as interior only, linseed oil under surface preparation.
- Review the catalog with the client (`/ar/products`, `/en/products`). Publishing to GitHub Pages needs the client's go-ahead.
- Optional cleanup: remove the unused `components/catalog/*` and the fixture repository once the client approves.

## V10 follow-ups
- Client review of V10 (`npm run build && npx next start`, then open /ar and /en). Compare with V9 by checking out the tag `backup/v9-midnight`.
- Assets that would lift V10 the most:
  - the official logo (SVG)
  - real factory and production photos or video, which would replace the 3D film excerpt in chapter 02
  - real product photos and data
  - written confirmation of rights to the KM Paints pack
- QA not yet covered: Safari, Firefox, real phones, low-end GPUs; Lighthouse on the production build. Consider Draco or meshopt compression for `pack.glb` (2.1 MB).
- Inner pages still use older layouts; restyle them in the V10 language once V10 is approved.
- When the client supplies an official colour range (names and product codes), replace `src/content/palette.ts`. The page layout already handles any number of families and colours.
- Optional realism upgrades for the room and office renders: free CC0 furniture and plants from Poly Haven (needs approval to download), then re-render with the same scripts.

## V9 follow-ups (superseded by V10 unless the client prefers V9)
- Client review of V9 in both modes; then pick a token preset in the Design Studio and freeze it into `tokens.css`.
- Replace the 10 dev samples with real products (names, categories, sizes, photos) supplied by the client.

## Client inputs (these block public launch)
1. **Review V8 in the browser and pick a hero direction and palette.** Use the dev server; Design Studio is bottom-left; or `?hero=a|b|c` and `?theme=<id>`. Nothing is approved yet.
2. **Confirm ownership of the KM Paints / Vinyl Silk / "Al Manar Paint" pack artwork.** It is shown faithfully at the client's request and must not go public until confirmed.
3. Official logo (SVG) → `al-manar-web/src/config/brand.ts`.
4. Real products (names, categories, sizes, photos; see `PRODUCT_SCHEMA.md`).
5. Approve headlines, the English legal name and the palette. The palette is proposed only.
6. Hosting/domain and approval to deploy. Nothing is deployed or pushed.

## Development (V8)
1. Apply the client's chosen theme as the default in `config/themes.ts` (`themes[0]` "signature") and `src/styles/tokens.css`.
2. QA not yet covered: Safari, Firefox, tablets, 2560 px/4K, real phones; Lighthouse pass on the production build.
3. Inner pages (`/about`, `/products`, …) still use the V5 layout with aliased tokens; restyle them in the V8 language or remove them once the client decides.
4. Future cinematics (paused): Blender scenes and the V7 film frames are preserved. They can return as an optional hero media layer later; not now.

---

## Earlier (V7) list, kept for reference

## Client inputs (these block public launch)

1. **Confirm ownership of the KM Paints / Vinyl Silk / "Al Manar Paint" pack artwork** and its relation to the establishment. The V7 hero, film and dev samples show it faithfully at the client's request; it must not go public until confirmed.
2. Official logo (SVG). Set it in `al-manar-web/src/config/brand.ts` → `logo`.
3. Real products: names, categories, sizes, photography (`PRODUCT_SCHEMA.md`). Publishing the first one replaces the catalog's "being prepared" state automatically.
4. Approve the V7 headlines, the English legal name and the provisional palette (`src/styles/tokens.css`).
5. Hosting/domain and approval to deploy. Nothing is deployed or pushed.

## Development

1. **Paint macro shot (film frames 100–121):** still a soft, nearly featureless white surface. Try a grazing key light and stronger silk ripples, then re-render only that range (`render_v7_film.py -- full` skips existing frames; delete 100–121 first), then `node scripts/convert-film.mjs`.
2. **Portrait film pass for phones:** mobile currently crops the 16:9 frames with a per-scene `focus`.
3. **Performance pass:** Lighthouse and a DevTools trace on the production build, desktop and mobile emulation.
4. **QA not yet covered:** Safari, Firefox, tablets, 2560 px and 4K screens, real phones.
5. **Inner pages (`/about`, `/products`, …)** still use the V5 layout with aliased tokens. They are no longer linked from the V7 navigation; restyle or remove them once the client decides.

## Public preview on GitHub Pages (2026-12-16)
- Live: https://haythammatouq.github.io/almanar-catalog/ — repo `haythammatouq/almanar-catalog` (public), remote `github`.
- The client confirmed the KM Paints / Vinyl Silk pack design is theirs and approved public use (2026-12-16).
- GitHub `main` is a clean snapshot without `Reference_Assets/` (never published). `.github/workflows/pages.yml` rebuilds and deploys on each push (`al-manar-web/scripts/build-pages.mjs`: static export under `/almanar-catalog`).
- To publish an update, commit locally, then run from the repo root (Git Bash):
  `export GIT_INDEX_FILE=.git/publish-index; git read-tree HEAD; git rm -r -q --cached Reference_Assets production/client-uploads/2026-12-29; T=$(git write-tree); unset GIT_INDEX_FILE; rm .git/publish-index; git fetch github; C=$(git commit-tree $T -p github/main -m "Update site"); git push github $C:refs/heads/main`
- The preview is `noindex`. Products: production shows no products until real ones are added (fixtures are dev-only).

## From 2026-12-17
- Rich short and full descriptions for every product (in progress).
