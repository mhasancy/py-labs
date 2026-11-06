# Contributing to PyLabs

[AGENTS.md](../AGENTS.md) holds the binding architecture, security, database, privacy and release rules for people and agents alike. Read it before changing code, and read the installed Next documentation before framework changes.

## Setup

Follow [Local setup](../README.md#local-setup) in the README. It covers Node, the lockfile install, local migrations, the runner assets and the two development servers.

`pnpm dev` and `pnpm build` (which `pnpm build:cf` runs) first run `script/auto-version.mjs` and `script/content.mjs`. Both can rewrite tracked files; commit that output only when it belongs to your change.

## Before you open a pull request

Run the gates that match your change. The full list is in AGENTS.md, [Release and verification](../AGENTS.md#release-and-verification); what each command covers is in the [CLAUDE.md command table](../CLAUDE.md#commands).

| Change | Run | In CI |
|---|---|---|
| Every change | `pnpm cf:types:check`, `pnpm typecheck`, `pnpm lint --max-warnings=0`, `pnpm test:coverage:check`, `pnpm test:security`, `pnpm test:integration`, `pnpm verify`, `pnpm docs:validate`, `pnpm audit:deps` | Yes |
| Worker, build or configuration | `pnpm build:cf`, `pnpm verify:bundle`, `pnpm test:worker`, one after another | Yes |
| Anything committed | `pnpm scan:secrets` after `python3 script/install-security-tools.py` (Linux x86-64 only). CI also scans the full Git history, as `pnpm secrets:history` does. | Yes |
| UI or accessibility | `pnpm test:a11y`; for a change meant to look the same, `pnpm test:visual:update` before it and `pnpm test:visual` after | No |
| Runner or Python execution | `pnpm test:runner:assets`, `pnpm test:runner:input`, `pnpm test:runner` | No |
| SQL queries or indexes | `pnpm benchmark:database` | No |
| Bundle size | `pnpm analyze:bundle` | No |
| Dependencies | `pnpm sbom:generate`; see [dependency management](../docs/DEPENDENCY_MANAGEMENT.md) | No |
| Source release | `pnpm release`, then inspect the ZIP | No |

`wrangler types` also reads local `.env*` files, so with a `.env.local` present `pnpm cf:types:check` reports drift that CI does not see, and `pnpm cf:types` would write your local variable names into `cloudflare-env.d.ts`. Run both with `CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV=false` set.

`pnpm test:coverage:check` runs the whole Vitest suite with the coverage thresholds. While iterating, scope a run with `pnpm test <path>`. Commands that share `.next` or `.open-next` must run sequentially.

## Branches and pull requests

- Branch from `main` and open the pull request against it. Keep one logical change per pull request.
- The CI workflow must be green: the `verify` job and the `secrets` job.
- Agent sessions that change files add an entry to [docs/AGENT_LOG.md](../docs/AGENT_LOG.md) in the same pull request.
- Add to [docs/TESTING_EVIDENCE.md](../docs/TESTING_EVIDENCE.md) only results you actually executed, with their scope.
- Fill in the pull request template, including the rollback note.

## Conventions the tooling enforces

- TypeScript runs in `strict` mode. `pnpm typecheck` also checks the Worker types through `tsconfig.worker.json`.
- `vp lint` (Oxlint) must report zero warnings. The type-aware promise rules in the `lint` block of `vite.config.ts` (`no-floating-promises`, `no-misused-promises`, `await-thenable`, `require-await`) catch a missing `await` on the async data layer.
- The coverage gate requires 70% lines, functions and statements, 60% branches and 95% for every metric in the password module. Do not lower thresholds or exclude files to pass; see [COVERAGE_POLICY.md](../docs/COVERAGE_POLICY.md).
- `pnpm test:security` and `pnpm test:integration` run named file lists in `package.json`. Add a new security or integration test file to that list, or CI will not run it in that gate.
- UI colour comes only from the tokens in `src/app/globals.css`, used as described in `docs/DESIGN_SYSTEM.md` (Rules for agents). `tests/theme-tokens.test.ts` fails on a colour value, a Tailwind default-palette class, an opacity modifier on a colour token, a `dark:` colour class or a pixel text size.
- No formatter is configured. `.editorconfig` sets UTF-8, LF line endings, final newlines and indentation for editors; beyond that, match the surrounding style and do not reformat lines your change does not touch.

## Where things go

| Change | Location |
|---|---|
| SQL query | `src/db/queries/<domain>.ts` for the domain that owns the data; see [server data domains](../docs/ARCHITECTURE.md#server-data-domains). Only `src/db/client.ts` talks to D1 or SQLite. |
| Schema change | A new `migrations/NNNN_name.sql` numbered after the highest existing file. Never edit an applied migration and never run DDL at runtime. |
| Query tests | `tests/db/queries/`, against real migrated SQLite rather than mocks |
| Server Action | `src/app/actions/` or `src/actions/` |
| HTTP route | `src/app/api/<path>/route.ts`, plus [openapi.yaml](../openapi.yaml) and the [API reference](../docs/API_REFERENCE.md) |
| Python runner | `runner/`. It never imports app code or holds app credentials. |
| Cloudflare binding types | `cloudflare-env.d.ts`, regenerated with `pnpm cf:types` and never edited by hand |
