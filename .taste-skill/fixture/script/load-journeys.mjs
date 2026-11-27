/** Run complete browser journeys against synthetic staging identities. */
import { spawnSync } from "node:child_process";
const origin = process.env.E2E_BASE_URL;
if (!origin || new URL(origin).origin !== process.env.LOAD_ALLOWED_ORIGIN) throw new Error("Set E2E_BASE_URL and exact LOAD_ALLOWED_ORIGIN for authorized staging");
// Playwright exercises actual Server Action transports, authenticated cookies and CSRF.
// Shard across load generators with --shard=n/total; do not call a public-read run a 10k launch test.
const result = spawnSync("pnpm", ["exec", "playwright", "test", "tests/e2e/accounts.spec.ts", "tests/e2e/learning.spec.ts", "tests/e2e/drive.spec.ts", "tests/e2e/playground.spec.ts", "--project", "desktop", ...process.argv.slice(2)], { stdio: "inherit", env: process.env });
process.exit(result.status ?? 1);
