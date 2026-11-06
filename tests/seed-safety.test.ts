import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { requireSeedPassword, syntheticSeedConfiguration, type SeedEnvironment } from "../script/seed-safety";
import { seedSyntheticLearners } from "../script/seed-learners";
const directories: string[] = [];
function fixture(): SeedEnvironment {
  const directory = mkdtempSync(join(tmpdir(), "pylabs-seed-"));
  directories.push(directory);
  return { NODE_ENV: "test", SEED_ALLOW_SYNTHETIC: "true", PYLABS_DB: join(directory, "synthetic.db"), SEED_LEARNER_PASSWORD: "Synthetic-Only-9!Example" };
}
afterEach(() => { for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true }); });
describe("seed containment", () => {
  it("requires explicit opt-in, a disposable path and a strong supplied password", () => {
    const env = fixture();
    expect(() => syntheticSeedConfiguration({ ...env, SEED_ALLOW_SYNTHETIC: undefined })).toThrow("SEED_ALLOW_SYNTHETIC");
    expect(() => syntheticSeedConfiguration({ ...env, NODE_ENV: "production" })).toThrow("outside production");
    expect(() => syntheticSeedConfiguration({ ...env, PYLABS_DB: "pylabs.db" })).toThrow("absolute temporary");
    expect(() => syntheticSeedConfiguration({ ...env, SEED_LEARNER_PASSWORD: undefined })).toThrow("password policy");
    expect(() => requireSeedPassword({ ADMIN_PASSWORD: "weak" }, "ADMIN_PASSWORD")).toThrow("password policy");
  });
  it("refuses an ordinary directory even when the database filename looks synthetic", () => {
    const directory = mkdtempSync(join(tmpdir(), "ordinary-db-"));
    directories.push(directory);
    expect(() => syntheticSeedConfiguration({ ...fixture(), PYLABS_DB: join(directory, "synthetic.db") })).toThrow("pylabs-seed-");
  });
  it("never overwrites an existing file", async () => {
    const env = fixture();
    writeFileSync(env.PYLABS_DB!, "existing runtime data", { mode: 0o600 });
    await expect(seedSyntheticLearners(env)).rejects.toThrow();
    expect(readFileSync(env.PYLABS_DB!, "utf8")).toBe("existing runtime data");
  });
  it("creates useful sample views/notes without administrators, grades, certificates or unmetered files", async () => {
    const env = fixture();
    expect(await seedSyntheticLearners(env)).toEqual({ learners: 7, viewedLessons: 15 });
    const db = new Database(env.PYLABS_DB!);
    try {
      expect(db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'").get()).toEqual({ count: 0 });
      expect(db.prepare("SELECT COUNT(*) AS count FROM lesson_progress WHERE completed <> 0").get()).toEqual({ count: 0 });
      for (const table of ["quiz_attempts", "certificate_issuance", "exercise_attempts", "files", "achievements", "sessions"]) {
        expect(db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get()).toEqual({ count: 0 });
      }
      expect(db.prepare("SELECT COUNT(*) AS count FROM notes").get()).toEqual({ count: 3 });
      const hashes = db.prepare("SELECT password_hash FROM users").all() as Array<{ password_hash: string }>;
      expect(hashes.every((row) => row.password_hash.startsWith("pbkdf2_sha256_v2$") && row.password_hash !== env.SEED_LEARNER_PASSWORD)).toBe(true);
      db.prepare("UPDATE users SET role = 'admin', password_hash = 'unchanged-synthetic-hash' WHERE username = 'sample_alpha'").run();
      await expect(seedSyntheticLearners(env)).rejects.toThrow();
      expect(db.prepare("SELECT password_hash FROM users WHERE username = 'sample_alpha'").get()).toEqual({ password_hash: "unchanged-synthetic-hash" });
    } finally { db.close(); }
  });
});
