import { readFileSync } from "node:fs";
const target = process.argv[2] ?? "production";
const root = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
const config = target === "production" ? root : { ...root, ...root.env[target] };
const failures = [];
for (const key of ["NEXT_PUBLIC_APP_URL", "NEXT_PUBLIC_PYTHON_RUNNER_URL"]) {
  const value = config.vars[key];
  if (!value || /YOUR_|example|\.invalid/.test(value) || !value.startsWith("https://")) failures.push(`Configure ${key} for ${target}`);
  if (process.env[key] !== value) failures.push(`Build environment ${key} must exactly match Wrangler vars for ${target}`);
}
if (new URL(config.vars.NEXT_PUBLIC_APP_URL).origin === new URL(config.vars.NEXT_PUBLIC_PYTHON_RUNNER_URL).origin) failures.push("Python runner requires a separate origin");
if (!config.d1_databases?.[0]?.database_id || /^0{8}-/.test(config.d1_databases[0].database_id)) failures.push("Provision and configure D1");
if (target !== "production") {
  const others = [root, ...Object.entries(root.env).filter(([name]) => name !== target).map(([, other]) => other)];
  if (others.some((other) => other.d1_databases[0].database_id === config.d1_databases[0].database_id || other.r2_buckets[0].bucket_name === config.r2_buckets[0].bucket_name)) failures.push("Staging must use separate D1 and R2 resources");
}
const iterations = Number(config.vars.PBKDF2_ITERATIONS);
if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 600000 || config.vars.PBKDF2_VALIDATED_ITERATIONS !== config.vars.PBKDF2_ITERATIONS) failures.push("Run workerd PBKDF2 probe and configure its validated result");
if (config.vars.ALLOW_LOCAL_DATABASE || config.vars.ALLOW_LOCAL_STORAGE) failures.push("Local fallback is forbidden in Workers configuration");
for (const secret of ["ADMIN_PASSWORD", "GOOGLE_CLIENT_SECRET", "RECOVERY_PEPPER", "RATE_LIMIT_SECRET", "CRON_SECRET", "HEALTH_CHECK_TOKEN"]) if (secret in config.vars) failures.push(`${secret} belongs in Wrangler secret storage`);
// Every extra app route must be listed as an alias, which middleware redirects
// to NEXT_PUBLIC_APP_URL; uploads and telemetry only accept that origin.
const canonicalHost = new URL(config.vars.NEXT_PUBLIC_APP_URL).hostname;
const aliases = (config.vars.ALIAS_HOSTS ?? "").split(",").map((host) => host.trim()).filter(Boolean);
for (const route of config.routes ?? []) {
  const host = String(route.pattern).split("/")[0];
  if (host !== canonicalHost && !aliases.includes(host)) failures.push(`Route ${host} must redirect: add it to ALIAS_HOSTS for ${target}`);
}
const runnerRoot = JSON.parse(readFileSync("runner/wrangler.jsonc", "utf8"));
const runner = target === "production" ? runnerRoot : { ...runnerRoot, ...runnerRoot.env[target] };
const runnerOrigin = new URL(config.vars.NEXT_PUBLIC_PYTHON_RUNNER_URL).origin;
if (target === "production" && runner.workers_dev !== false) failures.push("Production runner must set workers_dev to false");
const runnerAllowed = String(runner.vars?.RUNNER_ALLOWED_ORIGINS ?? "").split(",").map((origin) => origin.trim());
if (!runnerAllowed.includes(new URL(config.vars.NEXT_PUBLIC_APP_URL).origin)) failures.push(`Runner RUNNER_ALLOWED_ORIGINS must include the ${target} app origin`);
if (runnerOrigin === new URL(config.vars.NEXT_PUBLIC_APP_URL).origin) failures.push("Python runner requires a separate origin");
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`PASS: ${target} configuration. Confirm hosted secrets, migrations, rotation and load gates in docs/DEPLOYMENT_CHECKLIST.md.`);
