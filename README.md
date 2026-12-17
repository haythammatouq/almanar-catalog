# Al Manar International: cinematic corporate website

This is the bilingual corporate site (Arabic RTL by default, English LTR) for **مؤسسة المنار الدولية لصناعة الدهانات والمعاجين** (est. 1990). It tells the company's story through a scroll-driven sequence rendered in Blender.

Start with `CLAUDE.md` (rules), then `PROJECT_STATUS.md` (current state) and `NEXT_ACTIONS.md` (what is next). The authoritative brief is `AL_MANAR_MASTER_SPEC_V5.md`.

## Run the site
```powershell
cd al-manar-web
npm install
npm run dev          # http://localhost:3000/ar
npm run build; npm run start -- -p 3100
npm test             # unit (vitest)
npx playwright test  # e2e against the production server on :3100
```
Environment flags:

| Flag | Effect |
|---|---|
| `AM_ALLOW_INDEX=1` | Allows indexing. The default is noindex plus a robots disallow |
| `AM_SHOW_FIXTURES=0` | Hides dev fixtures in development. They are never shown in production |

## Rebuild the visuals
```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P production/blender/scripts/build_hero_scene.py
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b production/blender/scenes/am_hero.blend -a
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b production/blender/scenes/am_hero.blend -P production/blender/scripts/render_hero_still.py
bash production/scripts/build_web_media.sh
```
See `BLENDER_PRODUCTION_GUIDE.md` for details.

## Where things live
| What | Where |
|---|---|
| Brand slots (logo, names, contact) | `al-manar-web/src/config/brand.ts` |
| Design tokens | `al-manar-web/src/styles/tokens.css` |
| Copy | `al-manar-web/src/content/` |
| Storyboard (18 scenes) | `al-manar-web/src/content/storyboard.ts` |
| Catalog data and schema | `al-manar-web/src/data/` |
| Client originals (never published) | `Reference_Assets/` |
