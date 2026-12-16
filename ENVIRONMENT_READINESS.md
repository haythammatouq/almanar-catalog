# Environment Readiness: مؤسسة المنار الدولية لصناعة الدهانات والمعاجين

Audit date: 2026-12-15. Project: `D:\Al Manar`. Website implementation has **not** started.

## 1. Verdict

**The web stack and the asset pipeline tools are ready.** A throwaway Next.js + React Three Fiber + GSAP app built, type-checked and ran at about 60 fps on the NVIDIA GPU in two browsers. Blender rendered on the GPU and baked a viscous liquid simulation.

| # | Open item | Severity | Fix |
|---|---|---|---|
| 1 | TypeScript LSP fails: global TypeScript 7 has no `tsserver` | Needs configuration | Local TypeScript 5 (tested fix), section 5 |
| 2 | ~~FFmpeg is missing~~ | Resolved | Installed and tested after the audit, section 8 |
| 3 | Context7 is not installed | Not blocking, recommended | Section 10 |
| 4 | Blender MCP needs your approval in a new session | Configured and tested after the audit | `BLENDER_MCP_SETUP.md` |
| 5 | `D:\Al Manar` is not a Git repository | No history; security diff review has no baseline | `git init` |
| 6 | No brand assets in the folder | Blocks real content and product rendering | Section 11 |

Status labels: INSTALLED AND TESTED, INSTALLED BUT NOT TESTED, MISSING, CONFIGURATION REQUIRED, OPTIONAL, NOT REQUIRED. "Tested" means exercised during this audit.

## 2. Plugins (8)

| Plugin | Version | Status | Evidence |
|---|---|---|---|
| chrome-devtools-mcp | 1.16.0 | INSTALLED AND TESTED | Opened a page, ran scripts, took a screenshot, ran Lighthouse |
| playwright | MCP unpinned (`@latest`) | INSTALLED AND TESTED | Loaded example.com and the test app, scrolled, took a screenshot |
| superpowers | 7.1.0 | INSTALLED AND TESTED | Startup hook delivered its context; one skill was invoked |
| security-guidance | 2.0.25 | INSTALLED AND TESTED (edit warnings only) | Flagged a deliberate `eval` and `innerHTML`; commit and stop reviews not exercised |
| typescript-lsp | 1.0.0 | CONFIGURATION REQUIRED | Fails by default; works with a local TypeScript 5.9.3 |
| frontend-design | 1.1.1 | INSTALLED BUT NOT TESTED | Skill is loaded, not invoked |
| skill-creator | not declared | INSTALLED BUT NOT TESTED | Skill is loaded, not invoked |
| anthropic-skills | 1.0.0 | INSTALLED BUT NOT TESTED | Managed by the desktop app; skills not invoked |

Requested components: Frontend Design, Superpowers, Skill Creator, TypeScript LSP and Security Guidance are present, with the statuses above. **Context7 is MISSING**: no plugin, no MCP server and no tools were found.

## 3. Skills (44 from plugins)

The files on disk add up to 44: 19 + 15 + 8 + 1 + 1. Only `superpowers:verification-before-completion` was invoked, and `using-superpowers` was loaded by its hook. All the others are INSTALLED BUT NOT TESTED.

**anthropic-skills (19)**

| Skill | Purpose | For this project |
|---|---|---|
| android-widget-builder | Claude widgets for Android | NOT REQUIRED |
| iphone-widget-builder | Claude widgets for iPhone/iPad | NOT REQUIRED |
| built-in-browser | Using the app's browser pane | OPTIONAL |
| chrome-browser | Using Claude in Chrome | OPTIONAL |
| computer-use | Controlling desktop apps | OPTIONAL |
| consolidate-memory | Cleaning up memory files | OPTIONAL |
| deep-research | Multi-source research reports | OPTIONAL |
| docs | Shared Claude documents | OPTIONAL |
| docx | Word files | OPTIONAL |
| pdf | PDF files, e.g. product data sheets | OPTIONAL |
| pptx | PowerPoint files | OPTIONAL |
| xlsx | Spreadsheets, e.g. product catalogues | OPTIONAL |
| google-workspace | Google Docs, Sheets, Slides | NOT REQUIRED |
| explain-usage | Token usage breakdown | OPTIONAL |
| import-memory | Importing memory from other assistants | NOT REQUIRED |
| morning | Morning brief | NOT REQUIRED |
| setup-claude | Guided Claude setup | NOT REQUIRED |
| setup-cowork | Cowork setup, judging by its name. On disk, but not offered to this session | NOT REQUIRED |
| skill-creator | Creating and evaluating skills (duplicate) | OPTIONAL |

**superpowers (15)**

| Skill | Purpose |
|---|---|
| brainstorming | Explore intent and design before creative work |
| writing-plans | Write implementation plans |
| executing-plans | Carry out a plan inline |
| subagent-driven-development | Carry out a plan with subagents |
| dispatching-parallel-agents | Split independent work |
| test-driven-development | Write tests first |
| systematic-debugging | Find root causes before fixing |
| verification-before-completion | Require evidence before claiming success |
| requesting-code-review | Request a review of finished work |
| receiving-code-review | Evaluate review feedback |
| using-git-worktrees | Isolate work |
| finishing-a-development-branch | Merge or PR decisions |
| using-superpowers | How to find and use skills |
| writing-skills | Author skills |
| diagnosing-superpowers | Diagnose sessions that went wrong |

**chrome-devtools-mcp (8)**

| Skill | Purpose |
|---|---|
| chrome-devtools | General debugging and automation |
| chrome-devtools-cli | DevTools from shell scripts |
| a11y-debugging | Accessibility auditing |
| debug-optimize-lcp | Largest Contentful Paint; important for a heavy hero |
| memory-leak-debugging | Heap analysis; useful for WebGL scenes |
| cookie-debugging | Cookies and consent |
| inspect-in-devtools | Interactive DevTools sessions |
| troubleshooting | Connection problems |

**Single-skill plugins (2):** `frontend-design` (distinctive visual direction) and `skill-creator` (create and evaluate skills).

### Vercel and standalone skills (outside the 44)

| Skill | Location | Status | Notes |
|---|---|---|---|
| web-design-guidelines 1.1.0 | `.claude/skills` | INSTALLED BUT NOT TESTED | From `vercel-labs/agent-skills`, pinned in `skills-lock.json`. Its rules file matches the SHA-256 stated in the skill |
| find-skills | `~/.claude/skills` | INSTALLED BUT NOT TESTED | Discovers skills. No lock entry was found, so its origin is unconfirmed |

`web-design-guidelines` is the only confirmed Vercel skill. Vercel's React best-practices skill is not installed. Claude Code also offers its own bundled skills, such as `code-review`, `run` and `dataviz`.

## 4. Agents (7) and hooks (10)

All agents are INSTALLED BUT NOT TESTED; none was launched.

| Agent | Purpose |
|---|---|
| claude | General catch-all |
| general-purpose | Research and multi-step tasks |
| Explore | Read-only code search |
| Plan | Architecture and implementation plans |
| claude-code-guide | Questions about Claude Code and the API |
| web-fetch | Reads web pages |
| statusline-setup | Configures the status line |

| # | Hook | Plugin | Purpose | Status |
|---|---|---|---|---|
| 1 | SessionStart | superpowers | Injects skill rules | INSTALLED AND TESTED |
| 2 | SessionStart | security-guidance | Prepares the review SDK (0.2.193 imports correctly) | INSTALLED AND TESTED |
| 3 | UserPromptSubmit | security-guidance | Captures a Git baseline | CONFIGURATION REQUIRED: ran, but the folder is not a Git repo |
| 4 | PostToolUse: edits | security-guidance | Warns about risky patterns | INSTALLED AND TESTED |
| 5 | PostToolUse: Bash `git commit` | security-guidance | Reviews commits | INSTALLED BUT NOT TESTED |
| 6 | PostToolUse: Bash `git push` | security-guidance | Reviews pushes | INSTALLED BUT NOT TESTED |
| 7 | PostToolUse: Bash `gt` | security-guidance | Reviews Graphite commands | NOT REQUIRED |
| 8 | PostToolUse: PowerShell `git commit` | security-guidance | Reviews commits | INSTALLED BUT NOT TESTED |
| 9 | PostToolUse: PowerShell `git push` | security-guidance | Reviews pushes | INSTALLED BUT NOT TESTED |
| 10 | Stop | security-guidance | Reviews the turn's diff | INSTALLED BUT NOT TESTED |

The security log shows the Bash hooks starting on ordinary commands that were not Git commits. This adds some process overhead. The cause was not established.

## 5. LSP server: CONFIGURATION REQUIRED

- Server: `typescript-language-server` 6.1.0, for TS, TSX, JS, JSX, MTS, CTS, MJS and CJS.
- Default result: `Could not find a valid TypeScript installation`.
- Cause: the global `typescript` is 7.0.2, the native rewrite, which does not include the `tsserver.js` this server needs.
- Tested fix: with TypeScript 5.9.3 in the project's `node_modules`, hover returned `function thicken(p: Paint): Paint`. The temporary copy was then removed, so **the default failure remains**.
- Lasting fix: `create-next-app` requests `typescript ^5`. Install the app's dependencies, then open Claude Code in the app folder itself. If the app sits in a subfolder of `D:\Al Manar`, the server may not find its TypeScript from the parent.
- Global TypeScript was left alone because other projects may depend on it.

## 6. Browser MCPs and WebGL: INSTALLED AND TESTED

Both tools loaded the same production build on `127.0.0.1`, in Chrome 158.

| Check | Chrome DevTools MCP | Playwright MCP |
|---|---|---|
| WebGL2 renderer | NVIDIA GTX 1650 Ti, Direct3D 11 | NVIDIA GTX 1650 Ti, Direct3D 11 |
| Float render targets (needed for GPU fluids) | Yes | Yes |
| WebGPU adapter | Yes (nvidia, turing) | Not checked |
| GLSL blob, 33,620 triangles | 57 fps average | 60 fps average |
| 40-frame scroll sequence | 0 → 9 → 19 → 29 → 39, and back to 0 | Same |
| Arabic RTL page | Rendered correctly | Rendered correctly |

Lighthouse on the bare test page gave Accessibility 94, Best Practices 96 and SEO 80. These scores only prove the tool works. The console showed a missing favicon and a `THREE.Clock` deprecation warning.

## 7. Blender

| Component | Status | Evidence |
|---|---|---|
| Blender 5.3.1 | INSTALLED AND TESTED | Headless OptiX render, 640×360 at 32 samples, 6.7 s. Not on PATH |
| Mantaflow liquids | INSTALLED AND TESTED | Viscous liquid, 12 frames at resolution 40, baked in 10.4 s |
| glTF exporter | INSTALLED BUT NOT TESTED | Add-on enabled |
| Blender MCP add-on 2.7 | INSTALLED AND TESTED | Listening on 127.0.0.1:9876 |
| Blender MCP server (`mcp-for-blender` 2.6.4) | INSTALLED AND TESTED | Scene information, test scene and screenshots passed. The audit first listed it as 1.30.0, the number the server reports about itself |
| Blender MCP in Claude Code | CONFIGURATION REQUIRED | In the project's `.mcp.json` and tested in a separate Claude Code process; awaiting your approval in a new session |

Set up after the audit with your approval. It is a third-party server that can run arbitrary Python in Blender. Telemetry and external generation services are off. Details: `BLENDER_MCP_SETUP.md`.

## 8. Toolchain and hardware

| Component | Found | Status |
|---|---|---|
| Node.js | 24.15.0 | INSTALLED AND TESTED |
| npm | 11.12.1 (latest 12.2.3) | INSTALLED AND TESTED; update OPTIONAL |
| Git | 2.45.1 (winget offers 2.56.1.2) | INSTALLED BUT NOT TESTED; name and email are set, update recommended |
| GitHub CLI | Present | INSTALLED BUT NOT TESTED |
| Python | 3.12.0 through `py` | INSTALLED AND TESTED; plain `python` opens the Microsoft Store stub |
| uv | 0.13.15 | INSTALLED AND TESTED |
| TypeScript (global) | 7.0.2 | CONFIGURATION REQUIRED for the LSP |
| FFmpeg / ffprobe | 9.1 (Gyan full build, via winget) | INSTALLED AND TESTED: H.264, NVIDIA H.264 (NVENC), AV1 and VP9 encodes, 40 frames each, plus extraction of 40 WebP frames |
| pnpm, Yarn, Bun | Not found | NOT REQUIRED |
| Vercel CLI | Not found | OPTIONAL |

| Hardware | Value |
|---|---|
| GPU | NVIDIA GTX 1650 Ti, 4 GB, driver 621.47, CUDA and OptiX available |
| Second GPU | Intel UHD Graphics, driver from May 2023 |
| CPU / RAM | Intel i7-10750H, 6 cores / 15.8 GB |
| Free disk | C: 145 GB, D: 430 GB |

**Main limit: 4 GB of video memory**, with about 1 GB already in use during the audit. Keep Blender textures and fluid resolution moderate, close other GPU apps while rendering, and render long sequences overnight. Final 4K fluid shots may need a stronger machine.

## 9. Web stack readiness

Installed in a temporary folder only. `npm audit` reported 0 vulnerabilities, and the production build and type check passed.

| Component | Version | Status |
|---|---|---|
| Next.js | 16.5.1 | INSTALLED AND TESTED (temporary) |
| React / React DOM | 19.3.1 | INSTALLED AND TESTED (temporary) |
| Three.js | 0.187.0 | INSTALLED AND TESTED (temporary) |
| React Three Fiber | 9.8.2 | INSTALLED AND TESTED (temporary). Requires React below 19.4 |
| GSAP + ScrollTrigger | 3.15.1 | INSTALLED AND TESTED (temporary): pin and scrub |
| @gsap/react | 2.1.2 | INSTALLED AND TESTED (temporary) |
| WebGL2 and GLSL | n/a | INSTALLED AND TESTED |
| Scroll image sequence | n/a | INSTALLED AND TESTED with 40 small frames; full-size frames not tested |
| drei / postprocessing / Lenis | 10.7.9 / 3.2.2 / 1.3.30 | INSTALLED BUT NOT TESTED |

In the project itself these packages are still MISSING, as expected before implementation. Mobile devices, Safari and Firefox were not tested.

**Scaffolding trap:** `create-next-app .` fails in `D:\Al Manar` because npm names cannot contain spaces or capitals. Creating `al-manar-web` worked.

## 10. Recommended additions and commands

| Need | Recommendation | Status |
|---|---|---|
| Frame extraction, video encoding | FFmpeg 9.1 | INSTALLED AND TESTED |
| Current library documentation | Context7 | MISSING, recommended |
| Correct GSAP patterns | Official `greensock/gsap-skills` | OPTIONAL, recommended |
| Real-time paint | Custom GLSL fluid using float render targets; `three-custom-shader-material` 6.4.0 | OPTIONAL |
| Hero paint pours | Blender Mantaflow, rendered to an image sequence | Available now |
| Product models for the web | `@gltf-transform/cli` 4.5.1 for compression | OPTIONAL, recommended |
| Weaker devices | `detect-gpu` 5.0.70 for quality tiers | OPTIONAL |
| Shader tuning | `leva` 0.10.1, development only | OPTIONAL |
| Visual regression | `@playwright/test` 1.66.0 | OPTIONAL, recommended |
| Vercel plugin | Only if hosting on Vercel; adds over 40 skills | OPTIONAL |
| After Effects, Houdini, Cinema 4D | Paid tools | NOT REQUIRED |

Create the app, in PowerShell:

```powershell
npx create-next-app@latest al-manar-web --ts
```

Extracting WebP frames needs `-f image2`; without it FFmpeg 9.1 wrote one `.webp` file instead of a sequence:

```powershell
ffmpeg -i input.mp4 -c:v libwebp -quality 80 -f image2 frames/%03d.webp
```

Then, inside `al-manar-web`:

```powershell
npm install three @react-three/fiber @react-three/drei @react-three/postprocessing gsap @gsap/react lenis
```

```powershell
npm install -D @types/three @playwright/test @gltf-transform/cli
```

Context7, typed in Claude Code. The vendor's pages give two different install forms; this is the one on its installation page and was not run here. Sign-in afterwards is through `/mcp`.

```text
/plugin install context7@claude-plugins-official
```

Optional GSAP skills (review the contents first):

```powershell
npx skills add https://github.com/greensock/gsap-skills
```

Blender MCP is already configured; see `BLENDER_MCP_SETUP.md`.

Optional Git update:

```powershell
winget upgrade --id Git.Git --exact
```

## 11. Redundancy, conflicts and context use

| Finding | Recommendation |
|---|---|
| `skill-creator` is loaded twice | Disable the standalone plugin; the app-managed copy stays |
| Several browser tools overlap | Playwright for automated checks, Chrome DevTools for performance, the built-in pane for quick previews |
| The vidIQ connector exposes over 100 YouTube and social tools | Turn it off for this project. Some of its tools spend credits |
| Superpowers adds its rules to each new session | Small (about 3 KB). Keep it |
| Playwright MCP uses `@latest` | Behaviour can change without notice. Acceptable; pin it if checks become unstable |
| Global TypeScript 7 conflicts with the language server | See section 5 |
| Global `eas-cli` (18.8.1, latest 28.3.1) and `firebase-tools` (15.19.0, latest 15.39.0) are outdated | NOT REQUIRED here; left untouched |

**Content needed before real design work:** vector logo, brand colours, product list and data sheets, packaging artwork, factory and product photos, approved Arabic copy (and English if bilingual), certifications, contact details, and licensed Arabic web fonts. None of these are in the project folder. Company claims should come from you, not be invented.

## 12. Changes made

- Created this file.
- Installed FFmpeg 9.1 with winget, at your request after the audit. To undo: `winget uninstall --id Gyan.FFmpeg --exact`.
- Added the Blender MCP server to the project's `.mcp.json`, at your request after the audit.
- No other settings, plugins, global npm packages or other projects were changed. No safe fix was worth making permanent before the app exists: the LSP fix belongs in the app's own dependencies, and the rest need installation or your decision.
- Temporary test files were removed from the project. The test app and renders remain in the session's temporary folder. `npx` and npm also left their usual cache entries.

## Sources

- [Context7 installation](https://context7.com/docs/installation.md)
- [Context7 for Claude Code](https://context7.com/docs/clients/claude-code)
- [GreenSock GSAP skills](https://github.com/greensock/gsap-skills)
