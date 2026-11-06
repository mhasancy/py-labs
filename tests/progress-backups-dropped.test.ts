/** Audit F007: after migrating, no backup_* copy of learner data remains. */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { describe, expect, it } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";

describe("progress backup tables", () => {
  it("are gone after every migration is applied", () => {
    const db = new Database(join(mkdtempSync(join(tmpdir(), "pylabs-f007-")), "test.db"));
    applyLocalMigrations(db);
    const left = db.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'backup\\_%' ESCAPE '\\'").all();
    expect(left).toEqual([]);
    db.close();
  });
});
