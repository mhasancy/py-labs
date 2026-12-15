# PyLabs / PyLabs, developer quick reference

@AGENTS.md

[AGENTS.md](AGENTS.md) owns the v2.0 architecture, security, database, privacy and release invariants. [README.md](README.md) contains setup and the current command sequence. Read the installed Next documentation before framework changes.

## Commands

| Purpose | Command |
|---|---|
| Development / content | `pnpm dev`, `pnpm content`, independent `pnpm runner:dev` |
| Type/lint/behavior | `pnpm typecheck`, `pnpm lint --max-warnings=0`, `pnpm test` |
| Security and integration | `pnpm test:security`, `pnpm test:integration`, `pnpm verify` |
| Coverage and API contracts | `pnpm test:coverage:check`, `pnpm docs:validate` |
| Browser accessibility and isolation | `pnpm test:a11y`, `pnpm test:runner` |
| R7 browser passes | `pnpm test:keyboard`, `pnpm test:motion`, `pnpm test:mobile`, `pnpm test:lighthouse` (all: `pnpm test:verification`); routes in `tests/verification/routes.ts` |
| Actual Worker boundaries | `pnpm build:cf`, `pnpm verify:bundle`, `pnpm analyze:bundle`, `pnpm test:worker` |
| UI speed and layout audit | `pnpm audit:ui:serve` (throwaway database, port 3310), then `pnpm audit:ui [paths]` |
| SQL measurements | `pnpm benchmark:database` |
| Supply chain and packaging | `pnpm audit:deps`, `pnpm sbom:generate`, `pnpm scan:secrets`, `pnpm release` |

## Architecture quick reference

- **Two origins, hard boundary.** The Next.js app (D1/R2/session cookies, auth, everything server-owned) and the Python runner Worker (`runner/`, deployed separately) never share code, credentials, or bindings. The runner only receives bounded code/stdin/run params over postMessage and returns output; it has no D1/R2 access. Never import app server code into `runner/`.
- **Database domains live in `src/db/queries/`**, one file per bounded context: `users`, `auth`, `sessions`, `learning`, `analytics`, `files`, `messages`, `certificates`, `admin`, `user-record`, `shared`. A new query belongs in the domain that owns that data, not a new top-level file. `index.ts` is a compatibility re-export barrel, internal domains must not import through it (avoids cycles). `src/lib/queries.ts` / `src/db/queries.ts` are legacy re-export shims for old callers; don't add real logic there.
- **One driver boundary:** `src/db/client.ts` is the only place that touches D1/SQLite directly (`getDb`, `rawGet`, `rawAll`, `rawRun`, atomic/batch helpers). Domain modules call these, never `env.DB` directly.
- **Primary vs read-session split:** `getDb`/`rawGet`/`rawRun` are the primary, authoritative path, use for anything touching auth, sessions, quotas, file grants, XP/certificate awards, or leaderboard eligibility. `getReadDb`/`rawReadGet`/`rawReadAll` use request-scoped D1 Sessions and exist only for display-consistency reads (e.g. a progress DTO, recent-history list) where slightly-stale data is acceptable, never for a decision that grants access or credit.
- **Server Actions** live in `src/app/actions/` (one module per area: admin, auth, feedback, files, learn, messages, playground, …) and `src/actions/quiz-submit.ts`; they call into `src/db/queries/*`, not raw SQL (the only direct database call left in an action is the feedback insert, tracked as known debt in `docs/ARCHITECTURE.md`).
- Curriculum content pipeline: `pnpm content` runs `script/content.mjs` (also runs automatically via `predev`/`prebuild`) to regenerate lesson/curriculum JSON consumed by the app, re-run it after editing source curriculum files.

## Common tasks, where things go

| Task | Location |
|---|---|
| New DB migration | `migrations/00XX_name.sql`, next sequence number after the highest existing (check `migrations/` for the current max); migrations are immutable once applied, never edit a past one |
| New/changed query | `src/db/queries/<owning-domain>.ts` (see domain table in `docs/ARCHITECTURE.md`) |
| New API route | `src/app/api/<path>/route.ts` |
| New Server Action | the owning module in `src/app/actions/` (or `src/actions/`) |
| Runner/Python sandbox change | `runner/`, remember it cannot import app code or hold app credentials |
| Any UI or styling change | Read `docs/DESIGN_SYSTEM.md` § Rules for agents, § Speed and § Definition of done first; colours live in `src/app/globals.css` |
| Cloudflare env/bindings | `cloudflare-env.d.ts` (regenerate via `pnpm cf:types`, never hand-edit) |
| New page, feature or menu link | Add or update its entry in `src/lib/guide/entries.ts` (shown on `/guide`) in the same change; `tests/guide-coverage.test.ts` fails while a page route or menu link has no entry |
| Product roadmap work (feature visibility, search, guide, practice tools, quizzes, new content, classes, sharing) | Current: read `docs/FEATURE_VISIBILITY_REVIEW_2026-12-14.md` (findings, owner questions R1 to R7) and `docs/superpowers/plans/2026-12-14-feature-visibility-and-depth.md` (tasks V0 to V17, with owner gates; V0 is a production fault, do it first). Background: `docs/COMPETITOR_REVIEW_2026-12.md` and its plan (T1 to T18, all shipped). Tick the plan's boxes as tasks land |

## Agent skills

### Issue tracker

GitHub issues tracked via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` at root, ADRs in `docs/adr/`). See `docs/agents/domain.md`.

## Testing

- `pnpm test` runs the full Vitest suite; scope to one file with `pnpm test <path-or-pattern>` (e.g. `pnpm test tests/db/queries/users.test.ts`) or by name with `pnpm test -t "<test name>"`.
- `pnpm test:security` and `pnpm test:integration` run named, curated file lists (see `package.json` scripts), not directory globs, so a new security/integration test file must be added to the script string to be included in CI gates.
- Database tests run against real migrated SQLite (`tests/db/queries/`), not mocks, follow that pattern for new query tests.
- Coverage gate (`pnpm test:coverage:check`) covers `src/lib`, db, actions, API routes and jobs: 70% lines/functions/statements, 60% branches, 95% for every metric in the password module. Don't lower thresholds or exclude files to pass.

## Critical reminders

- Code that calls a library or platform API is written against Context7 docs for the pinned version (AGENTS.md "Library documentation (Context7)"); installed package docs win on conflict.
- Native D1/R2 bindings are mandatory in Workers. Never statically import the local SQLite addon into app runtime code or hold an asynchronous transaction open around R2.
- Database I/O queries live in `src/db/queries/` domain modules and must be awaited. Compatibility exports do not justify rebuilding a monolithic implementation.
- Session/permission/revocation, quota and assessment decisions remain primary. Request-scoped read sessions and bookmarks are display consistency tools, never authorization or a cross-user cache.
- New password hashes are versioned PBKDF2 with an actually validated work factor. Existing bcrypt/PBKDF2 hashes verify and upgrade through the controlled legacy path.
- Learner Python runs only in a separate-origin disposable browser worker with exact bridge validation and Stop/watchdogs. Browser checks do not earn verified mastery XP.
- Preserve immutable migrations, durable storage ledgers/outboxes, linked-feedback erasure and account-summary cascades. Never restore exposed sessions or erase consumed quota counters.
- Only public projected curriculum/static assets are publicly cached. Keep authenticated HTML, private files, mutations and errors private/no-store.
- Report executed results and their scope honestly. Automated coverage, local workerd or axe results do not prove hosted capacity, regional replication, alert delivery, legal compliance or assistive-technology usability.
- Any UI edit uses the design tokens: read `docs/DESIGN_SYSTEM.md` § Rules for agents first. Colour only from the token families and neutrals defined in `src/app/globals.css`; text and space only from the roles in `src/app/system.css` (no `text-lg`, `leading-*`, `font-bold`, `p-5`, `space-y-8`); no hex values, Tailwind default-palette classes, opacity modifiers on colour tokens, `dark:` colour classes or pixel text sizes. `tests/theme-tokens.test.ts` fails otherwise.
- Before any work, write the list of tasks you will do in a relevant .md and update it after each finished task (see AGENTS.md "Agent task list"); pass this rule to subagents.
- **Subagent model policy (standing rule).** Every subagent, including ones spawned by subagents, uses the cheapest model that is enough: Haiku 5.5 (`model: "haiku"`) by default, Sonnet 5.5 (`model: "sonnet"`) only where Haiku 5.5 is not enough. Never Opus or Fable for subagents. Always run subagents in default permission mode (no bypass/auto/plan overrides). Pass this rule, and the "Agent task list" rule, in every subagent prompt.
- Every session that changes files adds an entry to `docs/AGENT_LOG.md` (template inside) in the same change; results still go only to `docs/TESTING_EVIDENCE.md`.
- The guide (`/guide`) explains every feature: who can use it, where it is and the steps. A new or changed feature, page, limit or button name updates its entry in `src/lib/guide/entries.ts` in the same change. Numbers the server enforces come in through `src/lib/guide/limits.ts`, so never type a limit into an entry by hand.

<!-- rtk-instructions v2 -->
# RTK (Rust Token Killer) - Token-Optimized Commands

## Golden Rule

**Always prefix commands with `rtk`**. If RTK has a dedicated filter, it uses it. If not, it passes through unchanged. This means RTK is always safe to use.

**Important**: Even in command chains with `&&`, use `rtk`:
```bash
# ❌ Wrong
git add . && git commit -m "msg" && git push

# ✅ Correct
rtk git add . && rtk git commit -m "msg" && rtk git push
```

## RTK Commands by Workflow

### Build & Compile (80-90% savings)
```bash
rtk cargo build         # Cargo build output
rtk cargo check         # Cargo check output
rtk cargo clippy        # Clippy warnings grouped by file (80%)
rtk tsc                 # TypeScript errors grouped by file/code (83%)
rtk lint                # ESLint/Biome violations grouped (84%)
rtk prettier --check    # Files needing format only (70%)
rtk next build          # Next.js build with route metrics (87%)
```

### Test (60-99% savings)
```bash
rtk cargo test          # Cargo test failures only (90%)
rtk go test             # Go test failures only (90%)
rtk jest                # Jest failures only (99.5%)
rtk vitest              # Vitest failures only (99.5%)
rtk playwright test     # Playwright failures only (94%)
rtk pytest              # Python test failures only (90%)
rtk rake test           # Ruby test failures only (90%)
rtk rspec               # RSpec test failures only (60%)
rtk test <cmd>          # Generic test wrapper - failures only
```

### Git (59-80% savings)
```bash
rtk git status          # Compact status
rtk git log             # Compact log (works with all git flags)
rtk git diff            # Compact diff (80%)
rtk git show            # Compact show (80%)
rtk git add             # Ultra-compact confirmations (59%)
rtk git commit          # Ultra-compact confirmations (59%)
rtk git push            # Ultra-compact confirmations
rtk git pull            # Ultra-compact confirmations
rtk git branch          # Compact branch list
rtk git fetch           # Compact fetch
rtk git stash           # Compact stash
rtk git worktree        # Compact worktree
```

Note: Git passthrough works for ALL subcommands, even those not explicitly listed.

### GitHub (26-87% savings)
```bash
rtk gh pr view <num>    # Compact PR view (87%)
rtk gh pr checks        # Compact PR checks (79%)
rtk gh run list         # Compact workflow runs (82%)
rtk gh issue list       # Compact issue list (80%)
rtk gh api              # Compact API responses (26%)
```

### JavaScript/TypeScript Tooling (70-90% savings)
```bash
rtk pnpm list           # Compact dependency tree (70%)
rtk pnpm outdated       # Compact outdated packages (80%)
rtk pnpm install        # Compact install output (90%)
rtk npm run <script>    # Compact npm script output
rtk npx <cmd>           # Compact npx command output
rtk prisma              # Prisma without ASCII art (88%)
rtk uv run <cmd>        # Compact uv project command output
```

### Files & Search (60-75% savings)
```bash
rtk ls <path>           # Tree format, compact (65%)
rtk read <file>         # Code reading with filtering (60%)
rtk grep <pattern>      # Search grouped by file (75%). Format flags (-c, -l, -L, -o, -Z) run raw.
rtk find <pattern>      # Find grouped by directory (70%)
```

### Analysis & Debug (70-90% savings)
```bash
rtk err <cmd>           # Filter errors only from any command
rtk log <file>          # Deduplicated logs with counts
rtk json <file>         # JSON structure without values
rtk deps                # Dependency overview
rtk env                 # Environment variables compact
rtk summary <cmd>       # Smart summary of command output
rtk diff                # Ultra-compact diffs
```

### Infrastructure (85% savings)
```bash
rtk docker ps           # Compact container list
rtk docker images       # Compact image list
rtk docker logs <c>     # Deduplicated logs
rtk kubectl get         # Compact resource list
rtk kubectl logs        # Deduplicated pod logs
```

### Network (65-70% savings)
```bash
rtk curl <url>          # Compact HTTP responses (70%)
rtk wget <url>          # Compact download output (65%)
```

### Meta Commands
```bash
rtk gain                # View token savings statistics
rtk gain --history      # View command history with savings
rtk discover            # Analyze Claude Code sessions for missed RTK usage
rtk proxy <cmd>         # Run command without filtering (for debugging)
rtk init                # Add RTK instructions to CLAUDE.md
rtk init --global       # Add RTK to ~/.claude/CLAUDE.md
```

## Token Savings Overview

| Category | Commands | Typical Savings |
|----------|----------|-----------------|
| Tests | vitest, playwright, cargo test | 90-99% |
| Build | next, tsc, lint, prettier | 70-87% |
| Git | status, log, diff, add, commit | 59-80% |
| GitHub | gh pr, gh run, gh issue | 26-87% |
| Package Managers | pnpm, npm, npx | 70-90% |
| Files | ls, read, grep, find | 60-75% |
| Infrastructure | docker, kubectl | 85% |
| Network | curl, wget | 65-70% |

Overall average: **60-90% token reduction** on common development operations.
<!-- /rtk-instructions -->

## Windows Shell Compatibility

This project is commonly used from Windows PowerShell. RTK's `ls` and `rg` wrappers currently fail when their external Unix-style binaries are absent from PATH. Use verified wrappers such as `rtk git`, `rtk pnpm`, and `rtk read`; for listing/search, use PowerShell `Get-ChildItem` and `Select-String` unless `ls.exe`/`rg.exe` are available.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
