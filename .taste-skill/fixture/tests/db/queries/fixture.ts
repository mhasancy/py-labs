import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../../../script/migrations";

/** Every domain suite gets real migrations, triggers and a private local database. */
export function queryFixture(name: string) {
  const directory = mkdtempSync(join(tmpdir(), `pylabs-domain-${name}-`));
  process.env.PYLABS_DB = join(directory, "test.db");
  process.env.STORAGE_DIR = join(directory, "objects");
  process.env.ALLOW_LOCAL_DATABASE = "1";
  process.env.ADMIN_EMAIL = "operator@example.com";
  process.env.SESSION_SECRET = "domain-test-session-secret-not-a-live-credential";
  const sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  const add = sqlite.prepare(`INSERT INTO users(id,email,username,name,password_hash,role,active,created_at,last_seen_at)
    VALUES(?,?,?,?,?,'learner',1,?,?)`);
  for (let id = 1; id <= 6; id += 1) {
    add.run(id, `learner${id}@example.com`, `learner${id}`, `Learner ${id}`, "test-hash", Date.now(), Date.now());
  }
  return {
    sqlite,
    async close() {
      (await import("@/db/client")).closeLocalDb();
      sqlite.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}
