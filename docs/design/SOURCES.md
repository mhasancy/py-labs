# Design sources and licences

Every library or gallery component the redesign may take from, with reference licence information (recheck the exact component/version before importing). A component lands only after its row here says how it is used. Gallery code is always rewritten to our tokens (no hex, no default palette, no pixel text) before it lands, see `docs/DESIGN_SYSTEM.md` "Rules for agents".

PyLabs ships a source release (`pnpm release`), so any component copied into `src/` is redistributed as source. That rules out licences that forbid redistributing the component's source.

## Libraries (dependencies)

| Library | URL | Licence | Use | Notes |
|---|---|---|---|---|
| Motion (`motion`) | https://motion.dev/ , https://github.com/motiondivision/motion | MIT | component state, gestures, layout, Reorder, number trend | Motion+ examples and components on motion.dev are a separate paid licence: read for ideas only, do not copy their code |
| GSAP core, ScrollTrigger, SplitText, Flip, Observer | https://gsap.com/ , https://gsap.com/community/standard-license/ | GSAP Standard "No Charge" licence | scroll scenes, text reveals, layout morphs | Free for websites and apps. The licence includes restrictions on competing visual animation builders, proprietary notices and other conditions; review the complete terms at installation. Record licence text in the dependency inventory at install |
| shadcn/ui and blocks | https://ui.shadcn.com/ , https://ui.shadcn.com/blocks | MIT | layout blocks (sidebar, dashboard, auth) | Already our primitive source |

## Gallery components (patterns to rebuild)

| Component | Source URL | Licence | Decision |
|---|---|---|---|
| Magic Card (pointer spotlight) | https://magicui.design/docs/components/magic-card | MIT (https://github.com/magicuidesign/magicui) | candidate only; no code taken, check pinned licence before adoption |
| Number Ticker | https://magicui.design/docs/components/number-ticker | MIT | candidate only; Motion `animate` covers it, prefer that |
| Ripple Button | https://magicui.design/docs/components/ripple-button | MIT | candidate only; no code taken |
| Border Beam | https://magicui.design/docs/components/border-beam | MIT | may adapt, current course card only |
| Animated List | https://magicui.design/docs/components/animated-list | MIT | may adapt for Lab checks |
| Blur Fade | https://magicui.design/docs/components/blur-fade | MIT | may adapt for quiz explanation |
| Bento Grid | https://magicui.design/docs/components/bento-grid | MIT | layout idea, plain CSS grid |
| Click Spark (rejected) | https://reactbits.dev/animations/click-spark | MIT + Commons Clause (https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md) | rebuild from scratch; the licence distinguishes app use from redistributing components themselves; to avoid ambiguity, this task imports no code |
| Magnet | https://reactbits.dev/animations/magnet | MIT + Commons Clause | rebuild from scratch (same reason) |
| Glare Hover | https://reactbits.dev/animations/glare-hover | MIT + Commons Clause | idea only |
| Card Spotlight | https://ui.aceternity.com/components/card-spotlight | Aceternity licence (https://ui.aceternity.com/licence) | reference only; the linked Pro licence restricts source-file redistribution. Verify the exact free/Pro item before any future import |
| 3D Card Effect | https://ui.aceternity.com/components/3d-card-effect | Aceternity licence | rebuild from scratch |
| Sticky Scroll Reveal | https://ui.aceternity.com/components/sticky-scroll-reveal | Aceternity licence | rebuild from scratch with ScrollTrigger |
| Floating Navbar | https://ui.aceternity.com/components/floating-navbar | Aceternity licence | rebuild from scratch |
| Magnetic Button | https://ui.aceternity.com/components/magnetic-button | Aceternity licence | rebuild from scratch |
| Stateful Button | https://ui.aceternity.com/components/stateful-button | Aceternity licence | rebuild from scratch |
| Terminal | https://ui.aceternity.com/components/terminal | Aceternity licence | not needed, we have `terminal-window` |
| Motion Reorder examples | https://motion.dev/examples (react-reorder-grid, react-animate-view-reorder) | free examples use MIT Motion API; Motion+ ones are paid | write our own with the public `Reorder` API |
| Motion toast stack, number trend, scroll-hide header | https://motion.dev/examples | check each example's badge: Motion+ means paid | write our own with the public API |
| GSAP demos and CodePens | https://gsap.com/showcase/ , https://codepen.io/GreenSock | demos are reference; plugin use under GSAP licence | write our own scenes |
| Codrops tutorials | https://tympanus.net/codrops/demos/ | each demo has its own licence (usually MIT or Codrops licence) | ideas only unless a demo's licence is checked and recorded here |

## Inspiration only (no code taken)

| Source | URL | Terms note |
|---|---|---|
| Framer Marketplace templates | https://www.framer.com/marketplace/templates/categories/education/ | templates are paid or free per item; layouts and art are the authors', not reused |
| Awwwards | https://www.awwwards.com/websites/education/ | showcased sites belong to their owners |
| Godly / Recent | https://godly.website/ , https://recent.design/ | curated screenshots of third-party sites |
| Land-book | https://land-book.com/ | curated screenshots of third-party sites |
| Mobbin | https://mobbin.com/ | subscriber reference library; nothing copied into the repository |

## Mockups in `docs/design/mockups/`

Written from scratch for this phase. No third-party code, fonts, images or CDNs. Colours come from `tokens.css`, which mirrors the names and values in `src/app/globals.css`.


## R1 provenance and verification boundary

No gallery component or animation library was added to application dependencies. The draft mockups were already present and untracked when this session began; this session audited and repaired them. Their inline SVG shapes and shared effects are local prototype code, not imported vendor components. `tokens.css` is a reference snapshot of the existing PyLabs palette; it adds no palette values to `src/`.

Rechecked primary references on 2026-11-07: [Motion licence](https://github.com/motiondivision/motion/blob/main/LICENSE.md), [shadcn licence](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md), [GSAP terms](https://gsap.com/community/standard-license/), [React Bits licence](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md), [Aceternity Pro terms](https://ui.aceternity.com/licence). The attempted Magic UI `LICENSE` URL returned 404; its previous MIT attribution remains unverified for a pinned item, and no Magic UI code was taken. Before R2 copies any code, record the exact file/version, licence and retained notice here.

`reference-*.jpg` files are attributed research screenshots from the URLs in the moodboard. They are not product assets, licensed template purchases or permission to reuse branding. Mobbin images and private flows are excluded. Preview screenshots depict only our local prototypes.
