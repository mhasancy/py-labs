import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import type Database from "better-sqlite3";

const MIGRATION_TABLE = "_pylabs_migrations";
// Pre-rebrand standalone SQLite databases tracked applied migrations here. The
// name is retained only so an existing database adopts the new ledger instead of
// replaying every migration; no new row is ever written under the legacy name.
const LEGACY_MIGRATION_TABLE = "_pyquest_migrations";

/**
 * Renames the legacy ledger in place when a database predates the rebrand.
 * Runs before create/read so an already-migrated database keeps its history.
 */
function adoptLegacyLedger(database: Database.Database): void {
  const legacy = database
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?")
    .get(LEGACY_MIGRATION_TABLE);
  if (!legacy) return;
  const current = database
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?")
    .get(MIGRATION_TABLE);
  if (current) return;
  database.exec(`ALTER TABLE ${LEGACY_MIGRATION_TABLE} RENAME TO ${MIGRATION_TABLE}`);
}

export function migrationFiles(directory = resolve("migrations")): string[] {
  return readdirSync(directory)
    .filter((name) => /^\d+_.+\.sql$/.test(name))
    .sort((a, b) => a.localeCompare(b));
}

/** Applies the exact SQL files Wrangler applies to D1 to a local SQLite file. */
export function applyLocalMigrations(
  database: Database.Database,
  directory = resolve("migrations"),
): string[] {
  database.pragma("foreign_keys = ON");
  adoptLegacyLedger(database);
  database.exec(
    `CREATE TABLE IF NOT EXISTS ${MIGRATION_TABLE} (
       name TEXT PRIMARY KEY,
       applied_at INTEGER NOT NULL
     )`,
  );
  const applied = new Set(
    (database.prepare(`SELECT name FROM ${MIGRATION_TABLE}`).all() as Array<{ name: string }>).map(
      (row) => row.name,
    ),
  );
  const completed: string[] = [];

  for (const name of migrationFiles(directory)) {
    if (applied.has(name)) continue;
    const sql = readFileSync(resolve(directory, name), "utf8");
    database.transaction(() => {
      if (name === "0007_notifications_version_index.sql") {
        database.exec(`UPDATE notifications SET version=NULL WHERE version IS NOT NULL
          AND id NOT IN (SELECT MIN(id) FROM notifications WHERE version IS NOT NULL GROUP BY version)`);
      }
      database.exec(sql);
      database
        .prepare(`INSERT INTO ${MIGRATION_TABLE} (name, applied_at) VALUES (?, ?)`)
        .run(name, Date.now());
    })();
    completed.push(name);
  }
  return completed;
}
