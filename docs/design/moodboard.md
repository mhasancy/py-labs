# R1 moodboard

Research for REDESIGN_PLAN R1, redone on 2026-11-13. Screenshots are first screens at 1440x900, captured with `playwright-cli` (Chrome) on 2026-11-13 and kept in [references/](references/). They are for study only: we take patterns, never a site's branding, art, copy, code or layout wholesale. Mobbin was skipped at the owner's request (it needs the owner's sign-in); x.ai and Codrops blocked the headless capture (a block page and a Cloudflare challenge), so they are not shown. Sources and licences: [SOURCES.md](SOURCES.md).

## Learning products

| Reference | What we take | What we leave |
|---|---|---|
| [Brilliant](references/brilliant.jpg) | A serif headline with one italic word, and a row of real lesson cards under the hero: the product itself is the picture. | The fanned, tilted card row (house rule: nothing tilts). |
| [Boot.dev](references/bootdev.jpg) | One clear action ("Write some code") with the time it takes under it; a strong brand world. | The fantasy game art; it fights a calm reading page. |
| [Exercism](references/exercism.jpg) | "100% free, forever" said plainly near the action; a second action for exploring. | Cartoon people and hexagon badges. |
| [Scrimba](references/scrimba.jpg) | The course list as the home page's second job, with level, length and price chips. | A dashboard sidebar on a marketing page. |
| [Duolingo](references/duolingo.jpg) | One sentence, two buttons, nothing else on the first screen. | Mascot illustration (we have no mascot and do not invent one). |

## Software sites (the bar)

| Reference | What we take | What we leave |
|---|---|---|
| [Figma](references/figma.jpg) | A product collage beside a short headline; the work is the picture. | The off-grid collage overlaps. |
| [Linear](references/linear.jpg) | A dark, quiet page whose hero is the real app window, cut by the frame; small type, generous space. | Its exact composition and colour. |

## Motion and interaction

| Reference | What we take | What we leave |
|---|---|---|
| [GSAP showcase](references/gsap.jpg) | Scroll scenes that pin one section and tell a sequence (used as the pinned lesson walk in Direction 2). | Page-long scroll hijacking. |
| [Motion examples](references/motion.jpg) | Small, physical state changes: press, layout shifts, a check that draws (used in every Lab's pass result). | WebGL showpieces as decoration. |
| [three.js](references/threejs.jpg) | Where 3D earns its weight: a subject with real depth. None of our pages has one yet; see directions.md, Technology. | 3D as a background mood. |
| [Framer templates](references/framer.jpg) | Section rhythm: one idea a screen, big type, a single visual per section. | Template stock imagery. |
| [Awwwards](references/awwwards.jpg), [Godly](references/godly.jpg) | One remembered moment per page (a headline that assembles, an iris that opens) instead of effects everywhere. | Custom cursors, magnetic buttons, hover distortion of body text. |

## Component galleries

| Reference | What we take | What we leave |
|---|---|---|
| [Aceternity UI](references/aceternity.jpg), [Magic UI](references/magicui.jpg), [React Bits](references/reactbits.jpg) | Ideas for small animated parts (number tickers, reveal text, grid backgrounds) to rebuild on our tokens. | Copy-paste components with their own colours; violet glows. No gallery code is used in R1. |
| [shadcn/ui blocks](references/shadcn.jpg) | Sidebar and dashboard blocks for the app shell (searched through the shadcn MCP; candidates in SOURCES.md). | Nothing installed in R1. |

## What carries into the directions

1. The product is the picture: a real Lab, lesson or progress window in every hero, never a mood image.
2. One section per screen, one idea per section, with a noun in every heading.
3. One or two remembered moments a page, dealt rather than chosen, and everything still under reduced motion.
4. The Lab is the heart of the site, so each direction ships a working Lab, not a picture of one.
