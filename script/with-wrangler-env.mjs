// NEXT_PUBLIC_* values are inlined at build time; wrangler.jsonc "vars" only exist at runtime.
// Without this, a build outside deploy.mjs inlines .env.local's loopback runner URL (or nothing),
// and the browser bridge reports "Python runner configuration is missing or invalid".
// Explicit shell values still win (e2e/local harnesses set their own).
import { runTool } from "./run-tool.mjs";
import { readFileSync } from "node:fs";
const root = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
const vars = { ...root.vars, ...root.env[process.env.CLOUDFLARE_ENV]?.vars };
const env = { ...process.env };
for (const key of ["NEXT_PUBLIC_APP_URL", "NEXT_PUBLIC_PYTHON_RUNNER_URL"]) env[key] ||= vars[key];
const [command, ...args] = process.argv.slice(2);
// runTool, not `shell: true`: no DEP0190 warning on Windows (script/run-tool.mjs).
process.exit(runTool(command, args, { stdio: "inherit", env }).status ?? 1);
