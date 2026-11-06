/** Real-SQLite coverage for profile and recovery state transitions. */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";

process.env.PYLABS_DB = join(
  mkdtempSync(join(tmpdir(), "pylabs-account-recovery-")),
  "test.db",
);
vi.mock("server-only", () => ({}));

let learnerId: number;
let secondLearnerId: number;
let adminId: number;
let queries: typeof import("@/lib/queries");
let sqlite: Database.Database;

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  queries = await import("@/lib/queries");
  const stamp = Date.now();
  const add = sqlite.prepare(
    `INSERT INTO users
       (email, username, name, password_hash, role, active, created_at)
     VALUES (?, ?, ?, 'hash', ?, 1, ?)`,
  );
  learnerId = Number(
    add.run("recover1@pylabs.local", "recover1", "First", "learner", stamp)
      .lastInsertRowid,
  );
  secondLearnerId = Number(
    add.run("recover2@pylabs.local", "recover2", "Second", "learner", stamp)
      .lastInsertRowid,
  );
  adminId = Number(
    add.run("admin@example.com", "recoveryadmin", "Admin", "admin", stamp)
      .lastInsertRowid,
  );
});

describe("profile recovery queries", () => {
  it("saves optional school details with the display name", async () => {
    await queries.setUserProfile(learnerId, {
      name: "Renamed Learner",
      school: "Example School",
    });
    expect(await queries.getUserById(learnerId)).toMatchObject({
      name: "Renamed Learner",
      school: "Example School",
    });
  });

  it("does not trust a saved phone until verification and keeps verified numbers unique", async () => {
    await queries.setUserPhone(learnerId, "+8801712345678");
    expect((await queries.getUserById(learnerId))?.phoneVerifiedAt).toBeNull();
    expect(await queries.setUserVerifiedPhone(learnerId, "+8801712345678")).toBe(true);
    expect((await queries.getUserById(learnerId))?.phoneVerifiedAt).toEqual(
      expect.any(Number),
    );
    expect(
      await queries.setUserVerifiedPhone(secondLearnerId, "+8801712345678"),
    ).toBe(false);
  });

  it("stores and burns a profile-verification OTP without exposing plaintext", async () => {
    await queries.createPhoneVerificationCode(
      secondLearnerId,
      "+8801812345678",
      "hashed-code",
      60_000,
    );
    const record = await queries.findPhoneVerificationCode(secondLearnerId);
    expect(record).toBeDefined();
    if (!record) throw new Error("expected phone verification record");
    expect(record).toMatchObject({
      phone: "+8801812345678",
      codeHash: "hashed-code",
      usedAt: null,
    });
    await queries.burnPhoneVerificationCode(record.id);
    expect((await queries.findPhoneVerificationCode(secondLearnerId))?.usedAt).toEqual(
      expect.any(Number),
    );
  });

  it("replaces hashed security answers atomically and throttles failures", async () => {
    await queries.replaceSecurityQuestions(learnerId, [
      { questionKey: "first_school", answerHash: "hash-one" },
      { questionKey: "private_word", answerHash: "hash-two" },
    ]);
    expect(await queries.listSecurityQuestions(learnerId)).toEqual([
      { questionKey: "first_school", answerHash: "hash-one" },
      { questionKey: "private_word", answerHash: "hash-two" },
    ]);
    for (let attempt = 1; attempt < queries.SECURITY_MAX_ATTEMPTS; attempt += 1) {
      expect(await queries.countSecurityRecoveryFailure(learnerId)).toBe(false);
    }
    expect(await queries.countSecurityRecoveryFailure(learnerId)).toBe(true);
    expect(await queries.securityRecoveryLockedUntil(learnerId)).toEqual(
      expect.any(Number),
    );
    await queries.clearSecurityRecoveryFailures(learnerId);
    expect(await queries.securityRecoveryLockedUntil(learnerId)).toBeNull();
  });

  it("uses a browser-bound approval once, then doubles re-request cooldowns", async () => {
    const first = await queries.createAdminRecoveryRequest(
      learnerId,
      "browser-token-hash-one",
    );
    expect(first).toMatchObject({ created: true, status: "pending" });
    expect(
      await queries.approveAdminRecoveryRequest(
        first.id,
        adminId,
        60_000,
        "browser-token-hash-one".slice(0, 8),
      ),
    ).toBe(true);
    expect((await queries.activeAdminRecoveryState(learnerId)).status).toBe(
      "approved",
    );
    expect(
      await queries.adminRecoveryGrantMatches(
        first.id,
        learnerId,
        "wrong-browser-token",
      ),
    ).toBe(false);
    expect(
      await queries.adminRecoveryGrantMatches(
        first.id,
        learnerId,
        "browser-token-hash-one",
      ),
    ).toBe(true);
    expect(
      await queries.consumeAdminRecoveryGrant(
        first.id,
        learnerId,
        "browser-token-hash-one",
      ),
    ).toBe(true);
    expect(
      await queries.consumeAdminRecoveryGrant(
        first.id,
        learnerId,
        "browser-token-hash-one",
      ),
    ).toBe(false);

    const firstWait = await queries.activeAdminRecoveryState(learnerId);
    expect(firstWait.status).toBe("cooldown");
    expect((firstWait.retryAt ?? 0) - Date.now()).toBeGreaterThan(58_000);
    expect(
      await queries.createAdminRecoveryRequest(learnerId, "too-soon"),
    ).toMatchObject({ created: false, status: "cooldown" });

    sqlite
      .prepare("UPDATE admin_recovery_requests SET closed_at = ? WHERE id = ?")
      .run(Date.now() - 61_000, first.id);

    const second = await queries.createAdminRecoveryRequest(
      learnerId,
      "browser-token-hash-two",
    );
    expect(second).toMatchObject({ created: true, status: "pending" });
    expect(await queries.rejectAdminRecoveryRequest(second.id, adminId)).toBe(true);
    const secondWait = await queries.activeAdminRecoveryState(learnerId);
    expect(secondWait.status).toBe("cooldown");
    expect((secondWait.retryAt ?? 0) - Date.now()).toBeGreaterThan(118_000);
  });
});
