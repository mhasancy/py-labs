import { readFileSync } from "node:fs";
const target = process.argv[2] ?? "production";
const root = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
const config = target === "staging" ? { ...root, ...root.env.staging } : root;
const failures = [];
for (const key of ["NEXT_PUBLIC_APP_URL", "NEXT_PUBLIC_PYTHON_RUNNER_URL"]) {
  const value = config.vars[key];
  if (!value || /YOUR_|example|\.invalid/.test(value) || !value.startsWith("https://")) failures.push(`Configure ${key} for ${target}`);
  if (process.env[key] !== value) failures.push(`Build environment ${key} must exactly match Wrangler vars for ${target}`);
}
if (new URL(config.vars.NEXT_PUBLIC_APP_URL).origin === new URL(config.vars.NEXT_PUBLIC_PYTHON_RUNNER_URL).origin) failures.push("Python runner requires a separate origin");
if (!config.d1_databases?.[0]?.database_id || /^0{8}-/.test(config.d1_databases[0].database_id)) failures.push("Provision and configure D1");
if (target === "staging" && (config.d1_databases[0].database_id === root.d1_databases[0].database_id || config.r2_buckets[0].bucket_name === root.r2_buckets[0].bucket_name)) failures.push("Staging must use separate D1 and R2 resources");
const iterations = Number(config.vars.PBKDF2_ITERATIONS);
if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 600000 || config.vars.PBKDF2_VALIDATED_ITERATIONS !== config.vars.PBKDF2_ITERATIONS) failures.push("Run workerd PBKDF2 probe and configure its validated result");
if (config.vars.ALLOW_LOCAL_DATABASE || config.vars.ALLOW_LOCAL_STORAGE) failures.push("Local fallback is forbidden in Workers configuration");
for (const secret of ["ADMIN_PASSWORD", "GOOGLE_CLIENT_SECRET", "RECOVERY_PEPPER", "RATE_LIMIT_SECRET", "CRON_SECRET", "HEALTH_CHECK_TOKEN"]) if (secret in config.vars) failures.push(`${secret} belongs in Wrangler secret storage`);
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`PASS: ${target} configuration. Confirm hosted secrets, migrations, rotation and load gates in docs/DEPLOYMENT_CHECKLIST.md.`);
