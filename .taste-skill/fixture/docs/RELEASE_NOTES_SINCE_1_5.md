# PyLabs release notes — since v1.5.0

Consolidated learner-facing release log from **v1.5.0** (2026-09-07) through the
current **v1.9.0** (2026-09-14). The in-app **Logs** page reads
`src/content/changelog.json`; the engineering-level record is in
[CHANGELOG.md](../CHANGELOG.md) and the per-version update docs under `docs/`.

> Scope note: entries below combine released versions. Source-substring/verification
> claims are limited to what the linked documents record; unmeasured browser, hosted
> load, mobile-memory and assistive-technology checks remain operator gates.

## v1.9.0 — Server optimization and scroll-safe centering (2026-09-14)

- Scroll-safe centered sign-in, sign-up and verification screens that collapse
  safely on short displays and high zoom.
- High-fidelity loading screens that match real pages, with no layout shift.
- Study timers and activity indicators for signed-in learners only.

## v1.8.0 — Persistent sessions and name moderation (2026-09-13)

- Persistent sign-in with active session management across devices.
- Admin name moderation with clear learner alerts.
- Balanced study times, calibrated quiz timers and full feedback screenshots.

## v1.7.6 — One consistent, touch-ready interface (2026-09-12)

**Theme, layout and design consistency pass.**

- Every action resolves to a named variant (`primary`, `secondary`, `outline`, `ghost`,
  `warn`, `danger`, `danger-outline`) and size, with larger touch targets on phones and
  tablets. Icon-only controls gain a ~44px hit area on coarse pointers.
- Dark input/dialog/terminal surfaces now come from `--input-bg`, `--panel-bg` and
  `--terminal-bg` tokens instead of repeated hex values.
- Success/warning/error colours use the shared `good`/`warn`/`bad` tokens across admin,
  account, privacy, terms, docs, notifications and playground surfaces.
- Dialogs cap their height and scroll, so headers, footers and close controls stay
  reachable on short screens; the feedback screenshot opens at its intended size.
- Confirmation dialogs can no longer be dismissed mid-action, and admin notification
  deletion uses the styled dialog instead of a native browser prompt.

**Mobile, tablet and real-device fixes.**

- Admin mobile drawer locks page scroll and keeps its own navigation scrollable.
- Course module metadata wraps instead of colliding on narrow screens.
- Primary navigation collapses to icon-only at tablet width so header controls stay on
  screen, and search is reachable from the mobile drawer.
- Text inputs use a 16px mobile size, removing the iOS focus zoom jump.
- Long notification/feedback text and admin pagination wrap instead of overflowing.
- Playground panes are bounded to the viewport on short landscape screens.

## v1.7.5 — Smoother code execution across PyLabs (2026-09-08)

- Python output streams in bounded batches, flushed before prompts and final results, so
  print-heavy programs no longer exhaust the message budget early.
- Screen updates are paced across the Playground, lesson and exercise editors; stale
  scheduled updates are discarded when a run is replaced or an editor unmounts.
- Previous output and stable controls are retained; long code examples scroll within a
  bounded CodeMirror viewport.
- Practice execution and progress saving are separated, and cancelled checks never
  become failed practice submissions.

## v1.7.4 — Clear quiz feedback and a steadier playground (2026-09-08)

- Distinct answer selection, green/red finalized review, chosen/correct labels, and the
  actual XP added by each committed attempt (migration 0017).
- Retry results add no duplicate XP; historical unrecorded awards stay unknown.
- Terminal output/help layout stays steady through input transitions; toolbar controls
  wrap on small screens.
- Admin sidebar collapse control moved clear of the site navigation.

## v1.7.3 — Continuous Python input and clearer run status (2026-09-08)

- Live input resumes the same execution after a real suspend/resume capability probe.
- Explicit "supply input before running" mode for batch stdin; no automatic rerun.
- Five-second active budget, 120-second input wait and 300-second absolute lifetime.

## v1.7.2 — Python starts when you choose Run (2026-09-08)

- No Pyodide/asset download before an explicit valid Run.
- Pinned standard library served inline to reduce download-manager interruptions.

## v1.7.1 — Faster Python startup and lighter database reads (2026-09-08)

- Prepared isolated interpreter per run; live code output during execution.
- Lower D1 read costs for notifications and learning statistics (migration 0016).

## v1.7.0 — Faster dashboards and clearer account controls (2026-09-07)

- Self-service account deletion with durable file cleanup; versioned public curriculum
  catalog.
- Streamed dashboard sections, keyboard-accessible editor controls, coverage gates and
  operational runbooks.

## v1.6.0 — Verified Quiz XP and safer learning (2026-09-07)

- Server-scored quiz attempts and XP, verifiable certificates, isolated runner with Stop.
- Distributed auth/recovery budgets, versioned password hashing, durable storage
  reservations and immutable operation ledger.

## v1.5.0 — Quiz XP rewards, exam defense gate and contrast polish (2026-09-07)

- Post-quiz XP earned feedback, exam answer-key authentication gate, anonymous feedback
  telemetry.
- Sticky blurred top navigation, unified profile menu styling, elevated dark-mode input
  contrast, auto-fading feedback trigger.

---

## Compatibility and upgrade highlights

- Migrations 0001–0017 are immutable; **v1.9.0 adds none**. Apply any outstanding
  migrations before starting the app.
- Runner protocol remains `pylabs-python-v3`; deploy the runner before the app and
  refresh clients.
- No dependency, secret or environment-variable change is introduced by v1.9.0.
- v1.6.0 revoked legacy client-scored results and old sessions; verified XP/certificates
  require server-scored attempts.

See [V1_9_0_UPDATE.md](V1_9_0_UPDATE.md), [V1_7_6_UPDATE.md](V1_7_6_UPDATE.md),
[V1_7_5_UPDATE.md](V1_7_5_UPDATE.md), [CHANGELOG.md](../CHANGELOG.md) and
[TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).
