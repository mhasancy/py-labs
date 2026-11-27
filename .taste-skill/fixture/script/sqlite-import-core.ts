import type Database from "better-sqlite3";
import { normalizeUsername, usernameFromEmail } from "../src/lib/scoring";

function columns(database: Database.Database, table: string): Set<string> {
  return new Set(
    (database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map(
      (entry) => entry.name,
    ),
  );
}

function addColumn(
  database: Database.Database,
  table: string,
  definition: string,
): void {
  const name = definition.split(/\s+/, 1)[0];
  if (!columns(database, table).has(name)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
  }
}

/**
 * Normalises an operator-supplied legacy SQLite copy before rows are exported.
 * This function only mutates the disposable working copy made by the import
 * command; it is never called by the application and never touches the source.
 */
export function upgradeLegacySqliteForImport(database: Database.Database): void {
  addColumn(database, "users", "username TEXT");
  addColumn(database, "users", "image TEXT");
  addColumn(database, "users", "school TEXT");
  addColumn(database, "users", "phone TEXT");
  addColumn(database, "users", "phone_verified_at INTEGER");

  const users = database
    .prepare("SELECT id, email, username FROM users ORDER BY id")
    .all() as Array<{ id: number; email: string; username: string | null }>;
  const used = new Set(users.map((user) => user.username).filter(Boolean) as string[]);
  const update = database.prepare("UPDATE users SET username = ? WHERE id = ?");
  for (const user of users) {
    if (user.username) continue;
    const base = normalizeUsername(usernameFromEmail(user.email)) || `user${user.id}`;
    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) candidate = `${base}${suffix++}`;
    update.run(candidate, user.id);
    used.add(candidate);
  }
  database.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users(username)");
  database.exec(
    `CREATE UNIQUE INDEX IF NOT EXISTS users_verified_phone_unique
     ON users(phone) WHERE phone_verified_at IS NOT NULL`,
  );

  const tables = new Set(
    (database.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map(
      (row) => row.name,
    ),
  );
  if (tables.has("admin_recovery_requests")) {
    addColumn(database, "admin_recovery_requests", "request_token_hash TEXT");
    addColumn(database, "admin_recovery_requests", "closed_at INTEGER");
    const stamp = Date.now();
    database
      .prepare(
        `UPDATE admin_recovery_requests
         SET status = 'expired', closed_at = ?
         WHERE status IN ('pending', 'approved') AND request_token_hash IS NULL`,
      )
      .run(stamp);
    database.exec(
      `UPDATE admin_recovery_requests
       SET closed_at = COALESCE(used_at, reviewed_at, expires_at, created_at)
       WHERE status IN ('used', 'rejected', 'expired') AND closed_at IS NULL`,
    );
  }
}
