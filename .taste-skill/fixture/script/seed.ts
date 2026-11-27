/**
 * Creates (or refreshes) the first admin account.
 *
 * Deliberately standalone: it talks to SQLite directly instead of importing
 * `src/lib/queries.ts`, because that module is marked `server-only` and throws
 * when loaded outside Next's bundler. Keeping the seed independent also means it
 * still works if the app fails to build.
 */
import Database from "better-sqlite3";
import { applyLocalMigrations } from "./migrations";
import { requireSeedPassword } from "./seed-safety";
import { hashPassword } from "../src/lib/password";
import {
  normalizeUsername,
  USERNAME_MAX,
  USERNAME_PATTERN,
} from "../src/lib/scoring";

async function main() {
  const file = process.env.PYLABS_DB ?? "pylabs.db";
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = requireSeedPassword(process.env, "ADMIN_PASSWORD");
  if (!email || !password) {
    throw new Error(
      "Set ADMIN_EMAIL and ADMIN_PASSWORD before running the admin seed.",
    );
  }
  // The operator identity is supplied explicitly; derive only the login handle.
  const requestedUsername = normalizeUsername(
    process.env.ADMIN_USERNAME ?? email.split("@")[0],
  )
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, USERNAME_MAX);
  const username = USERNAME_PATTERN.test(requestedUsername)
    ? requestedUsername
    : "admin";
  const name = process.env.ADMIN_NAME ?? "PyLabs Admin";

  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  applyLocalMigrations(db);

  try {
    const hash = await hashPassword(password);

    const existing = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(email) as { id: number } | undefined;

    if (existing) {
      if (process.env.SEED_UPDATE_EXISTING_ADMIN !== "true") throw new Error("Existing admin refresh requires SEED_UPDATE_EXISTING_ADMIN=true.");
      db.prepare(
        "UPDATE users SET role = 'admin', active = 1, password_hash = ?, username = ?, name = ? WHERE id = ?",
      ).run(hash, username, name, existing.id);
      console.log("Administrator provisioning completed; credentials were not logged.");
    } else {
      // Never steal a handle a member already registered — suffix instead.
      let handle = username;
      let n = 2;
      while (
        db.prepare("SELECT 1 FROM users WHERE username = ?").get(handle)
      ) {
        const suffix = String(n++);
        handle = `${username.slice(0, USERNAME_MAX - suffix.length)}${suffix}`;
      }
      db.prepare(
        "INSERT INTO users (email, username, name, password_hash, role, active, created_at) VALUES (?, ?, ?, ?, 'admin', 1, ?)",
      ).run(email, handle, name, hash, Date.now());
      console.log("Administrator provisioning completed; credentials were not logged.");
    }
  } finally {
    db.close();
  }
}

main().catch(() => {
  console.error("Admin seed refused or failed. Check explicit administrator settings; existing accounts require an explicit refresh flag.");
  process.exit(1);
});

