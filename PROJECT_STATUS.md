# Project Status: Al Manar International

## KM in 5 kg, real pack sizes in the catalog, drum and plastic pack (2026-12-30)
- KM Vinyl Matt, Vinyl Silk and Eggshell also come in 5 kg (client): am-51 to am-53, on the site and in all catalogs (35 products, 53 packs). There is no photo, so the client asked for the same wrap on a small pail: the pictures are composed renders of a generic white pail (`prep_km_5kg_labels.mjs`, `render_pack_shots.py`), not photographs. Data: `additions-2026-12-30.json`; the import can now add a pack to an existing product (`variants`).
- PDF catalogs draw packs at their real sizes beside each other (`realScale`: a 5 kg pail is about 0.6 of a 25 kg drum's height, estimated from the weight, not measured); alone on a page or on the busiest shelf the difference is softened. The site uses a gentler version (`packScale`).
- Names (client): large packs are "درم / Drum" (14 kg and up), small ones "عبوة بلاستيكية / Plastic pail"; metal tins keep "تنكة معدنية". In `content/packaging.ts`.
- Checks: type check, lint, 20 unit and 106 browser tests pass (16 skipped); Arabic and KM pages all viewed, English in part; QR codes decode by software.
- Not published yet.

## Site opens light; daylight PDF catalog; KM catalog (2026-12-29)
- The site opens in light mode for everyone (client request), whatever the device prefers; the header switch still turns it dark and is remembered. The splash follows.
- PDF catalog redesigned all in light: four sunlit plaster sets rendered in Blender (`build_catalog_sets.py`, then `scripts/build-catalog-sets.mjs`), each wall painted in the colour of the pack standing in it (`scripts/build-catalog-tints.mjs`, `print-tints.json`). 50 A4 landscape pages per language. The document is `components/collection/print/Catalog.tsx`; styles in `fx/mag.css`.
- One brand's own catalog: `/[lang]/products/print/<brand>` (not indexed, not linked). KM in Arabic is `production/catalogs/al-manar-km-catalog-ar.pdf`, 14 pages with a comparison table and its decorative finishes. Build: `node scripts/build-catalog-pdf.mjs --brand=km --lang=ar --out=../production/catalogs`.
- Checks: 20 unit and 106 browser tests pass (16 skipped); every page viewed; all QR codes decode by software. Not printed on paper, codes not scanned with a phone.
- Published to GitHub Pages at the client's request (snapshot `b2b5ead`, 2026-12-29). The KM PDF was sent to the client and left out of the public repository.

## PDF catalog redesigned, last sizes, larger KM decorative tubs (2026-12-29)
- Client sizes: KM Vinyl Matt (blue) 25 kg, KM Vinyl Silk (orange) 18 kg, SISAR Decorative, SISAR Fabiano and Luxses Fabiano 1 kg (`size-updates-2026-12-29-chat.json`). Every pack now has a size.
- KM Antika and KM Polo + Tshento are drawn about a quarter larger everywhere (`packScale`, plastic_tub 0.58). The add button no longer covers a size chip on desktop.
- PDF catalog: A4 landscape, 50 pages per language, after ideas (not art or text) in a catalog the client sent. A full page per product with features, uses, steps, tip, pack table and a WhatsApp QR; a dark opener per brand; index by job; sheen guide; order list. Copy in `content/catalogPrint.ts`, parts in `components/collection/print/`, styles in `fx/mag.css`. New dependency: `uqr` (QR codes).
- Checks: 20 unit and 104 browser tests pass (16 skipped); every page viewed in both languages; all 74 QR codes decode by software. Not printed on paper, codes not scanned with a phone.
- Published to GitHub Pages at the client's request (snapshot `a8e66bd`, 2026-12-29).

## Phone layout: words clear of shapes and motion (2026-12-29)
- From the client: on phones the words ran into the animations and drawings. Causes and fixes: tool drawings lay on their titles (now above them); the outlined English word crossed the value titles (hidden on phones); the pouring scene was pinned and text passed under it (scrolls with the page now); the floating WhatsApp and the see-through empty pail covered text (phones use WhatsApp in the header, and the pail appears solid once it holds a pack); the add button lay on the size chips (own row); see-through header (solid); popup close button on the title (own bar); 3D shelf signs slid behind the name (off on phones); 1990 behind the About text; warehouse controls ran off the screen on a phone held sideways.
- Guard: `tests/e2e/phone-overlap.spec.ts` checks for overlaps at 320, 360, 390 and 430 px in both languages, plus sideways. Only emulated phones in Chrome so far, not real phones or Safari.

## Ten new products, 14 packs (2026-12-29)
- Added from the client's phone photos and the supplier's captions: KM Eggshell 20 kg, KM Italian Antika 1 kg (green, red, blue), KM Polo + Tshento 1 kg, Luxses Wood Glue 1 and 4 kg, SISAR Wall Putty 20 kg, Lakers Wall Putty 25 kg, Luxses Polo + Tshento 1 and 5 kg (client; the label prints 4 Kg), SISAR Decorative, SISAR Fabiano, Luxses Fabiano (last three: no size yet). The catalog is now 35 products, 50 packs, 7 brands, 8 categories (new: Glues & Adhesives). Data: `additions-2026-12-29.json`, `profiles-2026-12-29.json`.
- Pictures: the labels were unrolled from the photos with a fitted camera, cleaned, and put on Blender models of the same packs, so they match the older studio pictures; the clear KM tubs are the photos themselves, cut out and squared. Steps in `production/blender/scripts/prep_pack_photos.mjs`. Completed rather than photographed: the right end of the Lakers label (from the company's older Lakers shot), the KM oval on the tubs (from the KM Vinyl Silk shot), the small print of the 1 kg glue (from the 4 kg label), the lids, and the far label edges.
- Packs that differ by colour are named by size and colour ("1 kg · Green"). The first page's category row has eight tiles. In the walk-in house the decorative paints go on the walls; the stone wall keeps the stone material.
- Checks: type check, build, 20 unit and 92 browser tests pass (4 skipped); pages viewed in Arabic and English, desktop and phone size. Lint reports 9 errors, all in the vendored Draco decoder (`public/media/draco`), none in our code. PDFs rebuilt (22 pages). Not tried on a real phone.
- The Arabic spelling of Luxses is now لوكسيز everywhere (client request); search still accepts the older spellings.
- Published to GitHub Pages at the client's request (2026-12-29). The raw phone photos are left out of the public repository.

## Banner first page, white lid, catalog after the aisle, faster page (2026-12-19)
- The 3D pail hero is replaced, after the company owner's example, by five independent banners (`components/hero/`, text in `content/hero.ts`): interiors (six dots repaint the room), exteriors (day/night), putties (drag before/after), waterproofing, and Luxses (each pail opens its product). A paint-roller sweep changes the picture. Below: a real pack for each of the seven categories, three spaces, and the owner's four promises. Light paper in both themes; no WebGL.
- Pictures are our own renders: `production/blender/scripts/build_banners.py` (`-- bedroom` for the decorative card), then `node scripts/build-banners.mjs`. The full-size PNGs are not in git.
- Pack 22 (Luxses Vinyl Matt 700): the beige lid in the photo is now pure white; the label is untouched (`scripts/whiten-pack.mjs`, run it again after a re-import). The earlier photo is in git history. PDFs rebuilt.
- Homepage order: 3D aisle, classic catalog, 3D house.
- Speed: the stalls came from restyling the whole page on every frame (scroll progress and pointer variables on `<html>`, the brand tint fading on the whole catalog). Those now touch one element each. The 3D scenes start later and in steps, and endless animations rest off screen. Same test, processor slowed 4x on desktop: catalog section blocked 13.3 s -> 0.7 s, warehouse 9.6 s -> 0, scrolling 6-17 fps -> 25-59 fps. Phone size, 6x: about 6 fps -> 15-55 fps; weakest is the 3D house while it is being built.
- Tests: full run 82 passed, 4 skipped, 8 failed; all 8 were test code (old hero text, loose selectors). After fixing the tests, both affected files pass (53 passed, 3 skipped). Not tried on a real phone, Safari or Firefox.
- Published to GitHub Pages at the client's request (snapshot `c461cfa`, 2026-12-19).

## House: arrows on the product row, optional smart painting (2026-12-18)
- The product and colour-family rows have an arrow at each end whenever they hold more than they show (`Strip` in `walk/WalkIn.tsx`).
- "الدهان الذكي / Smart painting" is a toggle in the tools, off by default. When on, a stroke stays on the surface it began on and runs along its edges; when off, painting is free as before (client request).
- Tests: 80 passed, 3 skipped, 1 failed in the full run. The failure was the homepage product popup test (not touched by this work); it then passed 12 of 12 repeats. The page moved during the click; worth a look if it comes back.
- Published to GitHub Pages at the client's request, together with the walk-in house.

## Walk-in house: paint real rooms by hand (2026-12-18)
- The room guide's villa is rebuilt in Blender with relief stone, shutters, pergola, garden, roof tanks and lit windows, with light baked in Cycles (`build_house_exterior.py`). It has a time slider (morning to night) and an "Enter the house" button: the front door opens and the visitor goes in.
- Inside is a full-screen walk through a furnished hall, living room and bedroom (`components/collection/house/walk/`, `build_house_interior.py`). Sky, sun and lamp light are baked separately and mixed live, so a colour can be seen at any hour.
- Painting: drag the roller, brush or putty knife on any wall, ceiling, door or the stone wall, or fill the whole surface. Paint shines while wet, then dries to the product's sheen. "Watch the steps" plays the product's own how-to text. Undo, before/after split, a list of what was painted with a WhatsApp link, and a photo export.
- Colour: `house/tone.ts` replaces three's neutral tone map, which darkened deep colours. Sampled walls are close to their swatches but not identical, because the room's light still shades them.
- Rebuild the light: run both Blender scripts (`-- --samples 192` and `256`), then `node production/blender/scripts/pack_house_light.mjs`. The raw `.npy` bakes are not in git.
- Tests: 81 passed, 3 skipped (new: the walk-in house). Viewed in desktop Chrome at phone, tablet, landscape and desktop sizes; 60 fps on the development PC. Not tried on a real phone, Safari or Firefox.

## Sharp hero pails; paint lab above the catalog (2026-12-18)
- Hero: the five Luxses pails are much sharper. The labels were rebuilt at 4096×1024 from the same pack photos (artwork unchanged, `make_luxses_labels.py`) and saved at webp q92. The scene renders at 1.5× the screen's pixels (2× on dense screens) and drops down by itself if a device can't hold 30 fps. The label is read from a sharper mip level with full anisotropy. Neutral tone mapping keeps the printed colours and contrast (ACES flattened them). Small print such as "Applied Bitumen Emulsion" and the Arabic lines is now readable at 1920×1080. 61 fps on the GTX 1650 Ti.
- Homepage: the room guide (3D house) now sits between the warehouse and the search-and-filter catalog.
- The warehouse's space is in the HTML from the start, so nothing jumps when it appears. The hero's pin spacer is also in the markup (`[data-hero-pin]`, GSAP `pinSpacer`), so a click made while pins are created is no longer lost. In-page jumps (the menu, the hero buttons, links straight to a section) are carried by the page and continue until they reach the section.
- Tests: 79 passed, 3 skipped, three full runs in a row.

## 3D paint lab house, whole light room, brush gone, no load freeze (2026-12-18)
- Room guide ("شو بدك تدهن؟"): the drawn 2D house is replaced by a 3D villa on a turntable (`components/collection/house/`). It spins slowly and turns by drag. Tap a part on the model, or pick it from the list, and the camera flies there: the living room inside, the facade, the roof, a cracked wall, the stone feature wall, the front door and window, and the iron gate and railing. Each part offers the products of its category with their pack images. The colour swatches (15 from the site palette) recolour inside walls, facade, gloss paint and metal at once. The product's own usage steps (ar/en, from the data) play on the surface one by one, with a caption: the cracks are filled with a knife, primer goes on with a brush, then paint with a roller, the roof turns to a dark waterproof coat, rust gives way to primer and then paint, the wood darkens with oil, and so on. There is a skip button and "watch it step by step" to replay. The lab says it is illustrative and the colours are not an official range. Without WebGL the 2D house stays. With reduced motion there is no spin or flight, and each stage appears at once. The scene is built only when the visitor comes near.
- Light room: always the whole 16:9 room on every screen and orientation (narrower on short landscape screens, never cropped). The images were renamed (`room-stand*.webp`) so no browser keeps the old mask that painted over the Luxses stand. Checked on 9 viewports.
- The optional brush cursor, its header button, colours and images are removed (client request).
- Load: the page no longer freezes for 1–1.5 s while it starts. The hero and pour 3D start after the splash, in an idle moment. The warehouse and the house are built only when the visitor comes near them. No component creates a throwaway WebGL context to test support any more. The splash ends on time (about 1.9 s).
- Menu links: if the page is still starting up, the jump to a section can be dropped or undone by a ScrollTrigger refresh. The page now completes the jump itself, until the visitor scrolls on their own.
- Tests: 79 passed, 3 skipped (new: the paint lab, and the room guide without WebGL). The suite runs in 2.3 min instead of 4.5.

## Hero depth pyramid, Luxses stand, flags, PDF fit, phone pass (2026-12-17)
- Hero: the five Luxses pails are bigger and closer, in a depth pyramid (Vinyl Matt front and centre on a round dais, two behind at about two-thirds, two more behind those on higher risers). The fallback image `lux-pyramid.webp` was redrawn in the same formation. The flicker is fixed: an inline head script (`hero3d-script.ts`) marks pages that will run the 3D, so the still image never shows and then fades.
- Warehouse title "امشِ بين الرفوف": the two dashed strokes are replaced by one tapered gold brush swash ending in a gold diamond, drawn in on reveal (`BrushTitle`).
- Light & colour room: a royal-blue and brass Luxses display stand in the empty right corner (`build_room_v10.py`): a lit sign with the real Luxses wordmark cut from the pack photo, glass shelves with warm light strips, and six pails wearing their own labels. The stand keeps its own light while the room is dark. On phones the frame moves right so the sofa, the art and the stand are all in view.
- Agent card: the button reads "استفسر عن شراكتنا عبر واتساب" / "Ask about partnering with us on WhatsApp". The country letters are replaced by the country's flag waving on a gold mast (SVG flags from flag-icons, MIT, served from `public/media/flags` via `scripts/copy-flags.mjs`), plus a round flag chip by the country name. Works on Windows, which draws no emoji flags.
- Products: the homepage showed the brands twice (the brand row at the top and the plates above the catalog). The plates are gone from the homepage. The products page still has them.
- PDF: the brand opener pages (Luxses, RT) ran their pack row past both page edges. The row is now sized to fit the page. Both PDFs rebuilt; a check finds nothing outside any page.
- Phone (412 px): no page scrolls sideways; long pack names in the size scale and on the shelves wrap instead of being cut.

## Founding year is 1990 (2026-12-17)
- The client set the founding year to 1990. `brand.established` and every text, doc and label now say 1990 (EST. 1990, منذ 1990). PDFs rebuilt.

## The catalog lives in the homepage (2026-12-17)
- Chapter 07 is now the whole catalog (`HomeCatalog`), in this order: "we carry 6 brands" (the count comes from the data, so a 7th brand shows by itself), the front row (the 25 kg pail of each brand, same size), the catalog tools, the 3D warehouse inline, the search-and-filter catalog, the room guide. Only the PDF download leaves the page.
- Products open in a popup on the same page (`ProductModal`, ?p=slug&v=pack, shareable; Esc, close, backdrop and Back close it). The flying pack now stays above the popup and hands over only once the popup has settled and its image is decoded (no blank stage, no second load). The product, brand and warehouse pages remain for direct links and the sitemap.
- 3D warehouse (`warehouseScene.ts`): the aisle walk is back (bays on alternating sides, each with as many shelves as its packs need, signs turning to face you, true pack colours). Over the 3D: a brand filter and the size scale; choosing a brand and/or a size puts one shelf with just those packs straight in front of you ("the whole aisle" returns to the walk). The separate size-scale section was folded into this. The brand bar on top always shows where you are.
- Brush cursor: optional (off by default) from the header's brush button, which also picks the colour (6 swatches or any colour); smaller, follows the pointer with no lag, short stroke. Brush render from Blender (`production/blender/scripts/make_cursor_brush.py`).
- 3D packs are the original artwork on cards that each turn to face the visitor (in the aisle, the brand shelf and the size scale), so every pack is seen front-on, whole and sharp; soft alpha edges, contact shadow. (A cylinder version was tried and rejected by the client.) Aisle shelves are turned ~20° towards the visitor, the walk starts further back and the gaze settles on the bay in front. The stage (filter/size scale) uses the 1200 px artwork, so it is sharp.
- Brands: the front row and the brand plates both show each brand's largest pack (`brandHero`, the 25 kg pail) at one size; clicking either opens the brand popup (?b=brand) with all its products; a product opens over it and Back returns to the brand.
- Tests: 74 passed, 4 skipped (new: 3D filter, optional brush, popup, brand popup).

## No size-source wording on the site (2026-12-17)
- Client: where a size came from ("confirmed by the company" / "printed on the pack") is internal. Removed from product cards, product pages, the size scale note and the lineup note, and from three descriptions (linseed oil, RT eggshell, Super Bond). The source stays only in the data (`quantityStatus`). PDFs rebuilt; Playwright 67 passed / 3 skipped.

## Every pack has a size (2026-12-17)
- Last sizes from the client: Luxses Vinyl Matt 700 drum (am-22) 25 kg, Luxses wall putty medium (am-12) 5 kg; the Luxses gloss tins are 0.5 L (small, am-14, corrected from 1 L), 1 L (medium, am-11) and 3.6 L (large, am-10). All 34 packs now have a size.

## The pack's label wins; Polycoat in three sizes (2026-12-17)
- Client rule: whatever is printed on the pack has priority over any message. So Super Bond 2000 (am-09) is 4.5 L (label), not the 3.6 L of the WhatsApp message; Luxses Vinyl Matt 700 is interior and exterior (both labels say so).
- Polycoat is one product in 7, 10 and 25 kg (am-15, am-18, am-19), named "زفتة لوكسيس بوليكوت – مستحلب بيتوميني بارد"; the separate "cold petroleum" product is gone (patch `moveVariants`). 23 products, 34 packs; only am-12 and am-22 have no size.
- Exception at the client's request: the Luxses Bond bucket (am-06) carried a meaningless "100 LITRE"; the website copy `public/media/products/06-Luxses-Bond.png` now reads "1 KG" as the supplier said. The original in Reference_Assets is untouched.
- PDFs rebuilt; Playwright 67 passed / 3 skipped, vitest 20/20.

## Sizes from the client's chat, one name per product (2026-12-17)
- The client gave three more sizes with photos of the packs: Luxses Vinyl Eggshell 700 (am-13) 5 kg, the small Luxses gloss tin (am-14) 1 L, the smallest Luxses Polycoat (am-15) 7 kg. Stored in `src/data/collection/size-updates-2026-12-17-chat.json`; 31 of 34 packs now have a size.
- Every size of a product now carries the same name (the importer's `unifyNames`; a product with two different pack names stops the import). Arabic spelling follows the supplier and labels: لوكسيس, فاينل, إكشل.
- Luxses Vinyl Matt 700 is now "لوكسيس إملشن فاينل مطفي 700" on both sizes and listed under interior paints only, because the supplier confirmed interior for the 5 kg pack and asked not to extend it to the drum unasked.
- PDFs rebuilt; tests: vitest 20/20, Playwright collection 19 passed.

## Catalog experience: motion, 3D and tools (2026-12-17)
All under `src/components/collection/fx/`, `warehouse/` and the products layout; every effect has a reduced-motion path and the content works without it.
- **Paint intro**: an amber paint curtain opens /products once per session. **Brush titles**: headings are written by a brush (`BrushTitle`). **Cursor brush**: on fine pointers the cursor is a brush that leaves a short paint trail over links.
- **Pack flight**: a pack image flies from its card to the product page. **Tin lid**: a metal lid drops, twists and lifts between categories. **Drip**: cards that leave a filter melt and drip; arriving cards fill with paint. **Search spotlight**: typing lights the matches and fogs the rest; the results follow after 650 ms, Enter or blur.
- **Brand tint**: the page glow takes the colour of the brand on screen (colours measured from the pack images by the import script).
- **Inquiry pail** (سطل): a fixed pail fills as packs are added from cards or product pages; quantities, clear, and one WhatsApp message listing name, brand, size, count and pack ref (localStorage only).
- **Brand walls** `/[lang]/products/brands/[brand]`: brush-written name in the brand colour, a draggable shelf of every pack by size, the brand's products. In the sitemap.
- **Size scale** (#scale): a slider over every confirmed size (kg and L listed side by side, never converted); the packs of that size drop and bounce by weight class.
- **Warehouse** `/[lang]/products/warehouse`: a Three.js aisle, one lit bay per brand in its colour, every pack on a shelf at its relative size; the scroll walks it (one ScrollTrigger), hover shows a card, click opens the pack. Lazy-loaded; with reduced motion or no WebGL only the HTML shelf list shows.
- **Room guide** (#guide): a cutaway house; each part maps to one existing category (navigation only, no usage claims) and can filter the catalog.
- **Magazine PDF**: `/[lang]/products/print` (A4, noindex, 18 pages) and `public/catalog/al-manar-catalog-{ar,en}.pdf` (~10 MB each), rebuilt with `node scripts/build-catalog-pdf.mjs [server]`. Linked from the tools strip on /products.
- The proxy now answers unknown product and brand paths with a real 404 on the first visit too.
- Checks: tsc, lint, build, vitest 20/20, Playwright 65 passed / 3 skipped (new `tests/e2e/catalog-fx.spec.ts`), no sideways overflow at 375 px.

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
- **Homepage order:** splash (light beam, ≤1.6 s) → hero → 01 origin (1990) → 02 craft (film excerpt) → 03 vision/mission → 04 five values → 05 light wall → 06 partners → 07 catalog → 08 contact → footer.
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
- Homepage is now: splash (2D, ≤1.4 s, once per session) → nav → compact hero (~76svh) → full catalog → company (1990) → contact & location → footer.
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
- **Splash** (`components/Splash.tsx`): 2D gold hairline with masked type (AL MANAR INTERNATIONAL / Arabic name / EST. 1990), about 1.7 s.
  - No Skip button; it never blocks the page.
  - A 2.4 s watchdog, Escape, and a CSS failsafe all dismiss it.
  - Plays once per session; off with reduced motion or without JS.
- **Navigation:** الرئيسية / من نحن / منتجاتنا / جرّب الألوان / تواصل معنا, plus language and WhatsApp. The header follows the tone of the section under it. Phones get a full-screen menu.
- **Hero:** three directions:
  - A Royal Burgundy: niche + plinth. This is the default (`defaultHero` in themes.ts).
  - B Midnight Navy: editorial, centred.
  - C Ivory: burgundy type with a primary-colour panel.
  - All use the existing pack render (`/media/v7/pack_hero.webp`).
- **Story** (1990, one viewport) and **vision / mission / five values** (one compact dark band).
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
  - Copy: "منذ 1990 / نصنع الجودة… ونمنح الأسطح حياة." (EN: "More Than Color. A Legacy of Quality.").
  - Headlines are editable in `content/company.ts`.
- **Story:** 18 scroll-driven scenes over the new 240-frame film (`content/storyboard.ts`, `components/story/`), one GSAP ScrollTrigger. Each scene has its own composition:
  - Outlined 1990 that recedes as you scroll; a counter running to 30+.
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

## 2026-12-17 — KM brand, Luxses pyramid hero
- KM added from the client's WhatsApp: KM Vinyl Matt (am-35) and KM Vinyl Silk (am-36), merged by `import-catalog.mjs` from `src/data/collection/additions-*.json`. 7 brands, 25 products, 36 packs. KM sizes not given yet (shown as "كبير / درم").
- Front row and brand plates take one column per brand (`--n`).
- Hero: five Luxses pails (Wall Putty, Eggshell, Vinyl Matt on top, Vinyl Silk, Polycoat) on a stepped plinth in 3D. Lids open from the top step down on scroll; labels are wrapped from the original photos by `production/blender/scripts/make_luxses_labels.py`. Reduced-motion and no-WebGL fallback: `media/v10/lux-pyramid.webp`.
- PDFs rebuilt; site and collection tests pass.
- Every product now has a short description (cards and lede), a full story, key features, where to use it, fuller how-to steps and an expert tip: `src/data/collection/profiles-2026-12-17.json`, merged by the importer. Facts come from each label; general behaviour of each product type from published guidance. No figures the label doesn't print.
- "Become our agent in <country>": `AgentInvite.tsx`. The country is guessed on the device (time zone, then language region; `src/lib/visitor-country.ts`), with no permission prompt and no network. Shown once, after 9 s, quiet for 7 days after dismissal, hidden for automation; `?agent=XX` forces it. The CTA opens WhatsApp with the country in the message. The visitor can change the country.
