import { readFileSync } from "node:fs";

const wrangler = readFileSync("wrangler.jsonc", "utf8");
if (wrangler.includes("<D1_DATABASE_ID>")) {
  console.error("Replace <D1_DATABASE_ID> in wrangler.jsonc before deployment.");
  process.exit(1);
}
console.log("Deployment configuration preflight passed.");
