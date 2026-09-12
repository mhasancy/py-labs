> Historical discovery/audit snapshot, preserved as evidence of earlier code. This file does not describe v1.7 configuration, current dependencies or current test results. Use the [current architecture](../ARCHITECTURE.md), [security implementation summary](../SECURITY_AUDIT_SUMMARY.md) and [testing evidence](../TESTING_EVIDENCE.md) for present decisions.

# UI/UX & Accessibility Audit — PyLabs

**Headline: the UI is in materially better shape than the brief's "modernize" framing implies.**
This audit's most useful output is therefore as much about *what to leave alone* as what to change.
A wholesale visual redesign is **not** recommended and is not what I propose to do.

---

## What is already good (verified, and to be preserved)

| Area | Evidence |
|---|---|
| Design-token system | `src/app/globals.css` (1,289 lines): semantic CSS custom properties (`--bg`, `--fg`, `--muted-fg`, `--card`, `--border`, `--primary`, `--good`, `--warn`, `--bad`) exposed via Tailwind v4 `@theme inline`, with a full `.dark` override. Theme switching repaints without re-running Tailwind. |
| shadcn/ui token contract | `globals.css` maps the internal palette onto the full shadcn variable set (`--background`, `--popover`, `--destructive`, `--sidebar-*`, `--chart-1..5`), so ecosystem components drop in cleanly. |
| Component library | 24 primitives in `src/components/ui/` (accordion, alert, avatar, badge, button, card, dialog, dropdown-menu, input, label, popover, progress, scroll-area, select, separator, sheet, skeleton, switch, table, tabs, textarea, tooltip) built on Radix. Accessible primitives already chosen. |
| Reduced motion | 6 `prefers-reduced-motion` occurrences. Given 5 animation-heavy components (`code-rain`, `terminal-typing`, `typewriter-heading`, `animated-counter`, `online-counter`), this was consciously handled. |
| Focus states | `focus-visible` styling in `globals.css` and in the button variants. |
| Screen-reader support | `sr-only` in 9 components; a skip-to-content link exists; ARIA spread covers `aria-label`, `-labelledby`, `-live`, `-expanded`, `-controls`, `-pressed`, `-invalid`, `-hidden`, `-orientation`, `-valuenow/min/max` — i.e. live regions and widget semantics, not just labels. |
| Responsive tables | All 8 `<table>` sites are wrapped in `overflow-x-auto`. |
| Mobile navigation | Dedicated `src/components/mobile-menu.tsx` plus a Radix `sheet` primitive. |
| Semantic HTML | Route structure and layout use real landmarks; `not-found.tsx` is customised. |

A designer's judgement has clearly been applied here. Replacing it would destroy value.

---

## Findings

### UX-01 · Accessibility / Reliability · **High** — no error or loading boundaries
**Evidence** — `find src/app -name "error.tsx" -o -name "loading.tsx" -o -name "global-error.tsx"`
returns **nothing**. Only `not-found.tsx` exists. Meanwhile every one of the 40 routes is
server-rendered on demand (`ƒ` in the build output) and most call the database during render.

**Why it matters** — This is the largest genuine UX hole. Two failure modes:
(a) any thrown error — including the bare `Error("UNAUTHENTICATED")` from `requireUser()` — produces
Next's default error screen with no branding, no explanation and no way back;
(b) with no `loading.tsx`, a slow database query shows the user *the previous page*, frozen, with no
feedback. On Workers talking to D1 over the network (slower than a local SQLite file), perceived
latency will be **worse** than it is today, so this gets more visible after the migration, not less.

**Fix** — Add `error.tsx` per route group + a `global-error.tsx`, with recovery actions ("Try again",
"Back to dashboard"). Add `loading.tsx` skeletons for the data-heavy routes (`/dashboard`, `/admin`,
`/files`, `/leaderboard`, `/review`) reusing the existing `skeleton` primitive.

**Effort** Small · **Breaking risk** None · **Validation** Force a throw and a slow query; confirm the
boundary renders and is keyboard-navigable.

### UX-02 · Accessibility · **High** — unauthenticated errors are dead ends
**Evidence** — `requireUser()` throws rather than redirecting; `src/proxy.ts` only checks cookie
*presence*, so an expired-but-present session passes the proxy and then throws deeper in the render.

**Why it matters** — The single most common real-world case — a learner returns after their session
expired — produces an error screen instead of the sign-in page. The cookie is still present, so the
proxy waves them through; the authoritative check then fails with no redirect. This is a guaranteed,
routine, bad experience.

**Fix** — Catch the unauthenticated domain error and `redirect("/signin?next=…")`. Pairs with ARC-09.

**Effort** Small · **Breaking risk** Low · **Validation** E2E: tamper the cookie, load `/dashboard`,
expect a redirect to `/signin` preserving `next`.

### UX-03 · UI-UX · **Medium** — two parallel component kits
**Evidence** — `src/components/ui.tsx` (single file) coexists with `src/components/ui/` (24 files).

**Why it matters** — Contributors cannot tell which is canonical; both ship to the client; styles
drift between them.

**Fix** — Consolidate on `src/components/ui/`. Migrate consumers of `ui.tsx`, then delete it —
**only after** proving each export is unused (per the working rules, no deletion on assumption).

**Effort** Medium · **Breaking risk** Low · **Validation** Typecheck; visual E2E across both projects.

### UX-04 · Performance / UX · **Medium** — decorative animation on the critical path
**Evidence** — `code-rain.tsx` (canvas), `terminal-typing.tsx`, `typewriter-heading.tsx`,
`animated-counter.tsx` are client components on the landing page. `online-counter.tsx` polls
`/api/online` continuously.

**Why it matters** — Canvas animation is a continuous main-thread and battery cost on the very first
paint, on mobile, before the learner has read anything. `prefers-reduced-motion` is honoured (good)
but that only helps users who set it. The polling counter also drives the D1 write problem (ARC-13).

**Fix** — Keep the aesthetic — it is part of the product's identity — but defer: mount the canvas
after first paint / on idle, pause when the tab is hidden (`visibilitychange`) and when off-screen
(`IntersectionObserver`), and stop polling on hidden tabs.

**Effort** Small · **Breaking risk** None · **Validation** Lighthouse TBT before/after; confirm the
animation is visually unchanged.

### UX-05 · Accessibility · **Medium** — form validation feedback is single-message
**Evidence** — Every action uses `firstIssue(parsed.error)` — `error.issues[0]?.message` — returning
**one** string for the whole form. Forms render it as a single banner.

**Why it matters** — A learner who gets three fields wrong is told about one, fixes it, resubmits, and
is told about the next. Errors are also not programmatically associated with their fields, so a
screen-reader user is not told *which* input is invalid (`aria-invalid` exists in the primitives but
is not driven by server results).

**Fix** — Return the full Zod issue set keyed by field path; render per-field messages wired with
`aria-describedby` + `aria-invalid`; keep a summary banner with focus management.

**Effort** Medium · **Breaking risk** Low · **Validation** Submit a multi-error form; assert all
errors are announced and associated.

### UX-06 · UI-UX · **Medium** — admin tables have no pagination
**Evidence** — `/admin` renders every user (`adminUsers()` is unbounded — see ARC-06);
`/admin/files` and `/admin/recovery` are similar. Wrapped in `overflow-x-auto`, but unpaginated.

**Why it matters** — Horizontal scroll is a workable mobile fallback for a *short* table; it is not a
substitute for pagination. At a few thousand learners the page becomes unusable and slow, and on D1
it will fail outright.

**Fix** — Server-side pagination + search + sort (same change as ARC-06). On narrow viewports render
stacked cards instead of a scrolling table.

**Effort** Medium · **Breaking risk** Low · **Validation** Seed 5,000 users; page loads bounded and fast.

### UX-07 · Accessibility · **Low** — contrast of muted text needs measurement
**Evidence** — Light theme `--muted-fg: #64748b` on `--bg: #f8fafc`. That is ≈ 4.6:1 — passes AA for
normal text, but only just, and it is used for small secondary text in places.

**Why it matters** — Marginal ratios fail once a component renders it at 12–13 px or over
`--bg-subtle` (`#f1f5f9`) instead of `--bg`.

**Fix** — Measure every foreground/background token pair in both themes; darken `--muted-fg` slightly
if any combination lands under 4.5:1.

**Effort** Small · **Breaking risk** None · **Validation** Automated contrast check over the token matrix.

### UX-08 · UI-UX · **Low** — empty states not systematically covered
**Evidence** — `skeleton` exists but no `loading.tsx` uses it; empty-state handling is ad hoc
(`{users.length ? … : …}` inline in `/admin`).

**Fix** — One `<EmptyState>` primitive (icon, headline, explanation, primary action) applied to
`/files`, `/notes`, `/saved`, `/review`, `/achievements`, and the admin lists.

**Effort** Small · **Breaking risk** None · **Validation** Visual review with an empty account.

---

## Recommended UI direction — **evolve, do not replace**

I recommend **against** a redesign, for three reasons: the token system and component library are
already modern and coherent; a redesign would put every one of the critical learner workflows at
risk for cosmetic gain; and the actual user-visible defects above are structural (missing states,
missing pagination, dead-end errors), not stylistic.

Proposed scope instead:
1. **Complete the state matrix** — loading, error, empty, success on every data-backed route.
   This is the single highest-value UI change.
2. **Fix the expired-session dead end** (UX-02).
3. **Consolidate the component kit** onto `src/components/ui/`.
4. **Make admin lists paginated and mobile-legible.**
5. **Improve form error reporting** to per-field, screen-reader-associated messages.
6. **Defer decorative animation** off the first-paint critical path.
7. **Verify contrast** across the token matrix in both themes.

Everything above is additive and low-risk. The visual identity, the palette, the dark mode, the
Pyodide playground and every learner workflow stay exactly as they are.

| Severity | Count | IDs |
|---|---|---|
| High | 2 | UX-01, UX-02 |
| Medium | 4 | UX-03 … UX-06 |
| Low | 2 | UX-07, UX-08 |
