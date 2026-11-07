# P4 + R3: navigation, Lab rename, course pages and redesign shell

Branch `feat/p4-r3-shell`, cut from `feat/three-courses` after P1, P2, P3 and R2 merged. One PR covers THREE_COURSE_PLAN P4 and REDESIGN_PLAN R3.

Owner decisions 2026-11-07:

- Courses: the legacy course is live; the three new courses show as locked "Coming soon" cards with their prerequisite. `/course/<unreleased id>` is 404. `/course` redirects to `/course/python-from-scratch-v1`.
- Page scope: shell (nav, footer, grid, page transition) and the new `/courses` and `/course/[courseId]` pages in Direction A. Home and module page get P4 content changes only; their visual rebuild stays in R4.
- Nav: top level Courses, Lab, Quiz, Leaderboard, Playground; "More" menu Reference, Cheat sheets, Review, Flashcards; profile menu Dashboard, XP, Certificates, Account, Files.
- Include R1 research docs (`docs/design/`, REDESIGN_PLAN R1 tick) in this PR.

## Tasks

- [x] Copy R1 docs from the latest-branches worktree.
- [x] Survey nav, footer, layout, `/practice`, `/course`, Home, module page and their tests.
- [x] Routes: `/practice` to `/lab`, `/practice/[moduleId]` to `/lab/module/[moduleId]`; permanent redirects from old paths; update every internal link, revalidate path and sitemap.
- [x] UI copy: Practice becomes Lab (labels only; code identifiers and stored exercise ids unchanged).
- [x] `/courses` course picker (Direction A).
- [x] `/course/[courseId]` course page (Direction A); `/course` redirect.
- [x] Home: course-first cards, Lab and Quiz links (content only).
- [x] Module page: course breadcrumb, Lab wording and links (content only).
- [x] R3 shell: nav with new items and More/profile menus, footer, layout grid, page transition with reduced-motion handling.
- [x] Tests: redirects, link integrity, page smoke for new routes, nav items; update existing tests and e2e/visual paths.
- [x] Docs: REDESIGN_PLAN R2/R3 ticks, THREE_COURSE_PLAN P4 tick, DESIGN_SYSTEM shell notes, AGENT_LOG, TESTING_EVIDENCE.
- [x] Gates: typecheck, lint, test, test:security, test:integration, coverage, docs:validate, build, client-secret check. Not run: e2e, visual, a11y, build:cf, worker.
- [x] Commit, push, open PR into `feat/three-courses`: [#33](https://github.com/mhasancy/py-labs/pull/33).
