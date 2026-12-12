import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { parsePendingMigrations, planMigrations } from "./deploy-migrations.mjs";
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
};
function attempt(command, args) {
  const result = process.platform === "win32"
    ? spawnSync(`${command} ${args.map((a) => (a.includes(" ") || a === "" ? `"${a}"` : a)).join(" ")}`, {
        stdio: "inherit",
        env: deployEnv,
        shell: true,
      })
    : spawnSync(command, args, { stdio: "inherit", env: deployEnv });
  return result.status ?? 1;
}
function run(command, args) {
  const status = attempt(command, args);
  if (status !== 0) process.exit(status);
}
function output(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8", env: deployEnv, shell: process.platform === "win32" });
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

// analyze:bundle writes its report into the gitignored build output, not over the
// committed docs/evidence snapshot: a deploy must not leave a tracked file changed,
// or the clean-tree check above stops the next deploy.
const BUNDLE_REPORT = ".open-next/bundle-report.json";
for (const task of ["cf:types:check", "typecheck", "lint", "test:coverage:check", "docs:validate", "audit:deps", "verify", "build:cf", "verify:bundle", ["analyze:bundle", "--output", BUNDLE_REPORT], "test:worker"]) {
  run("pnpm", Array.isArray(task) ? task : [task]);
}
if (plan.phase === "before-deploy") applyMigrations();
run("pnpm", ["exec", "opennextjs-cloudflare", "deploy", "--env", target === "production" ? "" : target]);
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
