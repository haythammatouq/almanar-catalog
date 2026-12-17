# Next actions

In priority order. Read `CLAUDE.md` and `PROJECT_STATUS.md` first. Current work: V10 on branch `redesign/homepage-v10` (local only). V9 is backed up as tag `backup/v9-midnight` and its branch; V8 is on `redesign/homepage-v8-luxury`.

## Product collection follow-ups (Catalog 34 V2)
- 6 packs still have no confirmed size: am-12 (wall putty, medium), am-13 (Luxses vinyl eggshell gallon), am-14 (gloss, small), am-15 and am-19 (Polycoat small and large-wide, type also unknown), am-22 (Luxses vinyl matt drum). Add them as a new patch file beside `whatsapp-updates-2026-12-17.json` (same format) and extend `applyPatch` in `scripts/import-catalog.mjs`; never edit the bundle's `catalog.json`.
- Super Bond 2000 (am-09): the supplier confirmed 3.6 L but the pack image reads 4.5 L. The image was not changed; get a corrected label from a trusted original before any final publication.
- Ask for the TDS/SDS of every product. The four bitumen products and the kerb emulsion show no usage steps until then.
- Confirm with the company: the interior/exterior listing of three products and Super Bond 2000 under Decorative Materials.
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
  `export GIT_INDEX_FILE=.git/publish-index; git read-tree HEAD; git rm -r -q --cached Reference_Assets; T=$(git write-tree); unset GIT_INDEX_FILE; rm .git/publish-index; git fetch github; C=$(git commit-tree $T -p github/main -m "Update site"); git push github $C:refs/heads/main`
- The preview is `noindex`. Products: production shows no products until real ones are added (fixtures are dev-only).
