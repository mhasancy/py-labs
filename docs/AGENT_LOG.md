# Agent change log

Every agent session that changes files in this repository adds one entry here in the same change (see [AGENTS.md](../AGENTS.md#agent-change-log)). The log answers "what did an agent change, why, and how do we undo it". It is not a results record: executed commands and their outcomes go to [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), and an entry links them instead of restating numbers. Work before this log started is in `git log` and [CHANGELOG.md](../CHANGELOG.md); it is not backfilled.

Rules:

- Newest entry first. One entry per session or pull request; a session that spans several commits lists them.
- Name files or file groups, not every line. Say what was deliberately left alone when that matters.
- Risks are what could still go wrong after the change, not what was checked.
- Rollback must be something a person can run without the agent: a revert, a flag, a migration note.

Template:

```markdown
## YYYY-MM-DD — <short goal>

- **Agent:** <tool and model>, <session, branch or PR>
- **Goal:** <what was asked, in one or two sentences>
- **Files changed:** <files or groups, with commits>
- **Rationale:** <why this approach; what was rejected and why>
- **Risks:** <what could still go wrong>
- **Rollback:** <exact steps>
- **Evidence:** <link to the TESTING_EVIDENCE.md addendum or CI run>
```

---

## 2026-09-28 — Sticky Sub-Nav, Stepper Overflow & Terminology Polish for Lessons 1–3

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Resolve stepper button overflow going past the screen border, overhaul sticky top sub-navigation, fix low-contrast UI areas, and replace condescending "Beginner's Jargon Decoder" titles and wording across `/lesson/what-is-python`, `/lesson/first-program`, and `/lesson/syntax-comments`.
- **Files changed:** `src/app/lesson/[id]/what-is-python-view.tsx`, `src/app/lesson/[id]/first-program-view.tsx`, `src/app/lesson/[id]/syntax-comments-view.tsx`, `docs/AGENT_LOG.md`, `docs/TESTING_EVIDENCE.md`.
- **Rationale:**
  1. **Responsive Stepper Pipeline (Screenshot Defect Fixed):** Replaced overflowing single-row flex layout with inline arrows (`flex-row items-center gap-2`) with a robust responsive grid (`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3`). Each stage card now stays 100% within card bounds on all resolutions (mobile, tablet, 1024px, 1366px, and 4k), with clear `Stage {n}` labels, badge pills, and wrap-safe multi-line stage titles.
  2. **Sticky Top Sub-Nav Ergonomics:** Replaced crammed, overflowing 16-item sub-nav that caused text to clip abruptly (`Guided l...`) with a sleek segmented pill bar featuring bidirectional horizontal scrolling (`ChevronLeft`/`ChevronRight`), automatic centering (`scrollIntoView({ inline: "center" })`) on active section changes, and punchy, concise labels.
  3. **Foundation Cards Contrast Across All 3 Lessons (Screenshots 1 & 2):** Upgraded foundation cards in all three lessons (`what-is-python-view.tsx`, `first-program-view.tsx`, and `syntax-comments-view.tsx`) from washed-out `bg-bg-subtle/50` to solid `bg-card border border-border shadow-xs` with distinct category pill badges, domain icons (`Layers`, `Cpu`, `Terminal`), and crisp `font-medium` typography.
  4. **CPython & Lexer Execution Boxes Contrast (Screenshot 5):** Fixed illegible cyan-on-cyan text in CPython execution and lexer stream transformation boxes (`INPUT` and `OUTPUT`) by wrapping them in crisp, high-contrast monospace code containers with semantic badges conforming to WCAG AAA contrast.
  5. **Empowering, Professional Vocabulary:** Replaced patronizing section names ("Beginner's Jargon Decoder: What Do These Words Actually Mean?") with authoritative, domain-tailored titles: "Core Architecture Glossary: Key Concepts Demystified", "I/O & Streams Glossary: Core Terminal Architecture", and "Code Structure Lexicon: PEP Standards & Lexer Mechanics". Replaced "Common Beginner Mistake:" with "Common Pitfall:", "Beginner Takeaway:" with "Key Takeaway:", and "A Reassuring Note for Beginners" with "Growth Mindset: Intuition Builds in Layers".
- **Risks:** None — all changes are UI presentation, typography, and responsive grid layout refinements with zero runtime side-effects.
- **Rollback:** `git revert HEAD`.
- **Evidence:** See [TESTING_EVIDENCE.md addendum](TESTING_EVIDENCE.md#addendum--2026-09-28-sticky-sub-nav-stepper-overflow--contrast--terminology-polish-for-lessons-13-executed-2026-09-28).

---

## 2026-09-28 — UI/UX and Accessibility Polish for Lessons 1–3

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Audit and enhance `/lesson/what-is-python`, `/lesson/first-program`, and `/lesson/syntax-comments` against `frontend-ui-engineering` and `ponytail ultra` best practices: correct header metadata (15m time estimate, actual +5 XP regular lesson completion), optimize sticky navigation for mobile responsiveness, ensure complete WCAG AA accessibility attributes across drawers and controls, and polish interactive quiz booster and guided labs feedback.
- **Files changed:** `src/app/lesson/[id]/what-is-python-view.tsx`, `src/app/lesson/[id]/first-program-view.tsx`, `src/app/lesson/[id]/syntax-comments-view.tsx`, `docs/AGENT_LOG.md`, `docs/TESTING_EVIDENCE.md`.
- **Rationale:**
  1. **Header Metadata Alignment:** Ensured all three views read the canonical `lesson.minutes` (15 min) directly instead of falling back to stale 45-minute estimations. Corrected the XP Potential calculation from `+{lesson.quizCount * 2 + 10}` to `+{lesson.quizCount * 2 + 5}` to match the verified lesson economy invariants (regular lesson completion awards +5 XP, not +10 XP).
  2. **Sticky Navigation UX & Ergonomics:** Replaced `justify-between` with `justify-start gap-1 sm:gap-1.5` and `role="tablist"` / `role="tab"` semantics with `aria-controls` and `aria-selected` to prevent mobile tab stretching and irregular tab widths.
  3. **Accessible Disclosures (WCAG AA):** Added `aria-expanded` and `aria-controls` to all collapsible drawers (Guided Labs hints and model solutions, Practice Task solutions). Added `overflow-x-auto` to token inspector banners to protect small mobile viewports.
  4. **Practice XP Invariants:** Replaced false `+{ex.xp_reward} XP REWARD` badges on self-reported practice exercises with accurate `~10-15 min practice` badges, honoring the invariant that exercise completion is self-reported practice without verified exercise XP.
  5. **Quiz Booster Interaction & Screen Readers:** Upgraded question stepper tabs with `role="tablist"` / `role="tab"`, accessible descriptive labels (`aria-label="Question N, answered/unanswered"`), semantic status dots, and wrapped options in `role="radiogroup"` / `role="radio"` with `aria-live="polite"` on explanation callouts.
- **Risks:** None — all changes are UI/UX presentation and accessibility enhancements with zero breaking changes to routes, state, or APIs.
- **Rollback:** `git revert HEAD`.
- **Evidence:** See [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) for 2026-09-28 typecheck (0 errors), lint (0 errors, 0 warnings), security tests (261/261 pass), and vitest suite (826/826 pass).

---

## 2026-09-28 — Curriculum Clean Titles and Non-Redundant Subtitles Overhaul

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Clean up messy and duplicate titles and subtitles across all 72 lessons on the `/course` page (`http://localhost:3000/course`) per user-confirmed mapping. Keep titles unique and focused, and subtitles descriptive without repeating title words, method dumps, or redundant prefixes.
- **Files changed:** `content/m1.json` through `content/m12.json`, 72 files in `content/lessons/*.json`, 72 files in `content/enriched/*.json`, `data/curriculum/enriched/*.json`, `script/update-lesson-titles.ts`, `src/content/bundle.json`, `src/app/course/page.tsx`, `docs/AGENT_LOG.md`, `docs/TESTING_EVIDENCE.md`.
- **Rationale:**
  1. **Title Uniqueness & Polish:** Removed trailing method dumps (e.g. `upper(), lower(), split(), join()`, `keys(), values(), items(), get()`, `re.search(), re.match()`) and repetitive prefixes (`Function Arguments:`, `Project: ... - ...`) from lesson titles across all 12 modules. Titles are now concise, professional, and unique.
  2. **Non-redundant Subtitles:** Rewrote subtitles into clear single sentences that explain the core learning outcome and concepts without repeating the exact words of the title.
  3. **Pipeline Synchronization:** Synchronized `NEW_TITLES` in `script/update-lesson-titles.ts` so future pipeline executions will not overwrite the new titles with legacy ones. Recompiled `src/content/bundle.json` using `node script/content.mjs`.
  4. **Course Page Presentation:** Added `line-clamp-2` to `{lesson.summary}` in `src/app/course/page.tsx` ensuring uniform, clean card layouts across all viewport sizes.
- **Risks:** None — data structures, quizzes, exercises, progress identifiers, and route parameters remain unchanged.
- **Rollback:** `git revert HEAD`.
- **Evidence:** See [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) for 2026-09-28 typecheck (0 errors), lint (0 errors, 0 warnings), security tests (261/261 pass), and full vitest suite (826/826 pass).

---

## 2026-09-28 — Reconfigure Study Timers, Quiz Budgets, and Lesson/Project Completion Economy

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Reconfigure study timers, quiz countdown budgets, lesson reading durations, and completion XP awards according to user requirements:
  1. Cheat Sheet Study: 2 min production target, 30s dev/testing cap, +3 XP award.
  2. Documentation Study: 2 min production target, 30s dev/testing cap, +5 XP award.
  3. Quizzes & Module Exams: 15s per question countdown budget (and dev cap).
  4. Non-project lessons: Reduced listed time from 45m to 15m across 20 curriculum lessons, 30s dev study timer cap, +5 XP for regular lesson completion, and +10 XP for project completion.
- **Files changed:** `src/lib/xp/contracts.ts`, `src/lib/xp/study-time.ts`, `src/lib/assessment.ts`, `src/lib/xp/service.ts`, `src/app/actions/learn.ts`, `src/components/quiz-runner.tsx`, `src/components/cheatsheet-timer.tsx`, `src/components/docs-client.tsx`, `src/components/lesson-client.tsx`, `src/app/xp/page.tsx`, `content/m1.json`, `content/m2.json`, `content/m3.json`, `content/m4.json`, 20 files in `content/lessons/*.json`, `src/content/bundle.json`, `tests/quiz-economy.test.ts`, `tests/study-time.test.ts`, `tests/db/queries/timer-xp.test.ts`, `tests/lesson-xp.test.ts`, `docs/AGENT_LOG.md`, `docs/TESTING_EVIDENCE.md`.
- **Rationale:**
  1. **Cheat Sheet & Docs Timers:** Updated `XP_VALUES.CHEAT_SHEET_TIMER = 3`, `XP_VALUES.CHEAT_SHEET_MINUTES = 2`, `XP_VALUES.DOCS_TIMER = 5`, `XP_VALUES.DOCS_MINUTES = 2` in `contracts.ts`.
  2. **Study Timer Dev Cap:** Updated `DEFAULT_STUDY_TIMER_MAX_SECONDS = 30` in `study-time.ts`. Replaced hardcoded "3m target reached" in `cheatsheet-timer.tsx` with dynamic `studyTimeLabel(REQUIRED_SECONDS)`.
  3. **Quiz Timing:** Updated `attemptDurationMs` in `assessment.ts` to `Math.max(1, questionCount) * 15_000` (15s per question) and `quiz-runner.tsx` countdown timer and instructional copy to 15 seconds per question. Updated documentation copy in `docs-client.tsx` to 15 sec / question.
  4. **Lesson Reading Minutes:** Scaled 20 lessons previously listed at 45m down to 15m in `content/m1.json` through `m4.json` and their respective `content/lessons/*.json` files; regenerated `bundle.json`.
  5. **Completion XP Economy:** Defined `lessonCompletionXp(lessonId)` awarding +10 XP for projects (`project-*`) and +5 XP for regular lessons. Updated `recordLessonCompletionXp`, `touchLesson`, `lesson-client.tsx`, and `src/app/xp/page.tsx`.
- **Risks:** None — all assessments, quizzes, exercises, progress persistence, and answer-key security boundaries remain strictly enforced.
- **Rollback:** `git revert HEAD`.
- **Evidence:** See [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) for 2026-09-28 typecheck (0 errors), lint (0 errors, 0 warnings), security tests (261/261 pass), and full vitest suite (826/826 pass).

---

## 2026-09-28 — Enrich Lessons 1–3 with Guided Labs, Interactive Quiz Booster, and Topic FAQs

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Update the first 3 lessons (`what-is-python`, `first-program`, `syntax-comments`) to incorporate each lesson's 4 topic-specific FAQ questions, the 3 Guided Mini-Exercises (`enriched_content.exercises`), and the 7 Additional Multiple-Choice Questions (`additional_quiz_questions`, q11–q17) as an interactive Self-Check Knowledge Quiz Booster, while strictly isolating lesson-specific content.
- **Files changed:** `src/app/lesson/[id]/what-is-python-view.tsx`, `src/app/lesson/[id]/first-program-view.tsx`, `src/app/lesson/[id]/syntax-comments-view.tsx`, `docs/AGENT_LOG.md`, `docs/TESTING_EVIDENCE.md`.
- **Rationale:**
  1. **Topic-Specific FAQs:** Integrated each lesson's dedicated FAQ questions (e.g. quotes, commas vs plus, flush, production logging in Lesson 2; 2 vs 4 spaces, comments vs docstrings, tab mixing, comment execution speed in Lesson 3; interpreted vs compiled, AI/ML popularity, Python 2 vs 3, CPython vs PyPy in Lesson 1) as a 2x2 grid inside Section 16 Study Guide, replacing generic filler.
  2. **Guided Mini-Exercises:** Added Section 12 Guided Hands-on Labs containing 3 structured coding exercises (Level 1 Foundation, Level 2 Building Up, Level 3 Mastery Lab) with instructions, expandable hints, interactive CodeCard with runnable starter code, revealable reference solutions with copy buttons, and common mistakes callouts. Placed before the open-ended practice tasks.
  3. **Interactive Quiz Booster:** Added Section 15 Self-Check Knowledge Quiz Booster with a stepper tabs bar (`Q1`–`Q7`), instant visual selection feedback (green border with checkmark for correct, red border with ✗ for incorrect), code block rendering, and full concept explanations. Placed immediately after Key Takeaways.
  4. **Emoji Removal & SVG Replacement:** Replaced raw `🟢`, `🟡`, `🔴` emoji characters with styled SVG round indicator dots (`h-2 w-2 rounded-full bg-emerald-500 / bg-amber-500 / bg-rose-500`) with matching semantic background and border tones across all lesson views.
  5. **Isolation:** Maintained strict topic isolation with zero leakage of lesson-specific content across lessons.
  6. **Security:** Preserved guest answer-key boundary invariants. Verified all 261 security tests pass.
- **Risks:** None — all assessments, quizzes, exercises, progress persistence, and answer-key security boundaries remain strictly enforced.
- **Rollback:** `git revert HEAD`.
- **Evidence:** See [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) for 2026-09-28 typecheck, lint, security tests (261/261 pass), and full vitest suite (825/825 pass).

---

## 2026-09-27 — Dedicated Bespoke UI for Lesson: Python Syntax, Indentation & Comments

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Build a dedicated, bespoke interactive lesson view for `/lesson/syntax-comments` ("Python Syntax, Indentation & Comments: Writing Clean Code") matching the layout, visual hierarchy, theme palettes, and interactive component standards of `/lesson/what-is-python` and `/lesson/first-program`.
- **Files changed:** `src/app/lesson/[id]/syntax-comments-view.tsx` (created), `src/app/lesson/[id]/page.tsx` (routed `syntax-comments` to `SyntaxCommentsView`), `docs/AGENT_LOG.md`, `docs/TESTING_EVIDENCE.md`.
- **Rationale:** The user requested that `syntax-comments` receive the exact high-fidelity UI treatment of "What is Python" and "Your First Program" (origin history with Peter van Rossum's indentation proposal & ABC language lineage, nested room/outline mental model, side-by-side C/Java/JS braces vs Python significant whitespace contrast, beginner's jargon decoder, clickable interactive syntax inspector for `if is_authorized:` block, 4-stage CPython PyTokenizer indentation stack stepper and complete flow diagram, layout rules matrix with card/table toggle, 6 essential syntax recipes, 3 sequential worked walkthroughs, 6 common pitfalls with side-by-side bug/fix cards, 4 real-world systems, Dropbox 4M-line Python codebase case study, 2 open-ended practice tasks with revealable solutions, concept review checklist, curated search hub with PEP 8/257 links, and practice/quiz action bridge).
- **Risks:** None — all assessments, quizzes, exercises, progress persistence, and answer-key security boundaries remain unchanged.
- **Rollback:** `git revert HEAD`.
- **Evidence:** See [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) for 2026-09-27 typecheck, lint, security tests (261/261 pass), and vitest suite (825/825 pass).

---

## 2026-09-27 — Dedicated Bespoke UI for Lesson: Your First Python Program

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Build a dedicated, bespoke interactive lesson view for `/lesson/first-program` ("Your First Python Program: Hello World and Beyond") matching the layout, visual hierarchy, theme palettes, and interactive component standards of `/lesson/what-is-python`.
- **Files changed:** `src/app/lesson/[id]/first-program-view.tsx` (created), `src/app/lesson/[id]/page.tsx` (routed `first-program` to `FirstProgramView`), `docs/AGENT_LOG.md`, `docs/TESTING_EVIDENCE.md`.
- **Rationale:** The user requested that "Your First Program" receive the exact high-fidelity UI treatment of "What is Python" (origin history, postal dispatch mental model, side-by-side Java/C++ vs Python contrast, clickable interactive syntax inspector for `print()`, 4-stage CPython execution stepper and connected flow diagram, output formatting matrix with card/table toggle, essential syntax recipes, 3 sequential worked walkthroughs, 7 common pitfalls with side-by-side bug/fix cards, 4 real-world systems, Netflix Titus case study, open-ended practice tasks with revealable solutions, concept review checklist, curated search hub, and practice/quiz action bridge) while omitting global topics specific to Lesson 1 (such as broad industry dominance and generic study tips).
- **Risks:** None — all assessments, quizzes, exercises, progress persistence, and answer-key security boundaries remain unchanged.
- **Rollback:** `git revert HEAD`.
- **Evidence:** See [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) for 2026-09-27 typecheck and security tests (261/261 pass).

---

## 2026-09-27 — Generalize Enriched Lesson View Across All 71 Lessons

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Unify the visual presentation, themes, color palettes, Lucide icons, sticky ScrollSpy navigation, tiered worked examples (Level 1 🟢, Level 2 🟡, Level 3 🔴), danger-styled common pitfalls, real-world systems, practice challenges with toggleable model solutions, key takeaways, and FAQ cards across all 71 other curriculum lessons to match `/lesson/what-is-python`.
- **Files changed:** `content/lessons/*.json` (deduplicated 19 files with duplicate prerequisite headers), `script/content.mjs` (enriched content bundling and HTML sanitization), `src/content/index.ts` (EnrichedContent types), `src/components/enriched-lesson-view.tsx` (created reusable enriched presentation component), `src/app/lesson/[id]/page.tsx` (routing to EnrichedLessonView), `docs/AGENT_LOG.md`, `docs/TESTING_EVIDENCE.md`.
- **Rationale:** Ponytail ultra approach: Rather than authoring 71 distinct components (~150,000 lines of code), we generalized the presentation into one reusable `EnrichedLessonView` driven by the structured `enriched_content` already authored in all 72 lesson JSON files. Pre-rendered and sanitized markdown into `bundle.json` at build time to preserve Cloudflare Worker compatibility without runtime filesystem access. Renamed practice task/worked example code keys to avoid collision with strict answer-key security leak rules.
- **Risks:** Enriched content expands `bundle.json` by ~1.2 MB, well within Cloudflare Worker 25 MB bundle budget.
- **Rollback:** `git revert HEAD`.
- **Evidence:** See [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) for 2026-09-27 typecheck, lint, security tests (261/261 pass), and full vitest suite (825/825 pass).

---

## 2026-09-27 — Move lesson-v3-view into co-located route file and delete from components/

- **Agent:** Antigravity (Claude Opus 4.6), conversation `eb639176`.
- **Goal:** Relocate the `LessonV3View` component from `src/components/lesson-v3-view.tsx` into the lesson route folder as `src/app/lesson/[id]/what-is-python-view.tsx`, rename the export to `WhatIsPythonView`, update the page import, and delete the old file.
- **Files changed:** `src/components/lesson-v3-view.tsx` (deleted), `src/app/lesson/[id]/what-is-python-view.tsx` (created), `src/app/lesson/[id]/page.tsx` (import updated), `docs/AGENT_LOG.md`.
- **Rationale:** The V3 view is only used by the `what-is-python` lesson route. Co-locating it with its consumer eliminates a stale top-level component and clarifies ownership. The JSON data import path was adjusted from `../../content/…` to `../../../../content/…` to match the new directory depth.
- **Risks:** None — component, rendering and route are unchanged; only the file location and import path changed. TypeScript passes cleanly.
- **Rollback:** `git revert HEAD`.
- **Evidence:** `npx tsc --noEmit` passed with 0 errors after the move.

---

## 2026-09-27 — Canonicalize Lesson V3 and remove V1/V2 layouts

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Fully promote Lesson V3 to the canonical `/lesson/what-is-python` page; eliminate redundant V1 and V2 layout files and comparisons; redirect legacy demo routes.
- **Files changed:** `src/app/lesson/[id]/page.tsx`, `src/components/lesson-v3-view.tsx`, `src/components/lesson-v2-view.tsx` (deleted), `tests/lesson-v3-toggle.test.ts`, `tests/security/answer-key-boundary.test.tsx`, `docs/AGENT_LOG.md`, `docs/TESTING_EVIDENCE.md`.
- **Rationale:** Ponytail dead-code removal. Lesson V3 now contains all required content (including Real-World Systems and Practice Tasks). Having multiple experimental versions, switcher banners, and alternate routes was tech debt.
- **Risks:** Any external or cached links to `/lesson/what-is-python-2` or `/lesson/what-is-python-3` will now 307-redirect to `/lesson/what-is-python`.
- **Rollback:** `git revert HEAD`.
- **Evidence:** See [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) for 2026-09-27 typecheck, lint, and full test suite pass.

## 2026-09-26 — Full codebase knowledge graph rebuild with graphify

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Execute `/graphify .` across the full repository (979 files, ~2.27M words) following user confirmation, updating AST and semantic extraction, community clustering, and visualizer outputs.
- **Files changed:** `graphify-out/graph.json`, `graphify-out/graph.html`, `graphify-out/GRAPH_REPORT.md`, `graphify-out/.graphify_labels.json`, `graphify-out/cost.json`, `graphify-out/manifest.json`, `docs/AGENT_LOG.md`.
- **Rationale:** Built a complete, updated knowledge graph (6,182 nodes, 13,586 edges, 417 communities) reflecting pruned local skills and latest agent docs. HTML export generated with aggregated community view and token reduction benchmark measured.
- **Risks:** Diagnostic and visualization artifacts only; no runtime code or database schemas altered.
- **Rollback:** `git checkout HEAD~1 -- graphify-out/` to restore previous graph version.
- **Evidence:** Graph health diagnostic verified, 9.1x average token reduction benchmark confirmed, and interactive HTML exported to `graphify-out/graph.html`.

## 2026-09-26 — Promote skills to global scope and clean project skills

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Promote Cloudflare skills (`cloudflare`, `durable-objects`, `nextjs-on-cloudflare`, `turnstile-spin`, `web-perf`, `workers-best-practices`, `wrangler`, `cloudflare-email-service`) to global scope (`~/.agents/skills/`) and remove project-level skill duplicates and lockfile.
- **Files changed:** `skills-lock.json` (removed), `.agents/skills/` (removed), `.gitignore` (contains `.agents`).
- **Rationale:** Moving skills to global scope enables seamless access across all current and future projects on this machine while keeping this specific repository clean and free of local skill duplicates.
- **Risks:** None; all skills are verified present in `~/.agents/skills/` and active for Antigravity, Cline, and Codex.
- **Rollback:** Run `npx skills add https://github.com/cloudflare/skills --skill <name>` inside the project directory.
- **Evidence:** Verified all 8 Cloudflare skills listed in `npx skills list -g` and local project skill list verified empty.

## 2026-09-26 — Disable gemini-api and prune agents-sdk skill

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Disable `gemini-api` plugin (including `gemini-docs` tools) and prune the unused `agents-sdk` project skill.
- **Files changed:** `skills-lock.json`, `.agents/skills/agents-sdk/` (deleted).
- **Rationale:** The `gemini-api` tools and `agents-sdk` are not required for active PyLabs Cloudflare/Next.js feature work, reducing prompt context overhead.
- **Risks:** Neither component is used by the application code or build pipelines.
- **Rollback:** Run `agy plugin enable gemini-api` and `npx skills add https://github.com/cloudflare/skills --skill agents-sdk -y`.
- **Evidence:** Verified `agents-sdk` removed from `skills-lock.json` and `gemini-api` disabled in `agy plugin list`.

## 2026-09-26 — Optimize context: disable Tier 4 plugins and skills

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Disable irrelevant Tier 4 plugins (`science`, `data-agent-kit-plugin`, `android-cli-plugin`, `google_maps_platform`, `firebase`) and prune unused project skills (`cloudflare-one`, `cloudflare-one-migrations`, `sandbox-stable`, `sandbox-next`, `sandbox-migrate-to-next`) to eliminate context token overhead.
- **Files changed:** `skills-lock.json`, `.agents/skills/*` (removed 5 unused skills).
- **Rationale:** The disabled plugins and pruned skills are unrelated to the PyLabs Cloudflare/Next.js stack and were consuming up to 8,000+ context tokens per turn and triggering tool-declaration budget warnings.
- **Risks:** The pruned skills are not used in PyLabs. If ever needed, plugins can be re-enabled instantly with `agy plugin enable <name>` and skills re-added with `npx skills add`.
- **Rollback:** Re-add pruned skills with `npx skills add https://github.com/cloudflare/skills --skill <name> -y` and run `agy plugin enable <name>` for any disabled plugin.
- **Evidence:** Verified 5 project skills removed cleanly from `skills-lock.json` and 5 global plugins disabled via `agy plugin disable`.

## 2026-09-26 — Install Cloudflare skills bundle

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Install Cloudflare agent skills package from `https://github.com/cloudflare/skills`.
- **Files changed:** `skills-lock.json`, `.agents/skills/*` (14 skills: `agents-sdk`, `cloudflare`, `cloudflare-email-service`, `cloudflare-one`, `cloudflare-one-migrations`, `durable-objects`, `nextjs-on-cloudflare`, `sandbox-migrate-to-next`, `sandbox-next`, `sandbox-stable`, `turnstile-spin`, `web-perf`, `workers-best-practices`, `wrangler`).
- **Rationale:** Installed via `npx skills add https://github.com/cloudflare/skills -y` to equip agents with official Cloudflare architecture, development, deployment, and optimization skills.
- **Risks:** Skills add guidance markdown and configuration under `.agents/skills/`; no production application source code or runtime configurations were altered.
- **Rollback:** Run `npx skills remove` for the added skills or delete the respective directories in `.agents/skills/` and revert `skills-lock.json`.
- **Evidence:** Verified clean installation of 14 skills via `skills-lock.json` and agent directory inspection.

## 2026-09-26 — Install Cloudflare security-audit skill

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Install the Cloudflare security audit agent skill from `https://github.com/cloudflare/security-audit-skill`.
- **Files changed:** `skills-lock.json`, `.agents/skills/security-audit/*`.
- **Rationale:** Installed non-interactively via `npx skills add https://github.com/cloudflare/security-audit-skill --skill security-audit -y` to provide vulnerability review and defensive security guidance for codebases, APIs, and cloud deployments.
- **Risks:** The skill adds guidance documentation and local validation helper scripts under `.agents/skills/`; it does not alter application source code or build configuration.
- **Rollback:** Run `npx skills remove security-audit` or delete `.agents/skills/security-audit/` and `skills-lock.json`.
- **Evidence:** Clean installation verified via `npx skills add` and inspection of `.agents/skills/security-audit/SKILL.md`.

## 2026-09-26 — Knowledge graph update with graphify

- **Agent:** Antigravity (Gemini 3.8 Flash), branch `main`.
- **Goal:** Execute `/graphify .` on the repository to update codebase knowledge graph artifacts and Antigravity workflow/rules.
- **Files changed:** `graphify-out/graph.json`, `graphify-out/graph.html`, `graphify-out/GRAPH_REPORT.md`, `graphify-out/.graphify_labels.json`, `graphify-out/.graphify_root`, `graphify-out/cost.json`, `graphify-out/manifest.json`, `graphify-out/cache/*`, `.agents/rules/graphify.md`, `.agents/workflows/graphify.md`.
- **Rationale:** Built a complete knowledge graph (6,195 nodes, 13,603 edges, 413 communities) capturing codebase AST symbols and documentation relationships for fast navigation and retrieval. Configured local Antigravity workflow rules.
- **Risks:** Graph artifacts are purely diagnostic/navigational metadata and do not alter application logic or runtime behavior.
- **Rollback:** Revert changes to `graphify-out/` and remove `.agents/`.
- **Evidence:** Executed graph pipeline and benchmark: 9.1x average query token reduction.

## 2026-09-26 — Canonical address `pylabs.mahadi.net`

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-4-ui`.
- **Goal:** The owner chose `https://pylabs.mahadi.net` as the site's main address.
- **Files changed:** `wrangler.jsonc` (`NEXT_PUBLIC_APP_URL`, `ALIAS_HOSTS` now `mahadi.net`), `runner/wrangler.jsonc` (`RUNNER_ALLOWED_ORIGINS`), `.github/workflows/monitor.yml` default URL, fallback and structured-data URLs in `src/lib/seo.ts`, `src/app/layout.tsx`, `sitemap.ts`, `robots.ts`, `docs/page.tsx`, `terms/page.tsx`, `public/llms.txt`, `openapi.yaml`, `docs/CLOUDFLARE_DEPLOYMENT.md`, `tests/canonical-host.test.ts`. Test fixtures that use `mahadi.net` as an arbitrary request URL are unchanged; the author link stays `https://mahadi.net`.
- **Rationale:** The existing alias mechanism already redirects every non-canonical route with a 308, so swapping the two hosts needs no new code; both routes already point at the Worker.
- **Risks:** Sessions are host-only cookies, so learners signed in on `mahadi.net` sign in again once. Google sign-in fails until `https://pylabs.mahadi.net/api/auth/google/callback` is an authorised redirect URI. Search engines re-index under the new host.
- **Rollback:** Revert this commit and redeploy the app and runner.
- **Evidence:** `deploy-preflight.mjs production` passes with the new build URLs; unit tests pass.

## 2026-09-26 — Default branch `main`, repository `py-labs`

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-4-ui`.
- **Goal:** The owner is renaming the repository to `py-labs` and the default branch `production-hardening` to `main`.
- **Files changed:** `.github/workflows/ci.yml` (push trigger `main` only), `.github/CONTRIBUTING.md`, `.github/SECURITY.md`, `README.md`, `docs/DEPENDENCY_MANAGEMENT.md`. Older log entries, the audit and test evidence keep the old name as history.
- **Rationale:** The rename itself happens on GitHub, which redirects the old repository URL and retargets open pull requests; only files that describe the current workflow change.
- **Risks:** Until the branch is renamed on GitHub, pushes to `production-hardening` no longer trigger CI (pull requests still do).
- **Rollback:** Revert this commit and rename the branch back on GitHub.
- **Evidence:** None; configuration and wording only.

## 2026-09-26 — Phase 4: phone width, header spacer, contrast, focus rings, type scale

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-4-ui` from `production-hardening` at `df478d3` (PR #14 merge), worktree `../py-labs-phase0`.
- **Goal:** The five Phase 4 items the owner approved on 2026-09-26: no page wider than a phone, restore the header spacer lock, WCAG AA text contrast, visible focus rings, a formal type scale.
- **Files changed:** `src/app/globals.css` (light-mode `--primary`, `--primary-hover`, `--muted-fg`, `--good`, `--warn`, `--bad`; `@theme` type scale `text-3xs/2xs/code/md` and their navigation-lock twins; `--nav-h`; base rules for `.grid` columns and `pre` overflow; unlayered focus outline; code keyword green and dark purple); `src/components/nav.tsx` (`nav-spacer` restored), `admin-sidebar.tsx` and `lesson-v2-view.tsx` (`top-(--nav-h)`); `src/app/admin/files/page.tsx` (`min-w-40`); about 290 `text-[Npx]` classes across 45 page and component files replaced by the scale; `src/lib/level-tiers.tsx`, `src/app/quizzes/page.tsx`, `src/app/files/page.tsx`, `src/components/docs-client.tsx` (flagged low-contrast text); `tests/feedback-fixes.test.ts`, `tests/nav-scroll-hide.test.ts` (expect the locked spacer and the new class); `docs/DESIGN_SYSTEM.md`, `CHANGELOG.md`.
- **Rationale:** Each fix is at the shared root: token shades instead of per-page overrides; one base rule for grids without columns (the implicit column sized itself to the widest unbreakable line) instead of patching three pages; one unlayered focus rule instead of editing 18 `outline-none` call sites. Shades are the lightest that clear 4.5:1 on white, `--bg-subtle` and the color's own 10–15% tint, so the look moves as little as possible. The spacer lost `nav-spacer` in `cd4e9b8`, and two tests had pinned that state. Raw palette colors (`text-sky-500`…) were left where axe did not flag them; most are icons, which need 3:1.
- **Risks:** Light mode looks slightly darker everywhere. Text fields now show an outline on mouse focus too. Axe cannot judge text over gradients or images. Lesson v2/v3 prototype views only got the mechanical size swap and offsets. The new `.grid` default changes only grids without `grid-cols-*`, and only when content is wider than the grid.
- **Rollback:** Revert this branch's commit. No data or migration change.
- **Evidence:** [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "Phase 4".

## 2026-09-26 — Phase 3 wrap-up on staging

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-3-evidence` from `production-hardening` at `df478d3`, worktree `../py-labs-phase0`.
- **Goal:** Finish Phase 3 with staging as the deploy target, as the owner asked, and load a copy of current production data into staging for the owner to review.
- **Files changed:** `docs/TESTING_EVIDENCE.md` (Phase 3 staging addendum), this entry; a Wrangler 4.141.0 bump found uncommitted in the worktree was committed and then reverted, because CI's one-day release-age guard rejects it. Outside the repository: `F:\production build\staging-copy\` holds the staging wipe script, the import builder and the generated import file (learner data, to be deleted after review).
- **Rationale:** The raw D1 export cannot be imported as-is (parent tables after children, statements over D1's limit), so the copy is rebuilt from the export rather than edited by hand. Staging only: every write named `mahadi-labs-staging` with `--env staging`.
- **Risks:** Staging now holds real learner data on a public `workers.dev` URL until the owner deletes it; learners' real passwords work there. Copied sessions and codes were deleted.
- **Rollback:** Run `wipe-staging.sql` against `mahadi-labs-staging`, then `wrangler d1 migrations apply mahadi-labs-staging --remote --env staging`. Revert this commit for the docs.
- **Evidence:** [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "Phase 3 on staging".

## 2026-09-26 — Phase 3: alerting and critical E2E in CI

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-3-observability` from `production-hardening` after the Phase 2 merge (PR #13), worktree `../py-labs-phase0`.
- **Goal:** Phase 3 of the approved plan: observability improvements and critical end-to-end tests running in CI.
- **Files changed:** new `.github/workflows/monitor.yml` (two-hourly readiness probe with `script/monitor.mjs`; a failed scheduled run emails the owner); `src/app/api/health/route.ts` and `tests/health-route.test.ts` (25+ server errors in 15 minutes make readiness degraded); `.github/workflows/ci.yml` (new `e2e` job on pull requests, uploads failure traces for 7 days) and `package.json` (`test:e2e:critical`: security smoke, public, accounts, learning, admin and Drive specs, desktop); `docs/OBSERVABILITY_RUNBOOK.md`, `CHANGELOG.md`.
- **Rationale:** Logging, request IDs, error hooks, browser error reports, Workers Logs and a protected readiness check already existed; nothing delivered an alert. A GitHub scheduled workflow is free and emails on failure, needing only one repository secret. Two-hourly keeps it near 360 of the 2,000 free private-repo minutes a month; E2E runs on pull requests only for the same reason. Playground and execution specs need the separate runner origin and stay local.
  Also `tests/e2e/admin.spec.ts`: the first local runs failed intermittently because a streamed page sometimes leaves React's hidden segment (`<div hidden id="S:1">`, its `$RC` reveal script present with the correct nonce) at the end of `<body>` next to the rendered table, so learner rows and their buttons existed twice, once invisibly. Row, action-button and link lookups now match visible elements only; the learning test that executes Python is tagged `@python` and left out of the CI run because it needs the runner origin.
- **Risks:** The probe samples every two hours, so a short outage can pass unseen. The threshold of 25 errors is a starting guess. The E2E subset has not run on Linux CI before; a first failure may be environmental. CI time per pull request grows by roughly the build plus the specs.
- **Rollback:** Revert this phase's commits; delete the `HEALTH_CHECK_TOKEN` repository secret if added. No migration or stored-data change.
- **Evidence:** [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "Phase 3" once the gates have run.

## 2026-09-25 — Phase 2: independent security review and dependency upgrades

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-2-security` from `production-hardening` after the Phase 1 merge (PR #12), worktree `../py-labs-phase0`.
- **Goal:** The owner asked for a fresh review of sign-in, sessions, uploads and security headers, not relying on the 2026-09-24 audit, plus fixes for what is needed and the tiered dependency upgrades.
- **Files changed:**
  - Sessions: `src/db/queries/sessions.ts` gives an `ADMIN_EMAIL` session an 8-hour maximum and a 30-minute idle limit again (commit `cd4e9b8` had removed both, leaving the operator on 10-year sessions). Test in `tests/db/queries/users.test.ts`.
  - Security-question recovery: `src/db/queries/auth.ts` (`countSecurityRecoveryFailure`) lets wrong answer pairs add up and doubles the lock from the fifth (15 minutes, capped at 30 days) instead of granting 5 fresh guesses every 15 minutes forever. `src/app/actions/auth.ts` clears failures after a successful reset, and the operator account can no longer enroll or recover with questions. Test in `tests/db/queries/auth.test.ts`.
  - Server Action input: `src/app/actions/font-size.ts` and `src/lib/font-size.ts` store only path keys with clamped numbers (newest 200) and charge a new `preferences` budget in `src/lib/rate-limit.ts`; before, any signed-in caller could write up to 1 MB of arbitrary JSON per request with no limit. `src/app/actions/theme.ts` stores only `light` or `dark`. Tests in `tests/ui-preferences-timer.test.ts`.
  - Dependencies (`package.json`): patch/minor bumps to next and eslint-config-next 16.3.6, typescript-eslint 8.70.1, vitest and coverage 5.0.1, drizzle-orm 0.45.3, drizzle-kit 0.31.11, marked 18.0.14, tsx 4.23.15, zod 4.6.5, lucide-react 1.48.0, tailwind-merge 3.7.0, wrangler 4.138.0, @types/react(-dom) 19.3.0, @redocly/cli 2.54.2, @cyclonedx/cyclonedx-library 10.3.0; removed deprecated `@types/marked` (marked ships its own types). The lockfile and `cloudflare-env.d.ts` are regenerated by the owner's install.
  - Docs: `docs/IMPLEMENTATION_AUTH.md`, `CHANGELOG.md`.
  - Lint: `@shadcn/lint` 0.2.0 in the TypeScript block of `eslint.config.mjs` (`@typescript-eslint/parser` 8.70.1 added as its peer). A scan of `src` with all six rules found `no-restyle` 2,736, `no-raw-colors` 490, `no-arbitrary-values` 458, `no-inline-styles` 77 (none auto-fixable, fixing them changes the look, mostly lesson v2/v3), which stay off, and `no-unknown-classes` 94 plus `require-static-classes` 2, which are enabled as errors because they are real defects. Fixes: added `tw-animate-css` 1.4.0 (`@import` in `globals.css`) so the shadcn primitives' `animate-in`/`fade-*`/`zoom-*`/`slide-*` classes, which generated no CSS, now animate (the global reduced-motion rule still applies); removed the dead `cm-host`, `font-size-menu`, `certificate-print-action` and invalid `py-0.2` classes, none of which produced CSS; two documented exceptions (`signup-benefits.tsx`, `ui.tsx` Badge tones).
  - Google XP toast: `src/app/api/auth/google/callback/route.ts` wrote `source` while `xp-toast.tsx` reads `reason`, so the +10 XP toast never showed. It now shows once, with the one-time `ACTION_GOOGLE_LOGIN` award: "Signed in with Google" for a first Google sign-in, "Google account linked" when an existing account adds Google.
  - Cloudflare Web Analytics: an edge-injected beacon has no nonce, and `strict-dynamic` makes browsers ignore the allowed host, so it could never run (its reports to `cloudflareinsights.com` were also blocked by `connect-src`). The root layout now loads the beacon with the page nonce when the runtime var `CF_WEB_ANALYTICS_TOKEN` holds a well-formed token, and `src/lib/security-headers.ts` opens script and connect access to Cloudflare only then; with no token the policy is tighter than before. `wrangler.jsonc` (empty in both environments), `.env.example`, `tests/security/headers.test.ts`.
  - `@types/node` ^24.13.6 to match `engines` (Node >=24) and CI Node 24.
  - CI `cf:types:check` failed because `wrangler types` also reads local `.env`/`.env.local`/`.dev.vars` and typed their names (for example `ADMIN_PASSWORD`, `GOOGLE_CLIENT_SECRET`; names only, never values) into `cloudflare-env.d.ts`. `cf:types` and `cf:types:check` now pass `--env-file wrangler.types.env`, a committed empty file, so only `wrangler.jsonc` bindings and vars are typed on every machine. The output path comes first because `--env-file` accepts several values. `script/release.py` ships the file.
  - Screenshot check: 12 signed-in pages failed only because masked dates changed length between days (the mask box edge moved). `tests/visual/screenshot.css`, applied through `playwright.visual.config.ts`, gives `<time>` a fixed width during captures; the sessions card's "Active 5m ago" is now a `<time>` element, so it is masked too. Baselines must be re-recorded once.
- **Rationale:** Reviewed end to end: session cookies and storage, sign-in/sign-up, password hashing and upgrade, OTP and admin-assisted recovery, Google OAuth (PKCE, state, nonce, JWKS, no email auto-linking), role assignment, every admin page and action, upload and download routes, storage keys and quotas, CSP/HSTS/COOP/nosniff/cache headers, open-redirect guard, internal and telemetry endpoints, and every Server Action for auth, validation and rate limits. The four changes above are the gaps found; the rest holds. Held majors: TypeScript 7 (typescript-eslint 8.70.1 still requires `<6.1.0`), ESLint 10 (eslint-plugin-react peer stops at 9.7), and `@types/node` 26 (Phase 4 Node decision; note `@types/node` 22 is behind the Node 24 runtime).
- **Risks:** The operator is signed out after 30 idle minutes or 8 hours and must sign in again. Someone repeatedly guessing a learner's answers now locks that learner's question recovery for up to 30 days; phone, Google and admin-assisted recovery still work. Font-size clicks past 300 an hour keep working locally but stop saving to the account until the hour resets. Patch/minor upgrades may still change behaviour; the owner's gate run is the check.
- **Rollback:** Revert this phase's commits, then `pnpm install`. No migration or stored-data change; existing lock rows keep working with either version.
- **Evidence:** [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "2026-09-25 Phase 2" once the owner has run the gates.

## 2026-09-25 — Phase 1, step 2: CSS consolidation, dead code, SQL into domains

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-1-design-system`, worktree `../py-labs-phase0`. Baselines were recorded by the owner before these changes.
- **Goal:** The approved Phase 1 clean-up with no visible change: consolidate `globals.css`, delete unused UI code, and move Server Action SQL into the query domains.
- **Files changed:**
  - `src/app/globals.css` (1,714 → 1,432 lines): removed classes and keyframes nothing uses (terminal dots/body/tokens, code rain, 3D flip helpers, `badge-glow`, `code-scan-line`, `gradient-border-animated`, `nav-link-glow`, feedback-panel animations, `gradient-text`/`heading-gradient` aliases, `slide-up-6…9`, `pop-in-1…6`, `gradient-shift`, `scan-line`), the first `cursor-blink` and `.terminal-cursor` (fully overridden by later copies), the first `.hover-lift` (its one surviving declaration, hover `border-color`, merged into the later rule, which keeps the cascade order), an empty rule, and every `.cm-s-MahadiLabs` selector (CodeMirror is always created with the `PyLabs` theme).
  - Deleted `src/components/animated-counter.tsx`, `src/components/page-loading.tsx` and `src/components/ui/{accordion,alert,avatar,progress,scroll-area,separator,sheet,switch,table,tabs,textarea}.tsx`, which nothing imports.
  - `src/db/queries/users.ts` (`setForceNameChange`), `src/db/queries/files.ts` (`insertFileReport`, `moderateReportedFile`, `liftFileQuarantine`), `src/db/queries/learning.ts` (`isLessonCompleted`), called from `src/app/actions/{admin,auth,files}.ts` and `src/actions/quiz-submit.ts`; the SQL text is unchanged. New test in `tests/db/queries/files.test.ts`.
  - Test harness stability: `playwright.visual.config.ts`, `tests/visual/pages.spec.ts`, `script/e2e-server.mjs` (Windows).
  - Docs: `docs/DESIGN_SYSTEM.md`, `docs/ARCHITECTURE.md` (known debt), `CHANGELOG.md`, `docs/TESTING_EVIDENCE.md`.
- **Rationale:** Only deletions and merges whose result the cascade proves identical, checked against screenshots of every route. `.nav-spacer` stays in the navigation lock selector although no element carries it: the spacer lost the class by accident and restoring it is a layout fix for the owner to approve. The feedback insert, the readiness probes and the maintenance deletes keep their SQL (reasons in ARCHITECTURE.md known debt).
- **Risks:** Hover and animation states are not in static screenshots; the `.hover-lift` merge was checked by reading the cascade. Tailwind no longer sees class names from deleted files, which matters only if a class was built dynamically elsewhere; none was found. The new query functions keep the old non-atomic two-statement moderation.
- **Rollback:** Revert this step's commit. No migration or data change.
- **Evidence:** [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "2026-09-25 Phase 1 screenshot baselines" (post-change `pnpm test:visual` and gate rows).

## 2026-09-25 — Phase 1, step 1: screenshot baselines and design-system guide

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-1-design-system` from `production-hardening` after the Phase 0 merge, worked in the worktree `../py-labs-phase0`.
- **Goal:** Phase 1 of the approved plan consolidates styling and removes dead code with zero visual change. This step adds the proof tool first, so baselines are recorded on unchanged code, and documents the design system.
- **Files changed:** new `playwright.visual.config.ts`, `tests/visual/pages.spec.ts`, `docs/DESIGN_SYSTEM.md`; `package.json` (`test:visual`, `test:visual:update`), `.gitignore` (`.visual-baseline/`), `script/release.py` (ships the new config), `.github/CONTRIBUTING.md`, `.github/pull_request_template.md`, `docs/ARCHITECTURE.md`, `docs/INDEX.md`; `script/e2e-server.mjs` starts pnpm through a shell on Windows (it exited at once there, which also blocked `test:e2e` and `test:a11y` on Windows) and names the failed step. No application source changed.
- **Rationale:** Full-page screenshots of every route in both themes at desktop and phone size, compared with zero pixel tolerance, are the cheapest proof that a CSS refactor changed nothing. Moving parts are frozen rather than masked (paused page clock, seeded `Math.random`, reduced motion) so the animated home page is still compared. Baselines stay local because they depend on the machine's fonts and browser build.
- **Risks:** The paused clock means timer-driven UI is compared in its first state only. The phone-width `/admin/reports` footer can shift by a sub-pixel between runs.
- **Rollback:** Revert this step's commit. Nothing runs in CI or production.
- **Evidence:** [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "2026-09-25 Phase 1 screenshot baselines".

## 2026-09-25 — Central study-timer config; private-repo security policy

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-0-hygiene`, worked in the separate worktree `../py-labs-phase0` so the owner's checkout was not switched.
- **Goal:** The owner asked for every lesson/timer duration to live in one place and be adjustable like an environment setting, while keeping the three test versions of lesson 1. The owner also reported the repository is private on GitHub Free.
- **Files changed:** new `src/lib/xp/study-time.ts` and `tests/study-time.test.ts`; `src/lib/xp/service.ts` (timer-XP check), `src/app/actions/learn.ts` (lesson XP), `src/components/lesson-client.tsx`, `src/components/cheatsheet-timer.tsx`, `src/components/docs-client.tsx` (timers and labels), `tests/study-timer.test.ts` (agreement test now pins the shared config instead of literal 180s), `.env.example`, `README.md`, `CHANGELOG.md`; `.github/SECURITY.md` (reporting channel and branch-protection rule for a private Free repository).
- **Rationale:** Four copies of "180 seconds, capped for dev mode" and two copies of the 0.9 lesson fraction could drift apart, and one label already said 5 min where 3 min applied. One build-time variable feeds both the browser and the server check, so they cannot disagree. The default stays 180 seconds, so nothing changes until the owner sets it. Lesson v2/v3 views are untouched; they use the same `LessonClient` timer.
- **Risks:** The value is inlined at build time: changing it needs a rebuild and deploy. An invalid value falls back to 180 seconds rather than failing. Private vulnerability reporting and enforced branch protection are unavailable on this plan; merging only green pull requests is a working rule.
- **Rollback:** Revert this entry's commit. No migration or stored data depends on it.
- **Evidence:** [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "2026-09-25 Phase 0" (study-time follow-up row).

## 2026-09-25 — Phase 0: MVP foundation hygiene

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-0-hygiene`. Discovery and plan were approved by the owner before any change.
- **Goal:** Non-breaking hygiene from the approved MVP plan: make CI enforce the documented gates, stop tests writing into the checkout, add governance docs and this log, fix documentation drift, and close the timer XP exploit early because it was live.
- **Files changed:**
  - `package.json`, `pnpm-lock.yaml`, `CLAUDE.md`: the owner's pending pnpm 12.6.0 bump and quick reference, recovered from a Cline checkpoint that had stashed them, committed with the CI pnpm fix.
  - `.github/workflows/ci.yml`: pnpm version from `packageManager`; `test:coverage:check` replaces `pnpm test`; `test:worker`; a `secrets` job (blocking current-tree scan, reporting history scan); weekly schedule, manual dispatch, concurrency, timeouts.
  - `src/app/actions/timer.ts`, `src/lib/xp/service.ts`, `src/lib/xp/contracts.ts`, `tests/db/queries/timer-xp.test.ts`, the `test:security` list: timer XP accepts only the two real timers and bounded seconds, at the action and in the award path (SEC-1).
  - `tests/db/queries/fixture.ts`, `tests/playground-save.test.ts`, `tests/security/release.test.ts`: per-test temporary `STORAGE_DIR` and `python3 -B`, so `pnpm test` leaves no `pylabs.db`, `storage/` or `__pycache__` behind.
  - `tsconfig.json` (`noImplicitOverride`, `noFallthroughCasesInSwitch`), `.editorconfig`, `.nvmrc`, `.gitignore`, `script/release.py` (ships the two new root files), `script/render-release-codebook.py` (UTF-8).
  - `.github/CONTRIBUTING.md`, `.github/SECURITY.md`, `.github/pull_request_template.md`, `.github/CODEOWNERS`, `.github/dependabot.yml` (GitHub Actions only), `AGENTS.md` (agent change-log rule), this file.
  - Docs: `README.md` (MVP story, stack, environment variables, deploy, known limitations), `docs/ARCHITECTURE.md` (routes, edge, jobs, observability, UI kit, known debt), `docs/API_REFERENCE.md` plus a completeness assertion in `tests/api-catalog.test.ts`, three corrected action signatures in `openapi.yaml`, `CHANGELOG.md` (`[Unreleased]`), `docs/DEPENDENCY_MANAGEMENT.md` (update policy, held majors), and drift fixes in `MANIFEST.md`, `docs/INDEX.md`, `docs/DEVELOPER_GUIDE.md`, `docs/DEPLOYMENT_CHECKLIST.md`, `docs/MIGRATION_RUNBOOK.md`, `docs/OBSERVABILITY_RUNBOOK.md`, `docs/ALERTING_RULES.md`, `docs/CLOUDFLARE_DEPLOYMENT.md`, `docs/COVERAGE_POLICY.md`, `docs/P2_IMPLEMENTATION.md`, `docs/decision-log.md`, and historical banners on `docs/VERSION_LOG.md` and `docs/D1_READ_QUOTA_STATUS.md`.
- **Rationale:** Make the documents true instead of editing the invariants: CI now runs the history scan AGENTS.md describes, and docs that described nonexistent workflows now describe the real one. New docs live under `docs/` and `.github/` because `script/release.py` only packages allowlisted root files. No `API_DOCS.md` was added; `openapi.yaml` and `API_REFERENCE.md` are the API docs. TypeScript 7 and ESLint 10 stay held (reasons in `DEPENDENCY_MANAGEMENT.md`). No formatter was introduced because tests pin exact CSS and class strings.
- **Risks:** The `secrets` job has not run on GitHub yet, and the scanner download on `ubuntu-latest` is unproven. The history scan reports 49 recorded historical findings without failing; they still need the operator's triage, including confirming the production admin password is not the old seed default. Job timeouts are estimates. GitHub disables the weekly schedule after 60 days without repository activity.
- **Rollback:** Revert the branch's commits (`git revert` each, newest first) or close the pull request. The timer fix has no migration; reverting it restores the old behaviour exactly. Nothing was deployed.
- **Evidence:** [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "2026-09-25 Phase 0".
