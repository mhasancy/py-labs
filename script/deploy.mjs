import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
const target = process.argv[2] ?? "staging";
if (!["staging", "production"].includes(target)) throw new Error("Use staging or production");
const root = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
const config = target === "staging" ? { ...root, ...root.env.staging } : root;
const deployEnv = {
  ...process.env,
  DEPLOY_ENV: target,
  CLOUDFLARE_ENV: target === "staging" ? "staging" : "",
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? config.vars.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_PYTHON_RUNNER_URL: process.env.NEXT_PUBLIC_PYTHON_RUNNER_URL ?? config.vars.NEXT_PUBLIC_PYTHON_RUNNER_URL,
};
function run(command, args) {
  const result = process.platform === "win32"
    ? spawnSync(`${command} ${args.map((a) => (a.includes(" ") || a === "" ? `"${a}"` : a)).join(" ")}`, {
        stdio: "inherit",
        env: deployEnv,
        shell: true,
      })
    : spawnSync(command, args, { stdio: "inherit", env: deployEnv });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
run("node", ["script/deploy-preflight.mjs", target]);
for (const task of ["cf:types:check", "typecheck", "lint", "test:coverage:check", "docs:validate", "audit:deps", "verify", "build:cf", "verify:bundle", "analyze:bundle", "test:worker"]) run("pnpm", [task]);
run("pnpm", ["exec", "opennextjs-cloudflare", "deploy", ...(target === "staging" ? ["--env", "staging"] : ["--env", ""])]);
