import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import type Database from "better-sqlite3";

const MIGRATION_TABLE = "_pyquest_migrations";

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
      database.exec(sql);
      database
        .prepare(`INSERT INTO ${MIGRATION_TABLE} (name, applied_at) VALUES (?, ?)`)
        .run(name, Date.now());
    })();
    completed.push(name);
  }
  return completed;
}
