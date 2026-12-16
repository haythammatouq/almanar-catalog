# Asset manifest and requirements

Classes: **authentic** (client-supplied), **reference** (approved creative reference), **generated** (generated concept or visualisation), **fixture** (development only), **third-party-unverified**.

## Manifest

| Path | Class | Source / rights | Size | Use | Published? |
|---|---|---|---|---|---|
| `Reference_Assets/Products/Hero_Product/reference_bucket_unverified.webp` | third-party-unverified | Supplied in chat 2026-12-15. It shows KM Paints "Vinyl Silk White 700, Al Manar Paint". The brand's relation to the company and the usage rights are **unconfirmed** | 1199×1312 | Geometry and lighting reference only | **No.** Kept as the original, unmodified |
| `production/blender/scenes/am_hero.blend` | generated | Built by Claude with a script | — | Editable source | No (source) |
| `production/blender/textures/label_slot_neutral.png` | generated | Script output; neutral, no marks | 2048×512 | Sleeve placeholder | Rendered into frames |
| `al-manar-web/public/media/hero/desktop/f_0001–0240.webp` | generated | Blender EEVEE render | 1600×900 | Scroll story (desktop tier) | Yes, as a visualisation |
| `al-manar-web/public/media/hero/mobile/f_0001–0240.webp` | generated | Same renders, downscaled | 960×540 | Scroll story (mobile tier) and stills fallback | Yes, as a visualisation |
| `al-manar-web/public/media/hero/hero-still-2560.webp` | generated | `render_hero_still.py`: hero camera, frame 44, EEVEE 128 samples | 2560×1440 | Hero image (LCP); mirrored by CSS for English | Yes. The alt text says it is a provisional visualisation |
| `al-manar-web/public/media/catalog/fixture-pail-1..3.webp` | fixture | Crops of frames 45, 66 and 104 | 900×900 | Development catalog fixtures | **No.** Dev only |

## Required from the client (none of these block development)

| Asset | Needed for | Status |
|---|---|---|
| Official logo (SVG plus light and dark versions) | Nav, splash, footer, favicon, OG image, pail artwork | Missing. Slot: `al-manar-web/src/config/brand.ts` → `logo` |
| Approved brand colours and fonts | Design tokens (`src/styles/tokens.css`) | Missing; the palette is provisional |
| Confirmation of the bucket image's provenance and rights | Using its geometry and branding | Missing |
| Real packaging: dimensions, artwork, sizes | The Blender `LABEL_SLOT`, the model and catalog variants | Missing |
| Product list: names, categories, sizes, descriptions | Catalog (`src/data/catalog/products.ts`) | Missing; the catalog is empty in production |
| Product photography (front, side, back, detail) | Product pages | Missing |
| TDS and SDS PDFs, certificates | Technical resources, quality | Missing |
| Factory, facility and team photography | Quality and About pages | Missing |
| Approved English legal name | Everywhere in English | The working translation is in use |
| Exact map pin, opening hours, email | Contact | Missing. The site uses a general maps search only |
| Arabic web font licence, if a commercial face is preferred | Typography | Reem Kufi and IBM Plex Sans Arabic (both OFL) are in use |
