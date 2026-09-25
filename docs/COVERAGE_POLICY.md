# Coverage policy

The V8 gate measures production application behavior: all TypeScript modules in `src/lib`, all database behavior under `src/db` (including the driver, request sessions, summary queries and every query domain), all Server Actions in `src/actions` and `src/app/actions`, HTTP handlers under `src/app/api`, and background jobs in `src/jobs`. Only `src/db/*schema.ts` declarations are excluded from the database glob. Files in these globs count even when no test imports them. Compatibility re-exports contribute no executable statements; moved implementations are measured at their new paths.

The minimums are 70% lines, functions and statements and 60% branches across this scope. The password module separately requires 95% for all four metrics. These are enforced by Vitest and independently checked from its JSON summary. Missing reports, missing password measurements and empty reports fail the independent check. Thresholds cannot update themselves in CI.

Vitest and the analyzer share `script/coverage-policy.mjs`. The analyzer also compares the report with every file currently in that scope, recomputes percentages and totals from per-file counters, and rejects missing/extra modules or inconsistent arithmetic. `pnpm test:coverage:check` runs the complete test suite first and invokes the analyzer only after tests pass. Running the analyzer alone validates a coverage report; it does not establish that the associated test run passed or that source contents have not changed since measurement.

This is **application behavior coverage**, not a claim that 70% of every repository file or every user interaction is tested. React page/component rendering, styles, static curriculum data, schema declarations, generated Cloudflare types, vendored interpreters/editors, build scripts and tests are outside this Node/V8 measurement. Browser interaction, runner isolation and accessibility are separate Playwright gates; native Worker behavior is a separate workerd gate. No uncovered production function inside the selected modules is excluded to raise the percentage.

Run:

```sh
pnpm test:coverage
pnpm test:coverage:check
node --import tsx script/analyze-coverage.ts
```

Reports are written to `coverage/coverage-summary.json`, `coverage/coverage-final.json` and `coverage/index.html`. CI runs `pnpm test:coverage:check` in its `verify` job but does not upload these reports. Do not serve coverage HTML through the application or package test-generated credentials/data.

`tests/critical-paths.test.ts` invokes real authentication, session, learning and file actions against a newly migrated SQLite database. It uses real PBKDF2 hashes, session digests, durable quota accounting and local file bytes. The test adapts Next's cookie/header/redirect/cache boundaries and captures external SMS delivery. Tests cover complete signup-to-certificate and upload-to-revocation flows, recovery proof consumption, cross-device session revocation and the actual configured ten-attempt login budget. The eleventh attempt is refused; the suggested prompt's sixth-attempt example does not match the retained production policy.

Coverage demonstrates executed paths and guards against accidental loss of tests. It does not prove correct authorization, race freedom, realistic Cloudflare cost, screen-reader usability or 10,000 concurrent-user capacity. Keep assertion-based security and concurrency tests, browser tests, hosted load evidence and manual acceptance gates alongside it. Record measured results in `docs/TESTING_EVIDENCE.md`; never publish an invented coverage badge or a badge whose scope exceeds this policy.
