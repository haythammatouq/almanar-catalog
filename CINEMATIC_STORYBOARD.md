# Cinematic storyboard: implemented state

The source of truth in code is `al-manar-web/src/content/storyboard.ts`. Edit the scroll ranges, frame spans, text and layout there; the scroll engine reads only that file.

- **Scroll length:** 1400vh on desktop, 1150svh on phones. The stage is pinned with CSS `position: sticky`, and GSAP ScrollTrigger reads the progress (one controller, no smooth-scroll library).
- **Media:** 240 Blender frames (`production/blender/scenes/am_hero.blend`, scene `AM_Hero`), drawn to a canvas. Progress maps to a frame number with a deterministic piecewise-linear function (`frameAt`), so reverse and fast scrolling land in the same state. The loader works coarse to fine (every 16th frame, then every 8th, 4th and 2nd, then all) and pulls frames near the current position forward.
- **Text:** all of it is semantic HTML in the page. None is baked into frames.
- **Fallback:** with reduced motion or no JavaScript, the scenes render as a stacked editorial list with still frames.

| # | ID | Progress | Frames | Visual (rendered) | Narrative |
|---|---|---|---|---|---|
| 1 | s01-signature | 0–5% | 1–22 | Studio darkness; key light rises on the pail silhouette | AL MANAR INTERNATIONAL / EST. 1990 |
| 2 | s02-reveal | 5–10% | 22–38 | Pail lit, slow turn | Official name; made in Jordan since 1990 |
| 3 | s03-identity | 10–15% | 38–62 | Rotation and push-in on the neutral sleeve | Established industrial identity |
| 4 | s04-origin | 15–22% | 62–82 | Close-up; lid starts to separate. Outlined "1990" type | Where the journey began |
| 5 | s05-decades | 22–30% | 82–106 | Lid rises (exploded view) | More than three decades |
| 6 | s06-details | 30–37% | 106–120 | Camera over the open pail; ivory paint surface | Quality begins in the details |
| 7 | s07-development | 37–44% | 120–132 | Top-down macro of the paint | Continuous development |
| 8 | s08-vision | 44–51% | 132–158 | Wide; the pail tilts | Full vision text |
| 9 | s09-mission | 51–58% | 158–174 | First paint stream leaves the lip | Full mission text |
| 10–14 | s10–s14 | 58–83% | 174–222 | Stream lands; pool accumulates and spreads; camera moves above | The five values, numbered 01–05 |
| 15 | s15-result | 83–88% | 222–228 | The stream ends and the surface fills the frame | From quality manufacturing to quality results |
| 16 | s16-partners | 88–93% | 228–234 | Top-down painted surface | Partner audiences |
| 17 | s17-legacy | 93–97% | 234–238 | Full ivory surface | Closing line |
| 18 | s18-universe | 97–100% | 238–240 | Surface, then the page hands over to the ivory "product universe" section | Discover our product universe |

## Gaps against the spec

- No brush or roller (spec 84–89%). Scene 15 uses the surface fill instead.
- No wider architectural surface reveal (spec 79–84% and 89–94%). The camera stays on the paint surface.
- The paint pour is authored geometry (a curve stream and a growing pool), not a Mantaflow simulation. See `BLENDER_PRODUCTION_GUIDE.md`.
- There is no separate portrait render for phones. Phones use the 960 px tier, cropped by each scene's `focus` value.
