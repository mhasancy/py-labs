import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./fixture";
import { readFileSync } from "node:fs";
import { sessionTokenHash } from "@/lib/auth-security";
vi.mock("server-only", () => ({}));
const fixture = queryFixture("users");
const users = await import("@/db/queries/users");
const auth = await import("@/db/queries/auth");
afterAll(() => fixture.close());

describe("users domain primary identity contracts", () => {
  it("normalizes identities and refuses reserved placeholder addresses for sign-in", async () => {
    const user = await users.createUser({ username: "  NewName  ", name: "New Name", passwordHash: "hash", role: "admin" });
    expect(user).toMatchObject({ username: "newname", role: "learner" });
    expect(await users.getUserByIdentity(user.email)).toBeUndefined();
    expect((await users.getUserByIdentity(" NEWNAME "))?.id).toBe(user.id);
    expect((await users.getUserByIdentity("newname@mahadi.net"))?.id).toBe(user.id);
    expect((await users.getUserByIdentity("newname@mahati.net"))?.id).toBe(user.id);
    expect((await users.getUserByIdentity("LEARNER1@EXAMPLE.COM"))?.id).toBe(1);
    expect(await users.getUserById(999)).toBeUndefined();
  });
  it("finds a bounded unique username and only allows the configured operator role", async () => {
    expect(await users.uniqueUsername("learner1")).toBe("learner12");
    expect(await users.uniqueUsername("")).toBe("user");
    await expect(users.setUserRole(1, "admin")).rejects.toThrow("ADMIN_EMAIL");
    await expect(users.setUserRole(999, "admin")).rejects.toThrow("ADMIN_EMAIL");
    const operator = await users.createUser({ username: "operator", name: "Operator", email: "operator@example.com", passwordHash: "hash", role: "admin" });
    await users.setUserRole(operator.id, "learner");
    await users.setUserRole(operator.id, "admin");
    expect((await users.getUserById(operator.id))?.role).toBe("admin");
  });
  it("throttles activity touches but updates a stale account", async () => {
    fixture.sqlite.prepare("UPDATE users SET last_seen_at=0 WHERE id=1").run();
    await users.touchUser(1);
    const stamp = (await users.getUserById(1))!.lastSeenAt;
    await users.touchUser(1);
    expect((await users.getUserById(1))?.lastSeenAt).toBe(stamp);
    expect(stamp).toBeGreaterThan(Date.now() - 10_000);
  });
  it("revokes sessions when a user becomes inactive and does not restore them on reactivation", async () => {
    const token = "a".repeat(43);
    await auth.createSession(2, token);
    expect((await auth.getSessionUser(token))?.id).toBe(2);
    await users.setUserActive(2, false);
    expect(await auth.getSessionUser(token)).toBeUndefined();
    await users.setUserActive(2, true);
    expect(await auth.getSessionUser(token)).toBeUndefined();
  });
  it("refuses and prunes a session that has been idle for 30 days (F010, D6)", async () => {
    const idle = "b".repeat(43);
    const active = "c".repeat(43);
    await auth.createSession(3, idle);
    await auth.createSession(3, active);
    const day = 86_400_000;
    const age = (token: string, days: number) =>
      fixture.sqlite.prepare("UPDATE sessions SET last_seen_at = ? WHERE token = ?").run(Date.now() - days * day, sessionTokenHash(token));
    age(idle, 31);
    age(active, 29);
    expect(await auth.getSessionUser(idle)).toBeUndefined();
    expect((await auth.getSessionUser(active))?.id).toBe(3);
    await auth.pruneExpiredSessions();
    const remaining = fixture.sqlite.prepare("SELECT token FROM sessions WHERE user_id = 3").all() as { token: string }[];
    expect(remaining.map((row) => row.token)).toEqual([sessionTokenHash(active)]);
  });
  it("slides a learner session to 30 days from its last use on the throttled touch", async () => {
    const day = 86_400_000;
    const token = "s".repeat(43);
    await auth.createSession(3, token);
    const row = () => fixture.sqlite.prepare("SELECT expires_at, last_seen_at FROM sessions WHERE token = ?").get(sessionTokenHash(token)) as { expires_at: number; last_seen_at: number };
    const created = row();
    expect(created.expires_at - created.last_seen_at).toBe(30 * day);

    // Used 10 days ago and due to expire in 20: the next use slides it to 30 days from now.
    fixture.sqlite.prepare("UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE token = ?").run(Date.now() - 10 * day, Date.now() + 20 * day, sessionTokenHash(token));
    const before = Date.now();
    expect((await auth.getSessionUser(token))?.id).toBe(3);
    const slid = row();
    expect(slid.expires_at).toBeGreaterThanOrEqual(before + 30 * day);
    expect(slid.expires_at).toBeLessThanOrEqual(Date.now() + 30 * day);
    expect(slid.last_seen_at).toBeGreaterThanOrEqual(before);

    // Within the five-minute throttle nothing is written again.
    expect((await auth.getSessionUser(token))?.id).toBe(3);
    expect(row()).toEqual(slid);

    // Past its expiry the session is refused, whatever its last use.
    fixture.sqlite.prepare("UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE token = ?").run(Date.now() - 6 * 60_000, Date.now() - 1, sessionTokenHash(token));
    expect(await auth.getSessionUser(token)).toBeUndefined();
  });
  it("limits an operator session to 8 hours and 30 idle minutes", async () => {
    const operator = (await users.getUserByIdentity("operator@example.com"))
      ?? await users.createUser({ username: "operator", name: "Operator", email: "operator@example.com", passwordHash: "hash", role: "admin" });
    const [fresh, idle, old] = ["d", "e", "f"].map((c) => c.repeat(43));
    for (const token of [fresh, idle, old]) await auth.createSession(operator.id, token);
    const expiresIn = fixture.sqlite.prepare("SELECT expires_at - created_at AS ttl FROM sessions WHERE token = ?").get(sessionTokenHash(fresh)) as { ttl: number };
    expect(expiresIn.ttl).toBe(8 * 3_600_000);
    fixture.sqlite.prepare("UPDATE sessions SET last_seen_at = ? WHERE token = ?").run(Date.now() - 31 * 60_000, sessionTokenHash(idle));
    fixture.sqlite.prepare("UPDATE sessions SET created_at = ?, expires_at = ? WHERE token = ?").run(Date.now() - 9 * 3_600_000, Date.now() + 3_600_000, sessionTokenHash(old));
    expect((await auth.getSessionUser(fresh))?.id).toBe(operator.id);
    expect(await auth.getSessionUser(idle)).toBeUndefined();
    expect(await auth.getSessionUser(old)).toBeUndefined();

    // A touch refreshes the operator's activity but never slides the 8-hour expiry.
    const expiry = (fixture.sqlite.prepare("SELECT expires_at FROM sessions WHERE token = ?").get(sessionTokenHash(fresh)) as { expires_at: number }).expires_at;
    fixture.sqlite.prepare("UPDATE sessions SET last_seen_at = ? WHERE token = ?").run(Date.now() - 6 * 60_000, sessionTokenHash(fresh));
    expect((await auth.getSessionUser(fresh))?.id).toBe(operator.id);
    const after = fixture.sqlite.prepare("SELECT expires_at, last_seen_at FROM sessions WHERE token = ?").get(sessionTokenHash(fresh)) as { expires_at: number; last_seen_at: number };
    expect(after.expires_at).toBe(expiry);
    expect(after.last_seen_at).toBeGreaterThan(Date.now() - 60_000);
  });
  it("migration 0036 gives every live session 30 days from the deploy and signs nobody out", () => {
    const day = 86_400_000;
    const stamp = Date.now();
    const insert = fixture.sqlite.prepare("INSERT INTO sessions (token, user_id, created_at, expires_at, last_seen_at) VALUES (?, 3, ?, ?, ?)");
    const rows = {
      tenYear: [stamp - day, stamp + 3650 * day, stamp - day],
      idle60: [stamp - 70 * day, stamp + 3000 * day, stamp - 60 * day],
      idle100: [stamp - 120 * day, stamp + 3000 * day, stamp - 100 * day],
      expired: [stamp - 40 * day, stamp - day, stamp - 35 * day],
      short: [stamp - 3_600_000, stamp + 7 * 3_600_000, stamp - 60_000],
    } as const;
    for (const [name, [created, expires, seen]] of Object.entries(rows)) insert.run(`m0036-${name}`, created, expires, seen);
    fixture.sqlite.exec(readFileSync("migrations/0036_session_thirty_days.sql", "utf8"));
    const read = (name: string) => fixture.sqlite.prepare("SELECT expires_at, last_seen_at FROM sessions WHERE token = ?").get(`m0036-${name}`) as { expires_at: number; last_seen_at: number };
    const near = (value: number, target: number) => Math.abs(value - target) < 5_000;

    expect(near(read("tenYear").expires_at, stamp + 30 * day)).toBe(true);
    expect(read("tenYear").last_seen_at).toBe(rows.tenYear[2]);
    // Valid under the old 90-day idle limit, so it is kept alive under the new 30-day one.
    expect(near(read("idle60").expires_at, stamp + 30 * day)).toBe(true);
    expect(near(read("idle60").last_seen_at, stamp)).toBe(true);
    // Already dead under the old limit: not revived.
    expect(read("idle100").last_seen_at).toBe(rows.idle100[2]);
    expect(read("expired")).toEqual({ expires_at: rows.expired[1], last_seen_at: rows.expired[2] });
    expect(read("short").expires_at).toBe(rows.short[1]);
    fixture.sqlite.prepare("DELETE FROM sessions WHERE token LIKE 'm0036-%'").run();
  });
  it("edits display/profile/password fields and clamps a daily goal", async () => {
    await users.setUserName(3, "Changed");
    await users.setUserProfile(3, { name: "Profile Name", school: "Example School" });
    await users.setUserPassword(3, "new-hash");
    await users.setDailyGoal(3, 100);
    expect(await users.getUserById(3)).toMatchObject({ name: "Profile Name", school: "Example School", passwordHash: "new-hash", dailyGoal: 10 });
    await users.setDailyGoal(3, -100);
    expect((await users.getUserById(3))?.dailyGoal).toBe(1);
    const safe = users.toAuthUser((await users.getUserById(3))!);
    expect(safe).not.toHaveProperty("passwordHash");
    expect(safe).not.toHaveProperty("active");
  });
  it("preserves real email when renaming and updates only a reserved placeholder", async () => {
    const user = await users.createUser({ username: "placeholder", name: "Holder", passwordHash: "hash" });
    await users.setUserUsername(user.id, "renamed");
    const updated = (await users.getUserById(user.id))!;
    expect(updated.email).toContain("renamed");
    await users.setUserUsername(4, "renamed_real");
    expect((await users.getUserById(4))?.email).toBe("learner4@example.com");
    await expect(users.setUserUsername(999, "missing")).rejects.toThrow("not found");
    expect(await users.promotePlaceholderEmail(user.id, "learner4@example.com")).toBe(false);
    expect(await users.promotePlaceholderEmail(user.id, "verified@example.com")).toBe(true);
    expect(await users.promotePlaceholderEmail(user.id, "replacement@example.com")).toBe(false);
    expect(await users.promotePlaceholderEmail(999, "missing@example.com")).toBe(false);
  });
  it("clears verification on a new phone and refuses a verified-number collision", async () => {
    await users.setUserPhone(5, "+8801700000005");
    expect((await users.getUserById(5))?.phoneVerifiedAt).toBeNull();
    expect(await users.setUserVerifiedPhone(5, "+8801700000005")).toBe(true);
    expect(await users.setUserVerifiedPhone(6, "+8801700000005")).toBe(false);
    expect(await auth.verifiedPhoneBelongsToAnother("+8801700000005", 6)).toBe(true);
    expect(await auth.verifiedPhoneBelongsToAnother("+8801700000005", 5)).toBe(false);
    await users.setUserPhone(5, null);
    expect((await users.getUserById(5))?.phoneVerifiedAt).toBeNull();
  });
  it("deletes identity and cascaded state without confusing the compatibility facade", async () => {
    const oldCount = await users.countUsers();
    await users.deleteUser(6);
    expect(await users.countUsers()).toBe(oldCount - 1);
    expect(await users.getUserById(6)).toBeUndefined();
    const legacy = await import("@/lib/queries");
    const facade = await import("@/db/queries");
    expect(legacy.getUserById).toBe(users.getUserById);
    expect(facade.setUserRole).toBe(users.setUserRole);
  });
});
