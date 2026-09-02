import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const failures = [];
const requireFile = (file) => {
  if (!existsSync(resolve(file))) failures.push(`missing ${file}`);
};

for (const file of [
  "migrations/0001_initial_schema.sql",
  "migrations/0002_admin_recovery_backfill.sql",
  "migrations/0003_drop_online_heartbeats.sql",
  "src/app/error.tsx",
  "src/app/global-error.tsx",
  "script/import-sqlite.ts",
  "wrangler.jsonc",
]) requireFile(file);

const querySource = readFileSync("src/lib/queries.ts", "utf8");
const asyncExports = querySource.match(/^export async function /gm)?.length ?? 0;
if (asyncExports < 105) failures.push(`only ${asyncExports} async query exports found`);

const clientSource = readFileSync("src/db/client.ts", "utf8");
if (/import\s+[^;\n]+from\s+["']better-sqlite3["']/.test(clientSource)) {
  failures.push("db/client.ts has a module-scope better-sqlite3 import");
}
if (!clientSource.includes("getCloudflareContext")) {
  failures.push("db/client.ts does not resolve a binding context");
}

const storageSource = readFileSync("src/lib/storage.ts", "utf8");
if (storageSource.includes("@aws-sdk/client-s3")) failures.push("storage still imports the S3 SDK");
if (!storageSource.includes("BUCKET?: R2BucketBinding")) failures.push("native BUCKET binding missing");

const packageJson = readFileSync("package.json", "utf8");
if (packageJson.includes('"@aws-sdk/client-s3"')) failures.push("S3 SDK remains a direct dependency");

const apiFiles = existsSync("src/app/api")
  ? readdirSync("src/app/api", { recursive: true }).map(String)
  : [];
if (apiFiles.some((file) => file.includes("online"))) failures.push("/api/online still exists");

const wrangler = readFileSync("wrangler.jsonc", "utf8");
for (const expected of ['"main": ".open-next/worker.js"', '"binding": "DB"', '"binding": "BUCKET"']) {
  if (!wrangler.includes(expected)) failures.push(`wrangler missing ${expected}`);
}

if (failures.length) {
  console.error("Readiness verification failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`Readiness structure verified (${asyncExports} async query exports).`);
