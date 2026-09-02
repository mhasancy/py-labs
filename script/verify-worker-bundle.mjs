import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const files = [];
function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walk(path);
    else files.push(path);
  }
}
walk(".open-next");

const failures = [];
const nativeFiles = files.filter((file) =>
  /better-sqlite3|\.node$/.test(file),
);
if (nativeFiles.length) failures.push(`native files: ${nativeFiles.join(", ")}`);

const handler = readFileSync(
  ".open-next/server-functions/default/handler.mjs",
  "utf8",
);
if (handler.includes("@aws-sdk/client-s3")) failures.push("S3 SDK in handler");
if (handler.includes("R2_ACCESS_KEY_ID")) failures.push("R2 credential path in handler");

if (failures.length) {
  for (const failure of failures) console.error(failure);
  process.exit(1);
}
console.log(
  `Worker bundle verified (${files.length} files; no native addon, S3 client, or R2 credential path).`,
);
