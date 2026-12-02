/**
 * Seeds an already-migrated remote D1 database through Wrangler.
 *
 * Wrangler owns Cloudflare authentication. This script never accepts account
 * IDs or API tokens and never runs schema DDL; migrations must be applied first.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { hashPassword } from "../src/lib/password";
import { requireSeedPassword } from "./seed-safety";
import {
  normalizeUsername,
  USERNAME_MAX,
  USERNAME_PATTERN,
} from "../src/lib/scoring";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Set ${name} before running the D1 admin seed.`);
  return value;
}

function sqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

/** Settings are checked before any SQL exists, so their errors are safe to show. */
let settingsChecked = false;

async function main() {
  const databaseName = required("CLOUDFLARE_D1_DATABASE_NAME");
  if (!/^[A-Za-z0-9_-]+$/.test(databaseName)) {
    throw new Error("CLOUDFLARE_D1_DATABASE_NAME contains invalid characters.");
  }
  const email = required("ADMIN_EMAIL").toLowerCase();
  const password = requireSeedPassword(process.env, "ADMIN_PASSWORD");
  const requestedUsername = normalizeUsername(
    process.env.ADMIN_USERNAME ?? email.split("@")[0],
  )
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, USERNAME_MAX);
  if (!USERNAME_PATTERN.test(requestedUsername)) {
    throw new Error("ADMIN_USERNAME must be 4–15 lowercase letters, numbers, dots, hyphens or underscores, starting with a letter.");
  }
  const name = process.env.ADMIN_NAME?.trim() || "PyLabs Admin";
  settingsChecked = true;
  const passwordHash = await hashPassword(password);
  const now = Date.now();

  const sql = `
INSERT INTO users (email, username, name, password_hash, role, active, created_at, daily_goal)
VALUES (${sqlString(email)}, ${sqlString(requestedUsername)}, ${sqlString(name)}, ${sqlString(passwordHash)}, 'admin', 1, ${now}, 2)
${process.env.SEED_UPDATE_EXISTING_ADMIN === "true" ? `ON CONFLICT(email) DO UPDATE SET
  username = excluded.username,
  name = excluded.name,
  password_hash = excluded.password_hash,
  role = 'admin',
  active = 1` : "ON CONFLICT(email) DO NOTHING"};
`;

  const temporaryDirectory = mkdtempSync(join(tmpdir(), "pylabs-d1-seed-"));
  const sqlFile = join(temporaryDirectory, "seed.sql");
  try {
    writeFileSync(sqlFile, sql, { mode: 0o600 });
    const result = spawnSync(
      "pnpm",
      ["exec", "wrangler", "d1", "execute", databaseName, "--remote", "--file", sqlFile],
      { stdio: "pipe", encoding: "utf8", shell: false },
    );
    if (result.error) throw result.error;
    if (result.status !== 0) {
      throw new Error(`Wrangler D1 seed failed with exit code ${result.status}.`);
    }
    console.log("D1 admin provisioning command completed. Existing accounts change only when SEED_UPDATE_EXISTING_ADMIN=true.");
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  if (!settingsChecked && error instanceof Error) {
    console.error(`D1 admin seed refused, nothing was written: ${error.message}`);
    if (error.message.startsWith("ADMIN_PASSWORD")) console.error("The policy: 8 to 64 characters, with a lowercase letter, an uppercase letter, a digit and a symbol.");
    process.exit(1);
  }
  console.error("D1 admin seed refused or failed. Check explicit settings and Wrangler authorization; diagnostic output is withheld because SQL may contain credential hashes.");
  process.exit(1);
});

