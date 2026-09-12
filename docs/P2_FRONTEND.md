# P2 frontend, caching and accessibility changes

The source audit references are §7 performance/scale, §5 response verification, and §10 learner accessibility. The audit is Markdown, so section names are used instead of invented page numbers.

## Dashboard performance

`src/app/dashboard/page.tsx` was already a Server Component and did not contain a LeaderboardChart or client-side ActivityFeed. Adding a chart or converting its table into a client component would add hydration work. Following the installed Next 16.3 documentation, this release keeps the dashboard server-rendered and streams its actual activity heatmap and recent quiz history through independent Suspense boundaries with named skeletons.

The four critical calls (`progressSnapshot`, `rankForUser`, `dailyGoalProgress`, `reviewStats`) start together instead of awaiting goal and review sequentially. Activity heatmap and ten-row recent quiz history are independent server sections. Their result rendering does not add a charting dependency or a client fetch waterfall. Database summaries and index changes are documented by the database implementation.

Next automatically splits Server Components. `next/dynamic` is for a genuine Client Component boundary; dynamically importing a Server Component is not a general reduction of server work. The retained approach therefore fulfills the deferred/streaming objective using the actual code rather than copying nonexistent component names from the request. Compiler enablement and bundle measurements are recorded in `docs/PERFORMANCE_IMPROVEMENTS.md`; enabling a compiler alone is not evidence of a latency improvement.

Tailwind v4 now explicitly scans `src/` via stylesheet `source("../")` and excludes test/spec patterns. A Tailwind v3 `tailwind.config.js` would not be the correct integration for the current CSS-first application.

## Public caching

New `cache-strategy.ts`, `public-curriculum.ts`, `cache-invalidation.ts`, the two catalog routes and operator purge script implement explicit public/private separation. The hash catalog is a field-projected public course outline, not the private full content bank. Fingerprinted static assets remain public; all authenticated HTML, files and mutation responses stay no-store. See `docs/CACHING_STRATEGY.md` for exact contracts, cache locations, operator configuration and retirement behavior.

## Accessibility and resilience

Skip links now have real focus targets above the fixed navigation. Output regions are named and scrollable, short errors announce through an alert, the divider identifies its controlled pane, and dashboard heatmap/history expose list/table semantics. Existing P1 stdin labels, keyboard bounds, Stop and isolated Python behavior remain intact. Light-theme button/text colors now meet measured 4.5:1 contrast on their base backgrounds: the original cyan/white button was 3.68:1 and the adjusted cyan/white pairing is 5.36:1. Numeric WCAG luminance tests replace legacy assertions that merely checked exact hex strings; browser scans still verify actual composited colors.

Additional tests exercise editor asset deduplication, pre-existing tags, failed-load retry, 15-second timeout and missing factory recovery. Python client tests exercise runtime state subscription, cancellation/timeout propagation, old-run completion suppression, sanitized tracebacks and every category of practice feedback. They never treat browser checks as server proof of mastery. Real interpreter isolation remains covered by the separate Chromium/Pyodide tests.

`tests/accessibility.test.ts` runs Playwright plus axe against the actual production app build, with no excluded WCAG rules. The final coordinated run passed all 10 desktop/mobile-emulation checks in 51.7 seconds: six axe scans found zero automated violations and four keyboard journeys passed; the runtime-error gate observed no uncaught browser errors. The mobile project emulates a Pixel 7 in Chromium, not a physical device. Exact scope and residual NVDA/VoiceOver, zoom/reflow, forced-colors and physical-mobile gates are documented in `docs/ACCESSIBILITY_REPORT.md` and `docs/evidence/accessibility-results.json`.

## File map and compatibility

| Files | Change and reason |
| --- | --- |
| `src/app/dashboard/page.tsx`, `src/components/dashboard/*` | Parallel critical reads and streamed server-only sections |
| `src/lib/cache-strategy.ts`, `src/lib/public-curriculum.ts` | Bounded cache tiers, explicit safe projection, content addressing and per-location public cache |
| `src/app/api/curriculum/latest/route.ts`, `src/app/api/curriculum/[version]/route.ts` | Public discovery/catalog protocol with conditional response and no cached errors |
| `src/lib/cache-invalidation.ts`, `script/purge-curriculum.ts` | Explicit operator selective purge with scoped credential configuration |
| `src/app/layout.tsx`, `src/components/nav.tsx` | Focusable skip targets and bypass links |
| `src/components/code.tsx`, `src/components/playground-client.tsx` | Named output and bounded error state; controlled splitter pane |
| `src/app/globals.css` | Tailwind v4 application-only scanning |
| `playwright.a11y.config.ts`, `tests/accessibility.test.ts` | Actual app accessibility scans and keyboard checks |
| `tests/cache-strategy.test.ts`, `tests/curriculum-route.test.ts` | Security-relevant cache and catalog contract regression coverage |
| `tests/python-client.test.ts`, `tests/editor-loader.test.ts` | Client wrapper and editor failure/retry coverage |

No database migration is needed for these frontend/cache changes. Optional purge credentials are operator-only. App/runner domains and credentials remain deployment-specific. Existing public catalog hashes can be retired after content changes; clients must rediscover through `latest`. No personalized response becomes publicly cached.
