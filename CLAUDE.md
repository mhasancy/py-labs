# PyLabs / PyQuest — Claude Developer Guide

@AGENTS.md

## Primary Reference
See [AGENTS.md](AGENTS.md) for the authoritative architecture invariants, dual runtime constraints (Cloudflare Workers vs Node), database rules, and security policies.

## Quick Command Reference
- **Start Dev Server**: `pnpm dev`
- **Compile Course Content**: `pnpm content`
- **Type Check**: `pnpm typecheck`
- **Lint (Zero Warnings)**: `pnpm lint --max-warnings=0`
- **Unit/Integration Tests**: `pnpm test`
- **Pre-deployment Verification**: `pnpm verify`
- **Build Worker**: `pnpm build:cf`
- **Preview Worker**: `pnpm preview:cf`

## Critical Reminders
1. Never import `better-sqlite3` at module scope in any runtime file.
2. Every query in `src/lib/queries.ts` must be `async` and `await`ed.
3. Passwords must use Web Crypto PBKDF2 (`src/lib/password.ts`), not bcrypt.
4. Python code executes entirely in the browser via Pyodide WebAssembly.
5. All 4 verification commands (`typecheck`, `lint`, `test`, `verify`) must pass before committing.
6. `touchUser` in `session.ts` is throttled to once per 5 minutes; never re-introduce write transactions on route navigation.
7. Route-level `loading.tsx` skeletons must accurately match their page's real UI structure.
