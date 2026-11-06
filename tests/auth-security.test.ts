import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, afterAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";
vi.mock("server-only", () => ({}));
const directory = mkdtempSync(join(tmpdir(), "pylabs-auth-security-"));
process.env.PYLABS_DB = join(directory, "auth.db");
let sqlite: Database.Database;
let queries: typeof import("@/lib/queries");
let auth: typeof import("@/lib/auth-security");
let userId: number;
beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  queries = await import("@/lib/queries");
  auth = await import("@/lib/auth-security");
  userId = (await queries.createUser({ username: "securelearner", name: "Synthetic Learner", passwordHash: "initial-hash" })).id;
});
afterAll(async () => {
  (await import("@/db/client")).closeLocalDb();
  sqlite.close();
  rmSync(directory, { recursive: true, force: true });
});
describe("atomic authentication security", () => {
  it("stores only a digest of a bearer token and enforces session expiration", async () => {
    const token = "A".repeat(43);
    await queries.createSession(userId, token);
    const row = sqlite.prepare("SELECT token FROM sessions WHERE user_id = ?").get(userId) as { token: string };
    expect(row.token).toBe(auth.sessionTokenHash(token));
    expect(row.token).not.toBe(token);
    expect((await queries.getSessionUser(token))?.id).toBe(userId);
    sqlite.prepare("UPDATE sessions SET expires_at = ?").run(Date.now() - 1000);
    expect(await queries.getSessionUser(token)).toBeUndefined();
  });
  it("permits exactly one concurrent OTP reset and revokes every competing proof/session", async () => {
    await queries.createSession(userId, "B".repeat(43));
    await queries.createRecoveryCode(userId, "otp-hmac", 60_000);
    await queries.createPhoneVerificationCode(userId, "+12025550123", "other-otp-hmac", 60_000);
    const outcomes = await Promise.all(Array.from({ length: 12 }, (_, n) => auth.resetPasswordWithOtp(userId, "otp-hmac", `reset-hash-${n}`)));
    expect(outcomes.filter(Boolean)).toHaveLength(1);
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?").get(userId)).toEqual({ n: 0 });
    expect(await queries.findRecoveryCode(userId)).toBeUndefined();
    expect(await queries.findPhoneVerificationCode(userId)).toBeUndefined();
  });
  it("caps parallel wrong-code attempts atomically and rejects a correct code after lockout", async () => {
    await queries.createRecoveryCode(userId, "new-otp", 60_000);
    const record = (await queries.findRecoveryCode(userId))!;
    await Promise.all(Array.from({ length: 20 }, () => queries.countRecoveryAttempt(record.id, 1)));
    expect((await queries.findRecoveryCode(userId))?.attempts).toBe(5);
    expect(await auth.resetPasswordWithOtp(userId, "new-otp", "forbidden-hash")).toBe(false);
  });
  it("prevents stale verified passwords from creating a session after password rotation", async () => {
    const current = (await queries.getUserById(userId))!;
    expect(await auth.changePasswordConditionally(userId, current.passwordHash, "rotated-hash")).toBe(true);
    await expect(queries.createSession(userId, "C".repeat(43), 30, current.passwordHash)).rejects.toThrow("Credentials changed");
  });
  it("spends an approved browser grant and updates credentials in one statement", async () => {
    const request = await queries.createAdminRecoveryRequest(userId, "browser-proof");
    expect(await queries.approveAdminRecoveryRequest(request.id, userId, 60_000, "browser-")).toBe(true);
    const outcomes = await Promise.all(Array.from({ length: 5 }, (_, n) => auth.resetPasswordWithAdminGrant(userId, request.id, "browser-proof", `admin-reset-${n}`)));
    expect(outcomes.filter(Boolean)).toHaveLength(1);
    expect(await queries.adminRecoveryGrantMatches(request.id, userId, "browser-proof")).toBe(false);
  });
  it("never implicitly links a verified Google mailbox to a password account", async () => {
    await queries.createUser({ username: "mailowner", name: "Synthetic", email: "owner@example.invalid", passwordHash: "hash" });
    await expect(queries.upsertOauthUser({ provider: "google", providerAccountId: "unlinked-subject", email: "owner@example.invalid", name: "Google" })).rejects.toThrow("before linking");
  });
  it("refuses promotion outside the configured operator address", async () => {
    await expect(queries.setUserRole(userId, "admin")).rejects.toThrow("Only ADMIN_EMAIL");
  });
});
