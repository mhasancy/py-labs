// Decides when `script/deploy.mjs` applies pending remote D1 migrations.
//
// Expand migrations (new tables, columns, indexes) run before the Worker
// deploy, so new code never reaches a database that lacks its schema.
// Contract migrations drop objects that the currently live code may still
// read, so they run only after the new Worker is live. Each contract migration
// lists the tables it drops; deploy exports them to gitignored `backups/`
// immediately before applying it, because the drop cannot be undone.
//
// `wrangler d1 migrations apply` always applies every pending migration, so a
// contract migration cannot share a deploy with pending expand migrations.

/** Contract migrations and the tables each one drops (archived first). */
export const CONTRACT_MIGRATIONS = Object.freeze({
  "0029_drop_study_timers.sql": Object.freeze(["user_timer_records", "user_lesson_timer_off"]),
  "0038_drop_leaderboard_cache.sql": Object.freeze(["leaderboard_cache"]),
});

const MIGRATION_NAME = /\b\d{4}_[A-Za-z0-9_-]+\.sql\b/g;

/**
 * Pending migration names, in order, from `wrangler d1 migrations list` output.
 * Throws when the output is neither "nothing pending" nor a recognisable list.
 */
export function parsePendingMigrations(listOutput) {
  if (listOutput.includes("No migrations to apply")) return [];
  const names = [...new Set(listOutput.match(MIGRATION_NAME) ?? [])];
  if (names.length === 0) throw new Error("Could not read the pending migration list from wrangler.");
  return names;
}

/**
 * @returns {{ phase: "none" | "before-deploy" | "after-deploy", migrations: string[], archiveTables: string[] }}
 */
export function planMigrations(pending) {
  if (pending.length === 0) return { phase: "none", migrations: [], archiveTables: [] };
  const contract = pending.filter((name) => Object.hasOwn(CONTRACT_MIGRATIONS, name));
  if (contract.length === 0) return { phase: "before-deploy", migrations: [...pending], archiveTables: [] };
  const expand = pending.filter((name) => !Object.hasOwn(CONTRACT_MIGRATIONS, name));
  if (expand.length > 0) {
    throw new Error(
      `Pending migrations mix contract (${contract.join(", ")}) with expand (${expand.join(", ")}). ` +
        "Wrangler applies them together, so deploy cannot order them safely. Apply them by hand during a maintenance window " +
        "(docs/MIGRATION_RUNBOOK.md), after archiving the dropped tables.",
    );
  }
  const archiveTables = [...new Set(contract.flatMap((name) => CONTRACT_MIGRATIONS[name]))];
  return { phase: "after-deploy", migrations: [...pending], archiveTables };
}
