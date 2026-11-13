# R1 sources and licences

Every outside source the R1 directions use or studied, with its licence. Nothing in this list is installed in the application; the mockups are static files under `docs/design/mockups/`.

## Used in the mockups

| What | Where it is | Source | Licence |
|---|---|---|---|
| taste-skill design kit 2.5.1 (system.css, system.js, layout, motion, UI fragments, effects, moments, backgrounds, diagrams) | `docs/design/mockups/assets/` (a subset, unchanged) | Claude Code plugin `taste-skill@taste-skill`, github.com/Leonxlnx/taste-skill | MIT, copy in `assets/LICENSE-taste-skill.txt` |
| Pyodide 314.0.5 (CPython 3.14 in WebAssembly) | loaded at run time from `cdn.jsdelivr.net/pyodide/v314.0.5/full/` by `shared/py-worker.js` | pyodide.org; the same version as `runner/pyodide-manifest.json` | MPL-2.0 (Pyodide), PSF (CPython) |
| Outfit, DM Mono (Direction 1) | Google Fonts, loaded at view time | fonts.google.com | SIL Open Font License 1.1 |
| Geist, Geist Mono (Direction 2) | Google Fonts, loaded at view time | fonts.google.com, by Vercel | SIL Open Font License 1.1 |
| Manrope, JetBrains Mono (Direction 3) | Google Fonts, loaded at view time | fonts.google.com | SIL Open Font License 1.1 |
| Catppuccin Latte and Mocha code colours | `shared/lab.css` (copied from `src/app/globals.css`) | catppuccin.com | MIT |
| GSAP 3.15.0 with ScrollTrigger, SplitText, Flip | `docs/design/mockups/vendor/gsap/` (pinned, hashes in `vendor/MANIFEST.md`) | gsap.com, npm `gsap` | GreenSock standard no-charge licence, free for commercial use including all plugins |
| three.js r180 | `docs/design/mockups/vendor/three/` | threejs.org, npm `three` | MIT |
| Lenis 1.3.11 | `docs/design/mockups/vendor/lenis/` | npm `lenis` | MIT |

The mockups load fonts and Pyodide from third-party CDNs; production would self-host both, as the app already does for Pyodide. GSAP, three.js and Lenis are vendored and used only by `run-it.html`.

## Studied, not used

| Source | Captured | Licence or terms |
|---|---|---|
| brilliant.org, boot.dev, exercism.org, scrimba.com, duolingo.com, figma.com, linear.app | first-screen screenshots in `references/` | proprietary sites; screenshots kept for internal design study only |
| gsap.com/showcase, motion.dev/examples, threejs.org, framer.com/marketplace, awwwards.com, godly.website | first-screen screenshots in `references/` | proprietary sites; study only |
| ui.aceternity.com, magicui.design, reactbits.dev | first-screen screenshots in `references/` | component code under each site's own licence (Magic UI and React Bits MIT; Aceternity free components with its own terms); no code taken |
| ui.shadcn.com/blocks (shadcn MCP search: `sidebar-02` to `sidebar-11`, `progress`) | `references/shadcn.jpg` | MIT; candidates for the app shell in R3/R4, nothing installed |
| x.ai, tympanus.net/codrops | not captured (block page, Cloudflare challenge) | - |
| Mobbin | skipped at the owner's request (needs the owner's sign-in) | - |

## Libraries checked for production (Context7 MCP, 2026-11-13)

| Library | Finding | Licence |
|---|---|---|
| GSAP 3.15 | All plugins (ScrollTrigger, SplitText, Flip) are free, including for commercial use, under the standard no-charge licence | GreenSock standard licence |
| Motion for React | `LazyMotion` with the `m` component starts at about 5 kB instead of about 43 kB for the full `motion` component; `MotionConfig reducedMotion="user"` turns off transform and layout animation | MIT |
| three.js | A full 3D library; only worth its weight for a subject with real depth (see directions.md, Technology) | MIT |
