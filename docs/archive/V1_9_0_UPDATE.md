# v1.9.0 update — Server Optimization, Scroll-Safe Viewport Centering & High-Fidelity Skeletons

Date: 2026-09-14. This release hardens server-side D1 row reads and execution efficiency, implements scroll-safe viewport centering for sparse pages without clipping on short displays, introduces high-fidelity loading skeletons matching real application screens, gates study timers strictly to authenticated learners, and enhances mobile gesture bar safety.

---

## 1. What Changed

| Area | Modified / Added Implementation Files | Architectural Effect |
| --- | --- | --- |
| **Scroll-Safe Viewport Centering** | `src/app/globals.css`, `src/app/layout.tsx`, `src/app/signin/page.tsx`, `src/app/signup/page.tsx`, `src/app/forgot/page.tsx`, `src/app/not-found.tsx`, `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/certificate/verify/page.tsx`, `src/app/certificate/verify/[id]/page.tsx` | `.page-center` layout engine applies `margin-top: auto; margin-bottom: auto;` to direct children. Mathematically centers sparse cards on tall/ultrawide viewports while collapsing margins on shorter displays or high zoom (125%–150%) to prevent top clipping and preserve full page scrollability. Removed invalid nested `<main>` element on `/not-found`. |
| **Guest Timer Boundary** | `src/app/layout.tsx`, `src/hooks/use-xp-timer.ts`, `src/components/lesson-client.tsx`, `src/components/cheatsheet-timer.tsx`, `src/components/docs-client.tsx` | Bottom activity pill (`ActiveTimerBar`) unmounts completely for anonymous guests. `useXpTimer` hook accepts `enabled: boolean`, disabling multi-device session queries, intervals, and immediately dispatching `clearActiveTimerBar` when unauthenticated. Lesson reading countdowns and docs timer boxes hidden when not signed in. |
| **High-Fidelity Skeletons** | `src/app/admin/learners/loading.tsx`, `src/app/leaderboard/loading.tsx`, `src/app/course/loading.tsx`, `src/app/quizzes/loading.tsx`, `src/app/practice/loading.tsx`, `src/app/cheatsheets/loading.tsx`, `src/app/notifications/loading.tsx`, `src/app/account/loading.tsx` | Replaced generic box reload placeholders with exact structural replicas of actual page cards, headers, filter button toolbars, and multi-column tables. Eliminates Cumulative Layout Shift (CLS = 0) during route transitions. |
| **Server D1 & CPU Optimization** | `src/app/actions/font-size.ts`, `src/lib/session.ts` | Request-scoped React `cache()` memoizes `getAccountFontPreferences()`, eliminating duplicate D1 row lookups during SSR layout rendering passes. User activity updates (`touchUser`) throttled to 300,000ms. All user Python runs client-side via Pyodide in WebAssembly Web Workers, maintaining near 0% server CPU utilization. |
| **Device Accessibility** | `src/components/active-timer-bar.tsx`, `src/components/feedback-button.tsx`, `src/components/font-size-control.tsx` | Floating UI components integrate `env(safe-area-inset-bottom)` to clear native home swipe indicators on iOS and Android gesture-navigated devices. Minimum 44×44px touch targets enforced. |
| **Platform Versioning** | `package.json`, `src/lib/version.ts`, `docs/VERSION_LOG.md`, `docs/INDEX.md` | Incremented platform package version to `1.9.0` and public footer display to `v1.9`. |

---

## 2. Server Performance & D1 Row-Read Audit

A native local benchmark execution using `pnpm benchmark:d1:reads` (Miniflare/workerd with synthetic learners across 15,000 and 150,000 attempts) confirmed:

- **Leaderboard Queries**: 15 rows read for 15 returned rows (99.993% reduction vs legacy v1.5 unindexed query of 225,403 rows read).
- **Learner Practice Summary**: 11 rows read for 10 returned rows.
- **Learner Quizzes Summary**: 11 rows read for 10 returned rows.
- **Learning Totals Point Lookup**: 2 rows read for 1 returned row.
- **Playground Run Count**: 1 row read for 1 returned row.
- **Notification Feed**: 94 rows read for 20 returned items.

### Server CPU Bounds
PyLabs executes student Python code entirely in disposable WebAssembly Workers hosted on an isolated runner origin iframe. The production Next.js / OpenNext Cloudflare Worker never compiles, interprets, or streams raw terminal stdin/stdout through backend server processes, preventing CPU exhaustion and memory leaks on the edge Worker.

---

## 3. Centering Mechanics & Short-Viewport Safety

Traditional flexbox centering with `justify-content: center` on tall containers creates an irrecoverable accessibility flaw on shorter screens or when users zoom above 120%: overflow expands in both directions, pushing the top of forms above `y = 0` where browser viewports cannot scroll.

The `.page-center` implementation solves this:
```css
main:has(.page-center) {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding-top: 1rem;
  padding-bottom: 1.5rem;
}
.page-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  width: 100%;
  min-height: 100%;
  margin-top: auto;
  margin-bottom: auto;
}
.page-center > * {
  margin-top: auto;
  margin-bottom: auto;
}
```
- **On Tall / 1080p / 1440p Screens**: The child margins expand equally, positioning the card at the exact geometric midpoint between header and footer.
- **On Short / Zoomed Displays**: The `margin: auto` naturally collapses to `0`, allowing natural top-to-bottom page scrolling without top content clipping.

---

## 4. Verification Evidence

All quality gates passed cleanly:
- `pnpm typecheck`: 0 errors.
- `pnpm lint --max-warnings=0`: 0 warnings, 0 errors.
- `pnpm test:security`: 16 test files, 249 tests passed.
- `pnpm test:integration`: 14 test files, 101 tests passed.
- `pnpm benchmark:d1:reads`: 0 failures across all query plans.
