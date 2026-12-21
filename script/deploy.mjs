import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { parsePendingMigrations, planMigrations } from "./deploy-migrations.mjs";
import { runTool } from "./run-tool.mjs";
const target = process.argv[2] ?? "staging";
if (!["staging", "production"].includes(target)) throw new Error("Use staging or production");
const root = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
const config = target === "production" ? root : { ...root, ...root.env[target] };
const deployEnv = {
  ...process.env,
  DEPLOY_ENV: target,
  CLOUDFLARE_ENV: target === "production" ? "" : target,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? config.vars.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_PYTHON_RUNNER_URL: process.env.NEXT_PUBLIC_PYTHON_RUNNER_URL ?? config.vars.NEXT_PUBLIC_PYTHON_RUNNER_URL,
  // Redocly CLI ships weekly; its "new version" box in docs:validate is not a deploy result.
  REDOCLY_SUPPRESS_UPDATE_NOTICE: "true",
};
// runTool starts pnpm and git without `shell: true` on Windows too, so Node
// prints no DEP0190 warning and arguments such as `--env ""` reach the tool intact.
function attempt(command, args, env = deployEnv) {
  return runTool(command, args, { stdio: "inherit", env }).status ?? 1;
}
function run(command, args, env) {
  const status = attempt(command, args, env);
  if (status !== 0) process.exit(status);
}
function output(command, args) {
  const result = runTool(command, args, { encoding: "utf8", env: deployEnv });
  if (result.status !== 0) { process.stderr.write(result.stderr ?? ""); process.exit(result.status ?? 1); }
  return `${result.stdout ?? ""}${result.stderr ?? ""}`;
}
run("node", ["script/deploy-preflight.mjs", target]);
// Deploy exactly what is committed: a dirty tree is not reproducible.
if (output("git", ["status", "--porcelain", "--untracked-files=no"]).trim()) {
  console.error("Commit or stash tracked changes before deploying.");
  process.exit(1);
}
// Pending remote migrations are applied by this script, ordered by
// script/deploy-migrations.mjs: expand migrations before the Worker deploy (code
// must not reach a database that lacks its schema), contract migrations after it
// (the live code may still read what they drop). Planning happens before the
// gates so an unsafe mix fails early. See docs/MIGRATION_RUNBOOK.md.
const envArgs = target === "production" ? [] : ["--env", target];
const listPending = () => parsePendingMigrations(output("pnpm", ["exec", "wrangler", "d1", "migrations", "list", "DB", "--remote", ...envArgs]));
let plan;
try {
  plan = planMigrations(listPending());
} catch (error) {
  console.error(`${target}: ${error.message}`);
  process.exit(1);
}
if (plan.phase !== "none") console.log(`${target} D1 pending migrations (${plan.phase}): ${plan.migrations.join(", ")}`);

function applyMigrations() {
  // The bookmark printed here is the Time Travel restore point from just before the change.
  run("pnpm", ["exec", "wrangler", "d1", "time-travel", "info", "DB", ...envArgs]);
  run("pnpm", ["exec", "wrangler", "d1", "migrations", "apply", "DB", "--remote", ...envArgs]);
  const left = listPending();
  if (left.length > 0) {
    console.error(`${target} D1 still has unapplied migrations: ${left.join(", ")}`);
    process.exit(1);
  }
}

// analyze:bundle writes its report into the gitignored build folder, so a deploy
// never changes the tracked evidence file and the next deploy still starts clean.
for (const task of ["cf:types:check", "typecheck", "lint", "test:coverage:check", "docs:validate", "audit:deps", "verify", "build:cf", "verify:bundle", ["analyze:bundle", "--output", ".open-next/bundle-report.json"], "test:worker"]) {
  run("pnpm", Array.isArray(task) ? task : [task]);
}
// Public pages built once here and shipped as static assets, so visitors skip the
// render (docs/PUBLIC_PAGE_CACHING.md, "Built pages"). Uses the bundle test:worker just made.
run("node", ["--import", "tsx", "script/prerender-guest-pages.mjs", target]);
if (plan.phase === "before-deploy") applyMigrations();
// OpenNext starts wrangler with `shell: true` and an argument list (it escapes
// the arguments itself), which makes Node print DEP0190 on every deploy. Hide
// only that warning, only for this step; our own scripts no longer trigger it.
const openNextEnv = { ...deployEnv, NODE_OPTIONS: [deployEnv.NODE_OPTIONS, "--disable-warning=DEP0190"].filter(Boolean).join(" ") };
run("pnpm", ["exec", "opennextjs-cloudflare", "deploy", "--env", target === "production" ? "" : target], openNextEnv);
if (plan.phase === "after-deploy") {
  // The drop is irreversible: archive the tables as they are now, then apply.
  // backups/ is gitignored; move the file to access-controlled storage.
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const archive = `backups/${target}-${plan.migrations.map((name) => name.slice(0, 4)).join("-")}-archive-${stamp}.sql`;
  mkdirSync("backups", { recursive: true });
  const tableArgs = plan.archiveTables.flatMap((table) => ["--table", table]);
  console.log(`The new Worker is live. Archiving ${plan.archiveTables.join(", ")} to ${archive}, then applying ${plan.migrations.join(", ")}.`);
  const exported = attempt("pnpm", ["exec", "wrangler", "d1", "export", "DB", "--remote", ...envArgs, ...tableArgs, "--output", archive, "-y"]);
  const archived = exported === 0 && existsSync(archive) && statSync(archive).size > 0
    && plan.archiveTables.every((table) => readFileSync(archive, "utf8").includes(table));
  if (!archived) {
    console.error(`Archive failed, so ${plan.migrations.join(", ")} was NOT applied. The new Worker is live and does not need it; archive the tables, then run pnpm db:migrate:d1${target === "production" ? "" : `:${target}`}.`);
    process.exit(1);
  }
  applyMigrations();
}
