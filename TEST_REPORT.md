# Test Report

Date: 2026-12-15. All commands were run in `al-manar-web/` against the production build (`next build`, then `next start -p 3100`).

| Check | Command | Result |
|---|---|---|
| Types | `npx tsc --noEmit` (after `npx next typegen`) | Pass, 0 errors |
| Lint | `npx eslint src tests` | Pass, 0 problems |
| Unit | `npx vitest run` | **9/9 pass**: WhatsApp encoding, storyboard contiguity, monotonic and reversible frame mapping, locale swap, fixtures excluded in production and included in development |
| Build | `npm run build` | Pass. All routes are static or partially prerendered; the proxy is active |
| E2E | `npx playwright test` (desktop Chrome 1366×768 and Pixel 7) | **24 pass, 2 skipped by design** (chapter rail is desktop-only; mobile menu test is mobile-only) |

## E2E coverage
- The root redirects to Arabic RTL, and the last language viewed is remembered.
- The splash plays once per session and can be skipped.
- Switching language keeps the page and flips the direction, on desktop and in the mobile menu.
- The story is scroll-driven and reversible, and its canvas is painted.
- The chapter rail jumps to the right scene.
- The hero links to products.
- No fixtures appear in production; the sitemap is clean; `robots.txt` disallows all.
- WhatsApp links are percent-encoded, with no raw Arabic or spaces.
- The business form validates input. Its WhatsApp hand-off is stubbed, so tests never reach WhatsApp, and the status message says the message is not sent until the user presses send.
- Unknown paths return a 404.
- The mobile menu closes with Escape.
- Under reduced motion, the story falls back to stacked editorial scenes.

## Bugs found and fixed this round
- Visitors whose browser was set to English were sent to `/en` from the root. The root now always defaults to Arabic and remembers the visitor's choice.
- The story could measure its scroll length before the pinned layout was applied. The class is now applied first, and the story refreshes again once the page and fonts have loaded.
- On the About page, the outlined "1995" was anchored under the headline because of its forced LTR direction.
- The wordmark's second line wrapped at 375 px.
- Story labels lost contrast over the bright pail. They now have a dark text shadow.
- The vision and mission scenes are now on the start side, set in the body face for readability.
- The hero no longer uses a cropped close-up frame: it has a dedicated hero camera, with negative space for the headline.
- Next's image cache served the old hero still. The file is now versioned as `hero-still-2560.webp`.

## Visual inspection (built-in browser, production server)
Checked by screenshot:

| Page or state | Language | Viewport |
|---|---|---|
| Splash | Arabic | Desktop 1366×768 |
| Hero | Arabic and English | Desktop and mobile 375×812 |
| Story progress 3%, 18%, 33%, 47%, 60%, 80%, 95% | Arabic | Desktop |
| Story progress 18%, 60% | Arabic | Mobile |
| Story progress 47% | English | Mobile |
| About | Arabic | Desktop |
| Contact | Arabic | Desktop |
| Mobile menu (from e2e artifact) | Arabic | Mobile |

## Not yet tested
- Lighthouse or a performance trace.
- Safari and Firefox.
- 360×800, 768×1024, 2560×1440 and 4K viewports.
- Screen-reader pass with NVDA or VoiceOver.
- Slow-network behaviour of the frame loader.
