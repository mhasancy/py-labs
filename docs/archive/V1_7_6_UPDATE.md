# v1.7.6 update — one consistent, touch-ready interface

Date: 2026-09-12. This patch unifies the visual language (buttons, dialogs, status
colours) and fixes the mobile/tablet layout problems reported by learners. It is a
presentation-only change: no schema, dependency, secret, runner-protocol or data
contract is touched. Audit references: the design/theme, modal, responsive-layout and
button/link passes recorded in the v1.7.6 work log.

## What changed

| Area | Complete implementation files | Effect |
| --- | --- | --- |
| Theme surfaces | `src/app/globals.css`, `src/components/ui.tsx`, `src/components/ui/input.tsx`, `src/components/ui/dialog.tsx`, `src/components/profile-form.tsx`, `src/components/terminal-typing.tsx` | New `--input-bg`, `--panel-bg` and `--terminal-bg` tokens replace repeated `#080812` / `#0d0d18` / `#07070f` literals. Coarse-pointer icons gain a 44px minimum hit area. |
| Button kit | `src/components/ui/button.tsx`, `src/components/ui.tsx` | Adds `warn` and `danger-outline` variants plus the full size set (`xs`, `icon-xs`, `icon-sm`, `icon-lg`) and `link`, so call sites stop hand-rolling variants and sizes. |
| Dialogs | `src/components/ui/dialog.tsx`, `src/components/admin-feedback-image.tsx` | Dialog content caps at `calc(100dvh - 2rem)` and scrolls internally; the close control is a labelled 36px target; the feedback screenshot opens at `sm:max-w-4xl`. |
| Confirmation | `src/components/confirm-modal.tsx`, `src/components/admin-confirm-modal.tsx`, `src/components/admin-notification-delete.tsx` | Both confirm modals refuse dismissal while pending; the last native `confirm()` is replaced by the shared modal in the danger style. |
| Status tokens | `src/app/account/page.tsx`, `src/app/privacy/page.tsx`, `src/app/terms/page.tsx`, `src/components/docs-client.tsx`, `src/components/playground-client.tsx`, `src/components/admin-leaderboard-toggle.tsx`, `src/components/admin-learners-table.tsx`, `src/components/admin-sidebar.tsx`, `src/components/notification-bell.tsx` | Emerald/amber/rose/red one-offs become `good`/`warn`/`bad`, which track both themes. |
| Responsive layout | `src/components/admin-sidebar.tsx`, `src/app/course/page.tsx`, `src/components/nav.tsx`, `src/components/nav-dropdown.tsx`, `src/components/search-typewriter.tsx`, `src/components/file-list.tsx`, `src/components/playground-client.tsx`, `src/components/admin-learners-table.tsx`, `src/components/notifications-page-client.tsx`, `src/app/admin/feedback/page.tsx` | Admin drawer scroll lock; wrapping module meta; icon-only nav at tablet width plus a search field in the mobile drawer; 16px mobile inputs; wrapping notification/feedback text and pagination; viewport-bounded playground panes. |
| Recognisable controls | `src/components/notifications-page-client.tsx`, `src/components/forgot-form.tsx`, `src/components/file-list.tsx`, `src/components/admin-notification-delete.tsx` | Primary/danger actions use `ButtonLink`/`Button` variants; missing `aria-label`s added. |

## Behaviour notes and limits

- The adapter (`src/components/ui.tsx`) now exposes the variants and sizes that already
  existed in `src/components/ui/button.tsx`. No new visual variant is invented; the
  added `warn` and `danger-outline` variants are built from the existing `--warn` and
  `--bad` tokens.
- `DialogContent` scrolls as a whole. Headers, footers and the close control remain
  reachable on short viewports, but a very tall dialog will scroll the title bar with
  the body rather than pinning it.
- The 44px touch-target rule applies to icon-only controls built on the shared kit. Raw
  `<button>`/`<a>` controls are being migrated as pages are touched; not every legacy
  raw control was converted in this patch.
- The tablet breakpoint change hides the *labels* of the primary nav between `lg` and
  `xl`; the icons keep their tooltips and `aria-label`s, and the mobile drawer still
  covers every destination.
- This patch does not claim WCAG certification, per-device visual sign-off or hosted
  performance results. Browser and assistive-technology acceptance remain operator
  gates described in [DEPLOYMENT_CHECKLIST.md](../DEPLOYMENT_CHECKLIST.md).

## Deferred (tracked, not done in v1.7.6)

- Unifying `ConfirmModal` and `AdminConfirmModal` into a single component.
- Replacing the hand-rolled admin sidebar drawer with the shared `Sheet` primitive.
- A mobile card/stacked presentation for the 15-column admin learners table.
- Routing every hand-rolled page header through the shared `PageHeader`, and collapsing
  the remaining raw `bg-card border rounded-*` card divs onto `Card`.

These are cosmetic/structural follow-ups with no security or data effect.

## Upgrade locally on Windows

Stop both servers with Ctrl+C. Back up and preserve your configuration, database and
uploads, then replace the source with this release. In the project folder:

```powershell
pnpm install --frozen-lockfile
pnpm db:migrate:local
```

There is **no new migration after 0017**. The migrator applies only outstanding
migrations; an already migrated v1.7.5 database needs no schema change. Do not delete
the database, replay recorded SQL manually or reseed an existing administrator.

Start the runner in one terminal:

```powershell
pnpm runner:dev
```

Start the app in another:

```powershell
pnpm dev
```

Hard-refresh the app with Ctrl+Shift+R. This patch changes no environment variable,
dependency version or runner protocol (`pylabs-python-v3` is retained), but refresh
clients so the new CSS and component markup replace cached bundles.

## Hosted rollout and rollback

No D1 migration, resource creation or credential rotation is performed by this update.
Deploy the runner first, then the app, in the same rollout window; refresh existing
clients. Use the staging pair before production. Code rollback can use the matched
v1.7.5 runner/app pair without touching the database.

## Verification

Executed in this workspace on Node 24 / pnpm 11.19.0 with the locked dependencies:

| Command | Actual result |
| --- | --- |
| `pnpm typecheck` | Passed (app and Worker TypeScript projects). |
| `pnpm lint --max-warnings=0` (application `src/`) | Passed with zero errors and zero warnings. |
| `pnpm test` | **666 tests in 79 files passed.** |
| `pnpm docs:validate` | See [TESTING_EVIDENCE.md](../TESTING_EVIDENCE.md). |

One existing contrast regression test was updated to assert the new `--input-bg` token
and `text-good` badge instead of the retired hex/emerald literals; the behaviour it
guards (recessed dark input well, high-contrast admin badge) is unchanged. Browser,
mobile-device and assistive-technology visual checks were **not** executed here and
remain operator acceptance gates.
