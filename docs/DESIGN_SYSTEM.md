# Design system

How PyLabs looks, where each piece of styling lives, and how to change it without changing what learners see by accident. The layout language is Trace (below); the audit and decisions behind it are in [REDESIGN_CLAUDE.md](REDESIGN_CLAUDE.md). For the component map see [ARCHITECTURE.md § UI kit](ARCHITECTURE.md#ui-kit).

## Where styling lives

| Layer | File | Owns |
|---|---|---|
| Tokens | `src/app/globals.css` (`:root`, `.dark`) | The 38 colour tokens, code-text tokens (`--syn-*`), the card shadow, the radius |
| Type and space | `src/app/system.css` (imported by `globals.css`) | The text roles and the steps of space, and nothing else. Tailwind's own sizes, leadings and trackings are switched off here |
| Tailwind bridge | `src/app/globals.css` (`@theme inline`) | Exposes the tokens as utilities (`bg-card`, `text-muted-foreground`, `bg-success-subtle`) and removes the Tailwind default palette |
| Motion layer | `src/app/flow.css` (imported by `globals.css`) | Entrances, the header over a field, the hover layer and the pinned scenes of browse pages ([MOTION_REDESIGN.md](MOTION_REDESIGN.md)). Reads tokens, defines no colour |
| Base | `@layer base` | Body, headings, focus ring, selection, the navigation font-size lock |
| Layout system | `src/app/trace.css` (imported by `globals.css`) | Trace: the page grid, field, pointer, scope, lines, minimap, tables, tabs, tool dock, scroll motion. It reads colour tokens and never defines one |
| Components | `@layer components` | `.prose-lesson` (lesson body text), `.data-table`, `.segmented` |
| Effects | unlayered, after the layers | Named animations and decorations (table below) |
| Editor theme | unlayered, `.cm-s-PyLabs` | CodeMirror colors; must stay unlayered to beat CodeMirror's own CSS |
| UI kit | `src/components/ui.tsx` | `Button`, `ButtonLink`, `Spinner`, `Card`, `Badge`, `Callout`, `Input`, `Textarea`, `Field`, `Progress`, `EmptyState`; `Select` is in `src/components/ui-select.tsx`, loaded on intent (page heads are the Run it blocks in `src/components/run-it/`) |
| Primitives | `src/components/ui/*.tsx` | shadcn/ui copies (dialog, dropdown, popover, select, skeleton…). App styling goes in the kit, not here. `ui/button.tsx` carries the app's own variants: never regenerate it with `shadcn add`. The tooltip is `src/components/nav-tooltip.tsx` and the toast is `src/components/xp-toast.tsx` |

Unlayered CSS beats every Tailwind utility regardless of specificity. Only put a rule outside `@layer` when it must win (editor theme, effects); otherwise use `@layer components`.

## Rules for agents

These are binding for any AI agent or person changing UI. `tests/theme-tokens.test.ts` enforces rules 1 to 5 and `tests/ui-rules.test.ts` rules 12 to 17, both in `pnpm test`. Before a page is called finished, run the checks in [Definition of done](#definition-of-done).

1. **Use only the colour tokens below.** No hex, `rgb()`, `hsl()`, `oklch()`, no arbitrary classes like `bg-[#fff]`, no inline `style` colours, no Tailwind default palette (`bg-slate-100`, `text-emerald-600`, `bg-white`). Canvas code reads tokens with `getComputedStyle`.
2. **Choose the family by meaning, then the step by job.** Success is always `success`, an error is always `danger`. Never pick a family because the colour looks nice on that screen.
3. **No opacity on a colour token.** Write `bg-success-subtle`, never `bg-success/10`. `bg-scrim/60` is the one exception. If a design needs a strength that does not exist, it is a new named step in `globals.css`, in both themes, with the owner's approval.
4. **No `dark:` colour classes.** Every token already changes with the theme.
5. **No pixel text sizes** (`text-[11px]`); they ignore the reader's font-size setting. Use the type scale.
6. **Code text uses `text-syn-*`,** never a family colour, so code looks the same in a lesson, the editor and the terminal.
7. **Text, space, radius, weight and shadow come from the scales below,** with no exception for a page ([Type](#type), [Space](#space)). A size or a space is a role picked by its name, never a number picked by eye.
8. **Reuse before adding:** kit components in `src/components/ui.tsx`, then the effects catalog. Do not write a new keyframe or a one-off card style.
9. **Do not restyle** the allowlisted literals: the Google mark, `app/global-error.tsx`, the `theme-color` meta in `app/layout.tsx`.
10. **No `Sparkles` icon** (nor any sparkle/stars/magic-wand glyph). Choose an icon that names the thing (`Rocket`, `Zap`, `Target`, `Layers`, `GraduationCap`, `Search`).
11. **No em dashes** (U+2014) anywhere: use a comma, colon, period or parentheses, and `-` for an empty cell.
12. **Links come from `@/components/link`,** never from `next/link`. It prefetches when a reader reaches for it ([Speed](#speed)). A text link is `text-link` (content) or `text-link-quiet` (footer, breadcrumbs, facts) and adds no colour or underline of its own ([Links](#links)).
13. **No animation or 3D library** (`motion`, `gsap`, `three`). CSS moves things, scripts write end states, WebGL is written by hand.
14. **A client component never imports, at any depth,** `zod`, `@/content`, `@/lib/version` or `@/lib/assessment-contract`. Types are fine. A constant or a small function it needs lives in a file of its own (`pass-mark.ts`, `account-rules.ts`, `notification-unread.ts`).
15. **The shell loads its menus on demand.** What every page carries (header, dock, bell, tooltips, `ui.tsx`) imports no menu, popover, dialog, select or toast. Wrap a new one in `OnIntent`.
16. **`body` and `html` are never the subject of `:has()`,** scrolling is read through `useScrollFrame`, and a custom property a script writes while scrolling is registered with `inherits: false`.
17. **One step for each heading level, taken from Home:** `h1` page (headline on Courses, a course and beside a gate; hero, display and close are Home's alone), `h2` title (subtitle for a panel), `h3` subtitle, `h4` item. The name of a thing in a list is `text-item` at any level. Never add a weight, a line height or a tracking to a role.
18. **All code is `font-mono`** (JetBrains Mono, weight 500, keywords and names 700). Never set a font family, a lighter weight or a ligature on code.
19. **44px on touch.** Kit buttons, fields, `tab`, `row-link`, `text-link`, `press` and `tap` grow by themselves under `(pointer: coarse)`. A control of your own gets `tap`.
20. **One frame.** A page is laid out on `frame` (or `frame-xl`): 12 columns, 2rem gaps, and only 3 / 9, 6 / 6 or 8 / 4. No `lg:grid-cols-12` of your own and no other split ([Frame](#frame-and-page-head)).
21. **One head, one stack.** Every page that does not open on a field starts with `PageHero`, which has one size (headline on Courses), and its root is `page-stack`: one space between any two sections. What belongs to the thing above it is `stack-near`, what leads the thing below it is `stack-lead` ([Space](#space)). Neither rhythm is repeated in classes.
22. **Reading text is 16px.** Lesson text is `text-base` in `foreground`. Text that explains something else (a page's lede, a list description, the help under a section title, a label beside a figure, an empty state) is `text-base text-muted-foreground` (owner, 2026-12-01: the staging grey, `#adb6ad` in dark). `text-sm text-muted-foreground` is for metadata: dates, counts, sizes, kinds.

## Color tokens

All values are declared once in `src/app/globals.css` (`:root` for light, `.dark` for dark) and exposed to Tailwind in `@theme inline`. Names follow shadcn/ui.

### Families: pick by meaning

The palette is Run it (R1 pick, applied in R2): forest ground and lime accent in dark, the default theme; pale ground and forest green in light.

| Family | Use for | Light solid / text | Dark |
|---|---|---|---|
| `primary` | Actions, links, the main idea, brand | `#2f6a12` / `#2f6a12` | `#c6f19d` |
| `success` | Correct, passed, output, "do this" | `#0a6e45` / `#0a6e45` | `#7ee2b8` |
| `warning` | Caution, tips that prevent mistakes | `#a34700` / `#9a4300` | `#ff9f5a` |
| `danger` | Errors, failed, "avoid this", destructive actions | `#b3261e` / `#b3261e` | `#ffb4a8` |
| `highlight` | Concepts, a second emphasis beside primary (warm amber) | `#8a5a00` / `#7f5300` | `#f2c46d` |
| `info` | Neutral notes, a third category | `#0b6178` / `#0b6178` | `#8fd3e8` |

`success` is an emerald a step bluer than the brand green (gate G1, owner 2026-12-19), so a pass, a chart series and a link no longer share one colour. Still tell a success state apart by its icon and words, never by colour alone.

### Steps: pick by job

Every family has the same five steps. Replace `X` with the family name.

| Step | Class | Use for |
|---|---|---|
| Solid | `bg-X` | Filled badges, progress bars, primary buttons, a whole field (`field`) |
| On solid | `text-X-foreground` | Text and icons on the solid fill |
| Text | `text-X-text` | Coloured labels and icons on a page, card or tint |
| Tint fill | `bg-X-subtle` | Callouts, soft badges, selected rows |
| Tint border | `border-X-border` | Border of a tinted or outlined element, focus rings |

A callout is always `border border-X-border bg-X-subtle` with `text-X-text` for its label and `text-foreground` for its sentences.

### Neutrals

| Token | Class | Use for |
|---|---|---|
| `background` | `bg-background` | Page |
| `muted` | `bg-muted` | Inset areas, table heads, code wells, secondary buttons |
| `card` | `bg-card` | Cards and raised panels (translucent in dark) |
| `popover` | `bg-popover` | Opaque surfaces: inputs, dialogs, menus, terminal |
| `border` | `border-border` | Borders and dividers |
| `input` | `border-input` | The edge of a field, an outline button or an answer that can be pressed: 3:1 on every ground. Never a rule or a card |
| `border-subtle` | `border-border-subtle` | Hairlines inside a card |
| `foreground` | `text-foreground` | Body text and headings |
| `muted-foreground` | `text-muted-foreground` | Secondary text, labels, captions |

`bg-scrim/60` dims the page behind a dialog. The shadcn names (`secondary`, `accent`, `destructive`, `ring`, `sidebar-*`, `chart-*`) are aliases for the primitives in `src/components/ui/`; do not use them in app code.

### Code text

`text-syn-fg`, `-keyword`, `-string`, `-number`, `-comment`, `-operator`, `-def`, `-builtin`, `-meta`. Few, bright hues, drawn for each theme's own ground (owner, 2026-12-01). Code stands on `bg-code-ground`, in editors, code blocks, code windows and inline code: white in light, the theme's own dark (`--background`) in dark. A marked line is `bg-code-line` (now), `bg-code-focus` (look here) or `bg-code-error`, whose strength is `--code-mark`: 6% in light, 10% in dark. The terminal stays `bg-popover`. Never set code on `bg-muted`: light code falls under AA there.

| Role | Hue | Dark | Light | Weight |
|---|---|---|---|---|
| `fg` names, brackets, commas | ink | `#f4f8f1` | `#0f1a10` | 500 |
| `keyword` `for`, `if`, `return`, `True` | blue | `#74b2f8` | `#0a4dff` | 700 |
| `def` a name being defined | green; in light pink, as a call | `#83fa9c` | `#c8007a` | 700 |
| `builtin` `print`, `len`, and a name being called | cyan; in light pink | `#26f7f4` | `#c8007a` | 500 |
| `string` | gold; in light green | `#ffdd23` | `#0a7d1f` | 500 |
| `number` | orange | `#fb7e49` | `#cf3600` | 500 |
| `operator` `=`, `+`, `!=` | rose; in light teal | `#d988b6` | `#00788c` | 500 |
| `meta` decorators | as `builtin` | `#26f7f4` | `#c8007a` | 500 |
| `comment` | grey green, upright (no italic is loaded) | `#93a58f` | `#666d66` | 500 |

Every role reaches 4.5:1 in light and 5.8:1 in dark on the code ground, the page, a card and a popover, 4.5:1 on every marked line, and none is violet; `tests/ui-rules.test.ts` measures all of it. A name being called has the colour of a built-in, in static code and in the editor (`cm-call`), and the braces of an f-string hold code. Keywords and names also differ by weight, and comments start with their `#`, so the colours are never the only signal. One tokenizer, `src/lib/python-tokens.ts`, colours all static code; brackets, commas, colons and dots are plain, as they are in the editor.

**Contrast rule.** Every `X-text`, `foreground` and `muted-foreground` reaches WCAG AA 4.5:1 on `background`, `muted` and `popover` in both themes, and text on a solid fill reaches 3:1. `tests/accessibility-tokens.test.ts` measures it.

## Trace: the layout language

A Python program is read one line at a time, and the fastest way to learn it is to trace it by hand. The parts of a trace are the parts of the interface.

| Part | Class or component | Rule |
|---|---|---|
| Pointer | `Pointer`, `pointer` | One solid wedge on the current thing: the section in the header, the lesson to do next, the question on screen, the unread notice. One per view, and it always means "you are here" or "do this next" |
| Gutter | `lines`, `line`, `line-no`, `line-hit` (`data-state="done\|now"`) | Numbers only where the order is real: lessons, questions, ranks, tasks |
| Indent | `scope` | What belongs to a heading is indented and held by one guide. Use it for empty states, quotes and asides where a card would be the habit |
| Minimap | `Minimap`, `minimap`, `mm-*` | The curriculum as code seen from far away: one bar per lesson, its length the study time. Always drawn from real content, never decoration |
| Margin note | `font-note` | The casual cut, for short human remarks beside the work. Never a label, a button or data |
| Field | `field`, `bleed` | A full-bleed `primary` ground that opens a public page. Everything on it is `primary-foreground`; buttons are `inverse` and `inverse-outline`. `data-course-tone="1\|2\|3"` gives a course its own ground (`primary`, `highlight`, `info`) |

**A box is for a window.** An editor, its output, a dialog, a form the learner fills, a board. Text, figures and lists sit on the page between rules (`border-t border-border-subtle`). No card inside a card, no shadow on a resting surface, no hover lift. The one exception is the pinned story's stage on Home, which is a place things stand on, not a card. Gate G3 (owner, 2026-12-19) adds one more: on a hub or gallery (Projects, Achievements, the flashcard decks, the Guide, the daily challenge, a class workspace) each item may be a flat kit `Card`: `bg-card`, one `border-border`, `rounded-lg`, `p-panel`, no shadow and no lift. On a fine pointer it may answer hover with `hover:border-primary-border` only. Still no card inside a card.

**Five densities.** Choose the family before the layout.

| Family | Pages | Composition |
|---|---|---|
| Field | Home, courses, course, module, sign-in, sign-up, recovery, not found | Full-bleed ground, display type, one large object |
| Reader | Lesson, cheat sheets, reference, docs, privacy, terms | Left rail with the pointer (`reader-rail`), one `measure` of text, notes in the margin |
| Bench | Playground, Lab, quiz, exams, review, flashcards | The work at the top of the screen under a thin head; still while in use |
| Ledger | Dashboard, rankings, XP, achievements, certificates, notes, files, account, search | Compact head, ruled rows and tables, figures in line |
| Console | Admin | Sidebar, compact head, `data-table`; full width |

**Page grid.** `src/app/template.tsx` renders `page-enter`, a subgrid with `full` and `content` columns. A page is a plain block and lands on the content edge. A page that needs the whole width makes its root `page-full` and marks its bands `bleed`; `flush-top` and `flush-bottom` drop the page padding. `page-gate` (form beside a field), `bench-wide` (to the gutters) and `admin-dashboard-shell` are the other roots. `band-full` is a full-width child that lays itself out: use it, not `bleed`, when something inside must be sticky, because a sticky grid item cannot leave its row. `section-y` is the room of a section on a browse page, and `split` (`--split`, `--split-room`) its one split line: a section in two parts starts its right part five columns in, with a 24px gutter, and the left part pads the rest. A page that opens on a field sets `data-top-field="1|2|3"` on its root, and the header takes that field's ground and ink until it has scrolled past. Never set `max-w-*` on a page root or padding on `main`.

### Frame and page head

`src/app/trace.css` owns both. `tests/ui-rules.test.ts` fails on a grid or a head of your own.

| Line | At 1366px | Used by |
|---|---|---|
| Content edge | 48 | Titles, lists, rail links (`rail-out` hangs their pointers in the gutter) |
| 3 / 9 | 370 | Text beside a rail or beside a section's own heading (`lg:col-span-3`, `lg:col-span-9`) |
| 6 / 6 | 692 | Two equal halves, a course beside its lessons |
| 8 / 4 | 906 | The side panel of a head (`FactList`, a checklist, a search field), an upload beside its list |
| Content end | 1303 | Tables, rules, the last column |

- **Head:** the title stands 40px under the bar, 88 under a breadcrumb; a line above it 8, the lede 12, the facts 12, the buttons a block (24) below, then a block to the rule and a group (32) to the page. The panel shares the title's first baseline. `crumbs`, `eyebrow`, `lede`, `facts`, `actions`, `panel` are props of `PageHero`.
- **Under the head** one rule, not two: `stat-strip`, `lines` and a first `ul` give theirs up.
- **Windows start on the column line.** An editor or an activity panel stands at the line its heading stands at, and only its padding (20px) insets what is in it. No `scope` around a panel.

## Shape, type and elevation

- **Radius:** `--radius` is `0.5rem`. `rounded-xs` (2px) bars and swatches, `rounded-sm` tags and segments, `rounded-md` controls and messages, `rounded-lg` windows and dialogs. `rounded-full` is for round things only: dots, radio marks, the switch knob, progress bars and spinners. No pills.
- **Icons:** sized by class from one scale, so they grow with the reader's text size: `size-3` in small print, `size-3.5` beside `text-sm`, `size-4` beside body text and in buttons, `size-5` in a dialog title or a panel head, `size-6` alone. Never a pixel `size={16}` prop and never an `h-4 w-4` pair. `tests/ui-rules.test.ts` holds it; brand marks (`GoogleMark`, `Logo`) keep their own size.
- **Shadow:** only what floats has one (`shadow-card` on menus, dialogs, popovers, toasts). Resting surfaces have none.
- **Fonts:** Recursive (SIL OFL 1.1, `src/app/fonts/`) for text: `font-sans` is the proportional cut, `font-note` the casual one (Trace). `font-mono` is JetBrains Mono (SIL OFL 1.1) for code, the terminal, the editor and program values, at weight 500: a tall x-height, and I, l, 1, O and 0 that cannot be confused. Its ligatures are cut from the file, because a learner must see the characters they type. Self-hosted through `next/font/local`, Latin subsets, only the weights used. Figures in the interface are `font-sans tabular-nums`, not mono. `font-code` is Fira Code, used only by the code-anatomy activity ("Your first line of Python"). No page loads more than four font files.
- **Headings:** sentence case. `h1` to `h4` balance their lines. Page headings come from `PageHero` (`h1`) and `SectionHead`.
- **Text and space:** [Type](#type) and [Space](#space).
- **Copy.** Say what a control does with the same word through its whole flow ("Send reply" leads to "Reply sent."). No arrows in link or button text, no middle dots between facts, no exclamation marks in status messages. An empty state says what will appear and gives the one action that fills it.
- **Font size control:** `html` font size is `100% × --font-scale` (the learner's A−/A+ setting, applied before first paint). The header, mobile drawer and dropdown menus divide it back out, so navigation stays at 16px while content scales. Anything positioned under the header uses `--nav-h` (`top-(--nav-h)`), not `top-14`, because the header does not grow with the setting.

## Type

`src/app/system.css` is the only place a text size is decided. **Home is the source** (owner, 2026-12-01): its sizes, line heights and gaps are the scale, and every other page picks from them. Home, the header and footer and the parts Home shares (listed in `tests/ui-rules.test.ts`) stand as they were drawn and are changed only with the owner; raw `text-lg`, `leading-relaxed` and the like exist for them alone.

| Role | 1366px | 390px | Use for |
|---|---|---|---|
| `text-hero`, `text-display`, `text-close` | 102, 127, 89 | 46, 46, 40 | Home only: hero, signed-in title, closing line |
| `text-headline` | 64 | 34 | A band of Home; the `h1` of Courses and a course; the line beside a gate |
| `text-page` | 48 | 32 | The `h1` of every other page; a course on its colour |
| `text-title` | 32 | 24 | `h2`: a section |
| `text-subtitle` | 24 | 19 | `h3`: a part of a section, a panel, a question |
| `text-item` | 18 | 18 | The name of a thing in a list, a row or a card |
| `text-figure` | 24 | 24 | A number read as a figure |
| `text-lede` | 20 | 17 | The sentence under a display or a headline |
| `text-base` | 16 | 16 | Text that is read (line 1.625, as Home's) and controls |
| `text-sm`, `text-xs`, `text-code` | 14, 14, 14 | 14, 14, 14 | Metadata, status words, code. The floor: nothing that is read is smaller |

- **Weight:** a title brings its own. Outside titles there are two steps of emphasis: `font-medium` for labels and controls, `font-semibold` for what is stressed. Never `font-bold`.
- **Line height and tracking** belong to the role.
- **14px is the floor** (owner, 2026-12-21). `text-xs` and code are 14px on every screen. Descriptions, help and notes that a reader reads are `text-base`; 14px is for metadata and a short hint under a field. Home's own 11 and 12px sizes serve its search typewriter alone. `tests/ui-rules.test.ts` holds the floor.
- **Off the scale is a fault.** `text-lg`, `text-2xl`, `leading-relaxed` and `tracking-tight` outside Home and the shell fail `tests/ui-rules.test.ts`.
- **Choosing:** ask what the text is, not how large it should look. If two things on a page have the same job they have the same role; if one must stand out, it has another job.

## Space

Two ranges, and the line between them is the edge of a component.

| Range | Steps | Use for |
|---|---|---|
| Inside a component | `0.5`, `1`, `1.5`, `2`, `3`, `4` (2 to 16px) | Icon to label, label to field, field to field, lines of a card, a row's padding |
| Between things | the named steps below | Everything else. Never a number |

| Step | 1366px | 390px | Use for |
|---|---|---|---|
| `panel` | 20 | 16 | Inside a window, a panel, a callout |
| `block` | 24 | 20 | A section's heading to its content, and the blocks of a section. The large panel of a page (`p-block`) |
| `group` | 32 | 28 | The groups of a section, and the page head to the page |
| `section` | 56 | 40 | The sections of a page (`page-stack`) |
| `band` | 144 | 80 | Above and below a band of a browse page (`section-y`) |
| `column` | 32 | 32 | Between two columns of text: the gap of the frame |
| `affix` | 36 | 36 | Room in a field for the icon or button that stands in it |

Every utility takes them: `space-y-section`, `gap-y-group`, `p-panel`, `gap-x-column`. They are the gaps Home is drawn with. Each is at least 1.2 times the one before it, so what belongs together is always visibly closer than what does not.

| Where | Space |
|---|---|
| Heading to the sentence under it | 12 under an `h2`, 4 under an `h3`, without a class |
| A rule to the text under it | 16 in a card with a title, 12 in a row |
| Section to section | `page-stack` on the root, nothing on the sections |
| A notice, a note or a filter that belongs to what is above it | `stack-near` |
| A row of filters above what it filters | `stack-lead` |
| Two columns of text | `gap-x-column`. A gap of 8 or 12 between columns of words reads as one broken column |

**Too crowded or too empty** is one of three faults: two things with the same job and different steps, a number where a step belongs, or a container with a space of its own inside a stack that already has one. Fix the fault, not the pixel.

## Themes

The theme is a cookie (`MahadiLabs_theme`, see `src/lib/theme.ts`), read on the server so `<html class="dark">` is correct in the first byte with no flash. Dark is the default. Tailwind's `dark:` variant is bound to `.dark` (`@custom-variant dark`). Colour never needs a `dark:` pair: every token changes with the theme. `dark:` is for non-colour differences only.

## Components

Pages import from `@/components/ui` (the kit), not from `@/components/ui/button` and friends, for the names the kit covers. The kit maps the app's meaning to shadcn variants in one place:

| Kit prop | Values | Notes |
|---|---|---|
| `Button variant` | `primary`, `secondary`, `outline`, `ghost`, `danger`, `danger-outline`, `warn`, `link`, `inverse`, `inverse-outline` | The last two are for a `field` only. `press` is built in. `buttonClass()` gives the same look to an `<a>` or `<label>` |
| `Button size` | `xs`, `sm`, `md`, `lg`, `icon`, `icon-xs`, `icon-sm`, `icon-lg` | Icon buttons grow to 44px on touch screens |
| `Badge tone` | `neutral`, `primary`, `good`, `warn`, `bad`, `info`, `highlight` | Tones are grading meaning, not decoration; `info` is a third category and `highlight` a second emphasis (gate G2) |
| `Card` |, | Padding `p-panel`, one border, no shadow. For windows (Trace), and for the items of a hub or gallery (gate G3), where a fine pointer may show `hover:border-primary-border` |
| `EmptyState` | `title`, `body`, `action` | A `scope`, not a dashed box |
| `Progress` | `value`, `label` | Server-rendered, no JavaScript (the course page draws one per module) |
| `Button pending` | `true` while its action runs | Disables the button, sets `aria-busy`, puts a `Spinner` in place of its icon. Never draw a spinner of your own |
| `Spinner` | `className` for its size | The one loading mark (`LoaderCircle`, `animate-spin`), `size-4` by default |
| `Callout` | `tone`, `title`, `icon`, `role` (`status` or `alert`) | A message in the flow of a page or a form: tint, border, `rounded-md`, `px-3 py-2`. Use it, never a hand-made tinted box |
| `Input`, `Textarea`, `Field` | `Field error` | `inputClass` and `textareaClass` style a native field the same way. `error` shows the message under the field and sets `aria-invalid` and `aria-describedby` on it |
| `ConfirmModal` (`src/components/confirm-modal.tsx`) | `tone`, `icon`, `children`, `confirmDisabled`, `pending` or `closeOnConfirm` | The one confirm dialog, for learners and the admin area |

Dialogs, dropdown menus, popovers, tooltips, toasts and skeletons come from `src/components/ui/` directly. Their open and close animations are keyed on `data-slot` and `data-state` in `globals.css`, so every dialog and menu moves the same way.

## Effects catalog

Named classes in `globals.css`. Reuse these instead of writing new keyframes. Every class here is used; delete a class when its last user goes.

| Class | Effect |
|---|---|
| `page-enter` | Page change rise (`src/app/template.tsx`) and the page grid |
| `slide-up`, `pop-in` | A panel or a verdict arriving: a short rise, no bounce |
| `row-sweep`, `heatmap-pop` | Data displays |
| `nav-scroll-hide`, `shell-link`, `shell-container` | Header and footer (see Shell) |
| `tool-dock`, `dock-button`, `dock-label` | Text size, notes (signed in only), feedback and back to top: a quiet column at the edge on wide screens, a row at the end of the page on narrow ones |
| `flashcard-perspective`, `flashcard-face-in` | Flashcard flip |
| `code-window` (+ `code-line`, `data-mark="bug"\|"focus"\|"now"`) | Code window: numbered, highlighted lines (`src/components/run-it`) |
| `trace-value` | What a line did, beside it, in the code window and the Home trace |
| `lesson-jump`, `reader-rail`, `rail-link` | The lesson section bar and the reader's left rail |
| `digit-roll` | One character rolls to the next (the Home Fix it demo) |
| `tabs`, `tab`, `segmented` | Choices shown at once: links between views, and pressed buttons inside one |
| `data-table` (+ `row-head`, `data-dense`) | Dense ruled table; the `row-head` column stays in view while the rest scrolls. Wrap it in `overflow-x-auto`, and give the wrapper `role="region" tabIndex={0}` and a name when no cell holds a control |
| `mm-draw`, `mm-enter` | The minimap draws its lines, on scroll or once on load |
| `text-link`, `text-link-quiet`, `row-link`, `go-mark`, `guide-link`, `link-out` | What can be pressed, and how it answers (Links) |
| `rise`, `rise-block`, `page-head` | Entrances, once on load: a title line by line, a title as a block, a page head whose rule the pointer rides. `PageHero` carries `page-head`; its title and what follows arrive in `--motion-base` from 72% opacity (`arrive-soft`, gate G4), so a heading never looks dimmed |
| `hero-run`, `hero-stage`, `hero-sheet`, `lesson-field` | Home hero: the field (plain WebGL) holds still while the next sheet slides over it |
| `lesson-lines`, `ll-line` | Signed-in Home hero: the three courses as larger minimap lines with a running crest; a mouse names a lesson line and opens it (`LessonLines`) || `story` (+ `story-stage`, `story-step`, `story-show`) | The pinned program on Home (`LessonLoop`) |
| `sheets`, `sheet`, `sheet-in`, `sheet-row` | Course sheets that stack (Home, courses); a row fills from the left when pointed at |
| `caret`, `typed-text` | Typing: letters hold their place and appear in order (`TypedText`). The caret is gone under reduced or paused motion |
| `word-rotor` (+ `word-in`, `word-out`) | One headline word turns over, the old rising out as the new rises in (`RotatingHeadline` on Home). Reduced, paused or held motion keeps the headline as written |
| `wrf` (+ `wrf-stage`, `wrf-window`, `wrf-steps`) | The scroll-typed program on Home (`WriteRunFix`) |
| `framed` | Content edges of a Home section as hairlines |
| `statement`, `statement-words` | A sentence revealed word by word out of a blur as it scrolls in; at rest it is simply there || `signed` | The certificate name is written as it arrives |
| `flood` (+ `flood-stage`, `flood-layer`, `flood-over`) | The wedge grows until it is the screen |
| `scroll-cue` | A shade on the side of a row or table that goes on past its edge |
| `bench-fit`, `quiz-page` | A bench that is one screen; a quiz whose head steps aside while it runs and on its result |
| `page-guide`, `next-band`, `wordmark`, `run-line` | The way through: a bar that names every section of Home, the next page above the footer (`src/lib/flow.ts`: a course leads to its own Labs, a module to its own cheat sheet; gate G4 added Projects, Interview questions, Teachers, Classes, Flashcards, Review and About), the name at the end, how far the page has been read |
| `page-center` | Vertically centered sparse pages (errors, admin denied) |

`prefers-reduced-motion: reduce` and paused motion shorten every animation to near zero, remove every transition and stop the cursors blinking. A new animation needs nothing extra to respect it.

## Motion

Run it motion is crisp and quick: presses and state changes are short, things arriving and lines being drawn settle. New motion uses these tokens and primitives, nothing else.

| Token | Value | Use for |
|---|---|---|
| `--motion-press` | 120ms | A press (`press`) |
| `--motion-quick` | 180ms | Hover, colour and small state changes |
| `--motion-base` | 260ms | Elements entering, layout changes |
| `--motion-slow` | 420ms | Reveal, ripple ink |
| `--motion-draw` | 600ms | Drawn ticks and seals; a Counter runs twice this |
| `--motion-enter` | 900ms | A page or scene entrance, once |
| `--motion-rise` | 0.75rem | How far a Reveal rises |
| `--motion-press-scale` | 0.96 | How far a press shrinks |
| `ease-crisp` (`--ease-crisp`) | `cubic-bezier(0.2, 0.7, 0.2, 1)` | Presses and state changes |
| `ease-settle` (`--ease-settle`) | `cubic-bezier(0.16, 1, 0.3, 1)` | Arrivals and drawing |
| `ease-exit` (`--ease-exit`) | `cubic-bezier(0.4, 0, 1, 1)` | A menu or dialog closing |

In Tailwind write `duration-(--motion-quick) ease-crisp`. No other duration (`duration-200`), no `ease-in`, `ease-out` or `ease-linear` and no `transition-all`; a style sheet `transition` reads the tokens too. `tests/ui-rules.test.ts` fails otherwise. The header's hide-on-scroll slide keeps its own timing (Home's shell).

### Layers

What sits above the page takes its z-index from the `--layer-*` variables in `globals.css`, written `z-(--layer-overlay)` in a class: `raised` 10, `sticky` 30, `dock` 40, `tabs` 45, `overlay` 50 (header, menus, popovers, dialogs, drawers, toasts), `line` 51, `tooltip` 60, `fullscreen` 100, `skip` 110, `progress` 120. A small z-index inside one component's own stacking context stays a number under 10. `tests/ui-rules.test.ts` refuses `z-50`, `z-[60]` and a style sheet z-index of 10 or more. `src/components/motion/tokens.ts` mirrors the values for scripts; `tests/motion-primitives.test.tsx` keeps them equal.

**Rest state.** Under `prefers-reduced-motion: reduce`, and when the page sets `<html data-motion="off">` (the footer's "Pause motion" control, see Shell), every motion token collapses to zero, so each effect lands in its end state at once and every interaction still works. Pointer effects run only on a fine pointer that can hover. The server HTML always holds the final content.

**Primitives** (`src/components/motion`, no library):

| Primitive | What it does | Cost |
|---|---|---|
| `press` utility | Scales to `--motion-press-scale` while pressed; built into every kit button | CSS |
| `ViewTransition` (React) | A course or module title travels from the list to its own page (`course-title-<id>`, `module-title-<id>`, `share="auto"`); off when motion is reduced or paused | none |
| `CheckDraw` | A tick that draws itself when `checked` turns true (Lab tests, saved steps); decorative | CSS |
| `useRipple` | Ink from the press point of a `relative overflow-hidden` control | CSS plus 0.4 KB |
| `Counter` | Counts up to its value once on screen; screen readers and the server get the final value | 0.6 KB |
| `Reveal` | Rises in once when scrolled to; only content still below the fold at hydration is hidden | 0.4 KB, no Motion |
| `Magnetic` | Wraps a control so it leans toward a fine pointer and settles back | 0.4 KB |
Browse pages (`isBrowsePage` in `src/lib/flow.ts`) scroll with inertia for a wheel (`SmoothScroll`, Lenis, loaded only where it runs, frames only while the page is being scrolled), and Home's signed-out hero loads its WebGL scene after first paint (`LessonField`). Scroll scenes are CSS scroll-driven animation plus `useScrollFrame`, which samples once a frame and writes attributes or custom properties, so scrolling never re-renders React. GSAP is not used. Reading, coding, assessments and admin have no scroll motion at all, and one WebGL context is the most any page holds.

## Speed

Every page is rendered on demand, so its speed is what it downloads, what it does while it rests, and what it does on a scroll. The figures behind each rule are in [TASTE_AUDIT.md](TASTE_AUDIT.md).

| Rule | How | Why |
|---|---|---|
| A prefetch is an intent | `@/components/link`: the mouse rests 70ms, a touch, or focus | A link in view used to cost two requests and a server render each: 163 requests on the Reference index |
| What is not used is not loaded | `OnIntent` around a menu, popover or dialog; `import()` inside the handler for anything rarer | Menus, positioning and form code were a third of every page's script |
| A control loaded on demand looks the same before and after | One trigger component for both (`menu-triggers`, `dock-triggers`) | The swap cannot be seen and keeps focus |
| Editors are built near the screen, one at a time, in idle moments | `buildWhenNear` (`src/lib/editor-queue.ts`), `.code-still` until then | Twenty editors built in one task froze a lesson for 1.7 s |
| Long pages hydrate in slices | A `Suspense` boundary a section (`LessonSection`) | The page answers input between two sections |
| Read first, then write | `useScrollFrame`: the callback reads layout and returns its writes; nothing off screen works | Four handlers each laid the page out again, every frame |
| A scroll value lives on the element that uses it | `@property` with `inherits: false`, set on that element | An inherited one restyles everything inside |
| The subject of `:has()` is the thing that changes | `#navigation:has(~ main [data-top-field])` | `body:has()` restyled the page and was 40% of Home's style time |
| A page at rest asks for no frames | Lenis wakes on the wheel and sleeps; the hero draws 30 frames a second when nothing is being touched, none off screen, and one still frame where no GPU draws it | Every browse page ran 60 frames a second for nothing |
| Every function is a server file or a small one | Rule 14; split a constant from its schema | `zod` was on every page for one subtraction |
| Plain text costs no element | Tokenizers merge neighbours and leave unclassed text bare; static markup uses one `dangerouslySetInnerHTML` string of escaped tokens | Lesson pages lost a third of their nodes |
| Reads run together | `Promise.all` for queries that do not need each other | A page waits for its slowest query, not for all of them |

**Budgets** (`script/ui-audit.mjs`, Chrome with the CPU slowed four times, this machine): longest task 500 ms, blocking time 800 ms, layout shift 0.05, 45 frames a second while scrolling, 6% CPU at rest (35% on Home while its scene plays), 70 requests at load, 290 KB of script (420 KB where an editor or chart is).

**Accepted weight.** CodeMirror (106 KB) is the vendored, hash-checked upstream file and is not minified here. Fira Code (18 KB) loads only with the code-anatomy activity.

## Definition of done

A change to a page is finished when all of these hold. Record executed results in [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

1. `pnpm typecheck`, `pnpm lint --max-warnings=0`, and `pnpm test tests/theme-tokens.test.ts tests/ui-rules.test.ts tests/accessibility-tokens.test.ts`.
2. `pnpm audit:ui:serve` in one terminal, then `pnpm audit:ui <the pages you changed>` in another: speed budgets, axe, nothing past the edge at 1366, 768, 390 and 320, heading order by size, 44px targets. No page may print FAIL that did not before.
3. The page looked at in both themes, at 1366x610 (the owner's screen) and 390x844, at rest, hovered, focused by keyboard, and with motion reduced.
4. For a browse page, the taste skill's gate ([Taste gate](#taste-gate)).

## Taste gate

The `design-taste-frontend` skill (2.5.1) supplies the method and four checkers. They need Chrome and a running build (`pnpm audit:ui:serve`), and are run from a scratch folder so nothing of theirs lands in the repository:

```bash
SK=<skill folder>; mkdir scratch-taste && cd scratch-taste
node "$SK/scripts/gate.mjs" --start --new http://127.0.0.1:3310/ --kind software --category "Python courses" --primary "Start module 1"
node "$SK/scripts/gate.mjs" http://127.0.0.1:3310/
node "$SK/scripts/perf.mjs" http://127.0.0.1:3310/ --profile .taste-skill/chrome-perf
node "$SK/scripts/consistency.mjs" http://127.0.0.1:3310/lab --quick --widths 1440,390 --page software --profile .taste-skill/chrome-all --no-rhythm --no-tiles
```

The gate fingerprints local source, so from a scratch folder it calls a rebuilt page unchanged and repeats its last answer: pass `--start --new` after every rebuild. Outside the marketing page use `consistency.mjs` with `--no-rhythm --no-tiles`: one section a screen is a rule for landing pages, not for a lesson or a ledger.

**Where PyLabs differs on purpose.** The owner's brief and Trace win over the skill's house rules here, so these findings are expected on Home and are not work to do:

| Finding | Why it stays |
|---|---|
| `pinned`, `scroll-linked`, `moment-none` | The scenes the owner asked for are our own, not the skill's kit |
| `hero-screen`, `section-height`, `one-section`, `one-heading`, `container`, `copy-actions` | The checker reads `main > section`; our sections sit in the page grid, so it sees one section |
| `container-edges` with 73px and 88px | It counts the 15px scrollbar gutter as margin |
| `contrast` over "a effect", `text-contrast` on the flood | Measured over the canvas, or before the field has covered the ground |
| `copy-headings` | Headings name the step a learner takes |
| `button-styles` | The kit has a solid, an outline, a ghost and the two field variants |
| `nav-covers` | The section bar floats by design; with the keyboard it steps aside |
| `focus-ring` on `.outline-none` | Every use carries a ring of its own in the same class list |
| `field-label` on the header search | A search field in a header is named by its icon, placeholder and `aria-label` |
| `nesting` in the story | The stage is a ground a real component stands on |
| `phone-number`, `copy-slop-word` "Robust Code", `placeholder` | The owner's support link, a module's published name, a specimen certificate |

Anything else it finds is a fault.

## Links

One rule a reader learns once and can then predict every press. A new control follows it or is a bug.

| What it is | How it looks at rest | Class |
|---|---|---|
| Text that is a link, in the content | Green (`primary-text`) and underlined at 60%; the underline turns solid and 2px on hover and on keyboard focus | `text-link`. It takes the size and weight of the text around it. Lesson text (`.prose-lesson a`) and the kit's `link` button use it |
| Text that is a link, in a list that is already navigation: the footer, a breadcrumb trail, a line of facts | Grey and underlined; foreground on hover and focus | `text-link-quiet` |
| A link on a coloured field | The field's ink, underlined | Nothing to add: `field` sets `--link-ink` |
| A whole row that opens something | Ends in a chevron; its title is not underlined | `row-link`, `.line > .line-hit`, `sheet-row`. A row that goes back starts with one: `data-dir="back"`. A row that leaves PyLabs ends in the `ExternalLink` arrow instead |
| A press that stays on the page, or a link set as a button | A ground or a border | `Button` or `ButtonLink` in any variant but `ghost`; `ghost` only with an icon, inside a toolbar. Beside outline buttons a link is an outline button too |
| A filter or tab | On a rule, the chosen one underlined | `tab`, `segmented` |
| You are here, or do this next | The wedge | `Pointer`. It is never the mark of a press, so rows do not grow one on hover |
| How a feature works | Green and underlined, with the Guide's compass | `GuideLink`, one line under a page head (`head-more`) |

A class list never adds a colour (`text-foreground`, `text-primary-text`) or an underline (`underline`, `underline-offset-*`, `decoration-*`) to a link: the two link classes bring their own, so every link on every page looks and answers the same. `tests/ui-rules.test.ts` (links) holds it.

**Hover and keyboard focus answer alike**, each on the motion tokens, so reduced or paused motion lands it at once: a text link's underline turns solid and 2px (link text inside a larger link, such as the footer's maker line, answers with the link around it), a row's chevron steps forward, a button presses, the wedge in a press leans the way it goes, the Guide's compass swings its needle to north (`guide-link`, which `GuideLink` carries), and the arrow of a link that leaves PyLabs lifts out of the page (`link-out` on the `ExternalLink` icon). Nothing lifts, grows a shadow or changes size, and a page at rest moves nothing.

- **Nothing inert looks pressable.** A status is a glyph, not an empty box (which reads as a checkbox) and not a filled block with a short word in it. A picture of a Run button is a real Run button or is not drawn.
- **A label says where it goes.** Two links on a page with the same words go to the same place; when the sight of the row tells them apart, the name in `sr-only` does it for everyone else ("Start quiz: for loops").
- **Signing in comes back.** Every "Sign in" inside a page carries `?next=` with that page.
- **A control that cannot act is not a control.** Signed out, the playground's file name is text.
- **New tab** is written in `sr-only` (" (opens in a new tab)") and shown by the `ExternalLink` arrow with `link-out`.
- **Icon-only tools** say their name on hover and focus (`NavTooltip`, `dock-label`).

## Page blocks

Shared by every page (`src/components/run-it/`, server components):

- `PageHero`: the head of a page on the page ground, closed by one rule: `crumbs`, an optional `eyebrow` (a plain line, only when it says something the title does not), the `h1`, a lede, one line of `facts`, actions and an optional `panel` beside it from `lg` ([Frame and page head](#frame-and-page-head)). `FactList`: two or three figures for the panel. `PageHeroSkeleton`, `RowsSkeleton` and `StatStripSkeleton` hold its place in `loading.tsx`.
- `SectionHead`: a heading with an `id` for `aria-labelledby`, one lede, an optional action. `size` `xl` is a band (headline), `lg` a section (title), `md` a panel (subtitle).
- `StatStrip`: figures between two rules, in reading order.
- `CodeWindow`: a file name, a status, numbered lines highlighted with the editor's `.cm-*` classes, an optional output well and footer. Lines may be marked `bug`, `focus` or `now` and carry a `values` remark. Static, so it never moves the editor rule.
- `ExamBrief`: the exam head (module, final, placement): facts and an optional "before you start" list. Display only; the server still decides.
- `Minimap`, `Pointer`, `PrevNext`: Trace parts (above).
- Reader pages: legal pages share `src/components/legal.tsx` (the policy copy stays in the pages); lesson blocks are in `src/components/lesson/`. The lesson section bar keeps no bottom line (owner review).
- Gates: `page-gate` puts the form beside a field (`src/components/auth-aside.tsx`), with the form first in the DOM so its `h1` leads.
- Admin: `adminDenied()` (`src/components/admin/admin-denied.tsx`) is what a signed-in learner sees on any console page. Every page starts with `Crumbs` (the first link carries `link-admin`) and a compact `PageHero`; rows are `data-table`, choices are `segmented`.
- XP (`src/components/xp/`): `LevelMeter` on the XP page and dashboard, `SeasonBadges` (icon and words name the tier, never colour alone). The "+N XP" toast and the level-up card arrive with `pop-in`; one polite live region stays mounted.

Home's client demos live in `src/components/home/`: `TraceDemo` (under the hero: a program stepped one line at a time, worked out from the language rules with no interpreter), `LessonLoop` (the pinned scroll story; a plain list on phones, without JavaScript and with paused motion), `FixItPlay`, `OrderLinesDemo`. Each server-renders a readable state, moves on its own once, and rests under reduced or paused motion. `TraceDemo` writes its program first (about ten seconds, `writeKeys`) and then walks it: "Skip typing" and every other press stop it at once.

## Shell

The R3 shell, in the Run it direction (`src/components/shell/`).

- **One list of places.** `nav-items.ts` holds every destination as plain data (the icon is a name, mapped in `nav-icon.tsx`), so the server header can pass items to client islands. Top level: Courses, Lab, Quiz, Leaderboard, Playground. "More": Reference, Cheat sheets, Review, Flashcards. Profile: Dashboard, XP and level, Certificates, Account, Files, then Your notes, Achievements and (for the administrator) Admin console.
- **Gliding pointer.** `NavGlide` holds one pointer for the primary nav. It follows the mouse and the keyboard and returns to the current section; the links' own pointers stand until it is live. `NavGround` tells the header when a field has scrolled out from under it.
- **Header.** `SiteHeader` is a server component on the page ground (`nav-glass` is opaque) that hides while reading (`nav-scroll-hide`). The current section carries the pointer and `aria-current="page"`. Below `lg` the top level and More move into a full-sheet mobile menu (a native `details`), which also carries the profile pages when signed in. Search is a field at `md` and from `xl`, an icon at `lg`.
- **Footer.** `SiteFooter`: wordmark and one line, the top-level sections, Docs and certificate lookup, then a legal row with the version, "Pause motion" and the maker link. In full on every page (`FooterFrame`).
- **Pause motion.** A button with a constant label and `aria-pressed`. It sets `<html data-motion="off">` and a `pylabs_motion=off` cookie; the root layout reads the cookie, so the first byte already rests and no inline script is needed. Paused, every motion token is zero, the header stops hiding, smooth scrolling stops, and drawn ticks land on their end states.
- **Layout grid.** `shell-container` and the page grid share one content edge (`--shell-max` 86rem, `--gutter` from 1rem to 3rem).
- **Page transition.** `src/app/template.tsx` wraps each page in `page-enter`: a short rise from 40% opacity with the motion tokens, no fill mode (nothing is left on the wrapper, so `position: fixed` inside a page keeps the viewport) and never from zero opacity (first paint still counts for LCP). Reduced or paused motion makes it instant. The template remounts per top-level section, so moving between two lessons does not replay it.

## Accessibility baseline

- Focus: every focusable element, including text fields, shows a 2px `--primary` outline on `:focus-visible`. The rule is unlayered at the end of `globals.css`, so `outline-none` in a component cannot remove it. Menu items and the code editor draw it inset.
- Phone width: every route fits a 360px screen. A `grid` without `grid-cols-*` gets one shrinkable column and `pre` scrolls sideways, both from `@layer base`, so a long title or code line cannot widen the page.
- Touch: icon-only kit buttons have a 44px minimum hit area on coarse pointers.
- Automated checks: `pnpm test:a11y` runs axe (WCAG 2.2 AA rules) on every route in `tests/verification/routes.ts` in both themes, desktop and phone, plus the dashboard and playground journeys. The R7 passes add `pnpm test:keyboard`, `pnpm test:motion`, `pnpm test:mobile` and `pnpm test:lighthouse` (ACCESSIBILITY_REPORT.md, R7). A new page goes into the route inventory so every pass sees it. That is automated evidence only, not an assistive-technology audit.
- Phase 4 closed the earlier gaps (light-mode contrast, focus rings on custom controls, a formal type scale). Text over gradients and images is outside what axe can measure; check it by eye.

## Changing styles safely

1. Before the change, on unchanged code: `pnpm test:visual:update` (records full-page screenshots of every route, both themes, desktop and phone).
2. Run `pnpm test:visual` once more without changing anything. It must pass; if a page fails here, it has content that moves on its own and needs a mask in `tests/visual/pages.spec.ts`.
3. Make the change, then `pnpm test:visual`. A change meant to look the same must pass with zero differing pixels. Failures leave expected/actual/diff images in `test-results/`.

The route list is `tests/verification/routes.ts`, shared with the R7 passes. The spec already holds what moves still: a seeded `Math.random`, a paused clock, masked `time` elements at a fixed width, hidden canvases and a wait for streamed Suspense sections to resolve (the last two not yet verified).

Baselines live in `.visual-baseline/` (not committed): they depend on the machine, fonts and browser build, so they are only valid on the machine that recorded them.

## Known debt

- The 2026-10-10 token migration converted pages mechanically. Hues that merged into one family (red/rose, violet/purple, sky/blue/indigo) can no longer tell two things apart in a lesson, and only a sample of pages was checked by eye.
- Two `font-mono` spots keep a family colour on purpose: the playground's stdin field (the learner's own input) and the quiz's visible-space marker (a marker, not code).
- Existing pages use type, spacing, radius and shadow values outside the documented scales (for example `rounded-3xl`, spacing step 3.5, `font-extrabold`). Merging them moves pixels and needs a screenshot pass.
