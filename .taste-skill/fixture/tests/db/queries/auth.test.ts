import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./fixture";
vi.mock("server-only", () => ({}));
const fixture = queryFixture("auth");
const auth = await import("@/db/queries/auth");
const users = await import("@/db/queries/users");
afterAll(() => fixture.close());

describe("auth domain recovery and explicit OAuth ownership", () => {
  it("bounds OTP attempts, replaces proof atomically and does not increment a spent proof", async () => {
    await auth.createRecoveryCode(1, "proof-hash", 60_000);
    const proof = (await auth.findRecoveryCode(1))!;
    await Promise.all(Array.from({ length: 10 }, () => auth.countRecoveryAttempt(proof.id, -100)));
    expect((await auth.findRecoveryCode(1))?.attempts).toBe(5);
    await auth.createRecoveryCode(1, "fresh-proof", 60_000);
    expect(await auth.findRecoveryCode(1)).toMatchObject({ attempts: 0, codeHash: "fresh-proof" });
    await auth.burnRecoveryCode(proof.id);
    await auth.countRecoveryAttempt(proof.id);
    expect((await auth.findRecoveryCode(1))?.attempts).toBe(0);
    await auth.createPhoneVerificationCode(1, "+8801700000001", "hash-phone", 60_000);
    const phone = (await auth.findPhoneVerificationCode(1))!;
    await Promise.all(Array.from({ length: 10 }, () => auth.countPhoneVerificationAttempt(phone.id, -100)));
    expect((await auth.findPhoneVerificationCode(1))?.attempts).toBe(5);
    await auth.burnPhoneVerificationCode(phone.id);
    await auth.deletePhoneVerificationCodes(1);
    expect(await auth.findPhoneVerificationCode(1)).toBeUndefined();
  });
  it("escalates security recovery locks until cleared and replaces enrolled answers", async () => {
    expect(await auth.securityRecoveryLockedUntil(2)).toBeNull();
    await auth.replaceSecurityQuestions(2, [{ questionKey: "first_school", answerHash: "one" }]);
    await auth.replaceSecurityQuestions(2, [{ questionKey: "private_word", answerHash: "two" }]);
    expect(await auth.listSecurityQuestions(2)).toEqual([{ questionKey: "private_word", answerHash: "two" }]);
    for (let i = 0; i < 4; i += 1) expect(await auth.countSecurityRecoveryFailure(2)).toBe(false);
    const fifth = Date.now();
    expect(await auth.countSecurityRecoveryFailure(2)).toBe(true);
    expect(await auth.securityRecoveryLockedUntil(2)).toBeGreaterThanOrEqual(fifth + 15 * 60_000);
    // An expired lock does not restore a fresh budget: the next wrong pair locks twice as long.
    fixture.sqlite.prepare("UPDATE security_recovery_limits SET locked_until=0 WHERE user_id=2").run();
    expect(await auth.securityRecoveryLockedUntil(2)).toBeNull();
    const sixth = Date.now();
    expect(await auth.countSecurityRecoveryFailure(2)).toBe(true);
    expect(await auth.securityRecoveryLockedUntil(2)).toBeGreaterThanOrEqual(sixth + 30 * 60_000);
    for (let i = 0; i < 30; i += 1) await auth.countSecurityRecoveryFailure(2);
    expect(await auth.securityRecoveryLockedUntil(2)).toBeLessThanOrEqual(Date.now() + 30 * 86_400_000);
    await auth.clearSecurityRecoveryFailures(2);
    expect(await auth.securityRecoveryLockedUntil(2)).toBeNull();
    expect(await auth.countSecurityRecoveryFailure(2)).toBe(false);
    await auth.clearSecurityRecoveryFailures(2);
  });
  it("hands a pending recovery to the newest browser, binds approval to its reference and rejects replay", async () => {
    expect(await auth.activeAdminRecoveryState(3)).toEqual({ status: "none" });
    const request = await auth.createAdminRecoveryRequest(3, "browser-proof");
    // A look-alike request from another browser replaces the pending one
    // instead of locking the owner out, and changes its reference.
    expect(await auth.createAdminRecoveryRequest(3, "other-browser")).toMatchObject({ id: request.id, created: true, status: "pending" });
    expect(await auth.adminRecoveryPendingGrantMatches(request.id, 3, "browser-proof")).toBe(false);
    expect(await auth.adminRecoveryPendingGrantMatches(request.id, 3, "other-browser")).toBe(true);
    expect(await auth.approveAdminRecoveryRequest(request.id, 1, 60_000, "browser-")).toBe(false);
    // The owner re-requests from their browser and reads out its reference.
    expect(await auth.createAdminRecoveryRequest(3, "browser-proof")).toMatchObject({ id: request.id, created: true });
    expect(await auth.pendingAdminRecoveryCount()).toBe(1);
    expect(await auth.listAdminRecoveryRequests()).toContainEqual(expect.objectContaining({ id: request.id, userId: 3 }));
    expect(await auth.approveAdminRecoveryRequest(request.id, 1, 60_000, "other-br")).toBe(false);
    expect(await auth.approveAdminRecoveryRequest(request.id, 1, 60_000, "browser-")).toBe(true);
    expect(await auth.approveAdminRecoveryRequest(request.id, 1, 60_000, "browser-")).toBe(false);
    expect(await auth.createAdminRecoveryRequest(3, "new-browser")).toMatchObject({ created: false, status: "approved" });
    expect(await auth.adminRecoveryGrantMatches(request.id, 4, "browser-proof")).toBe(false);
    expect(await auth.consumeAdminRecoveryGrant(request.id, 3, "wrong")).toBe(false);
    expect(await auth.adminRecoveryGrantMatches(request.id, 3, "browser-proof")).toBe(true);
    expect(await auth.consumeAdminRecoveryGrant(request.id, 3, "browser-proof")).toBe(true);
    expect(await auth.consumeAdminRecoveryGrant(request.id, 3, "browser-proof")).toBe(false);
    expect(await auth.createAdminRecoveryRequest(3, "new")).toMatchObject({ created: false, status: "cooldown" });
  });
  it("expires approved requests and only rejects still-pending requests", async () => {
    const expired = await auth.createAdminRecoveryRequest(4, "expired");
    await auth.approveAdminRecoveryRequest(expired.id, 1, -1, "expired".slice(0, 8));
    expect(await auth.activeAdminRecoveryState(4)).toMatchObject({ status: "cooldown" });
    expect((await auth.latestAdminRecoveryRequest(4))?.status).toBe("expired");
    expect(await auth.rejectAdminRecoveryRequest(expired.id, 1)).toBe(false);
    const request = await auth.createAdminRecoveryRequest(5, "reject");
    expect(await auth.rejectAdminRecoveryRequest(request.id, 1)).toBe(true);
    expect(await auth.rejectAdminRecoveryRequest(request.id, 1)).toBe(false);
    fixture.sqlite.prepare("UPDATE admin_recovery_requests SET closed_at=0 WHERE id=?").run(request.id);
    expect(await auth.activeAdminRecoveryState(5)).toMatchObject({ status: "rejected" });
    expect(await auth.createAdminRecoveryRequest(5, "retry")).toMatchObject({ created: true });
  });
  it("refuses implicit password-account linking and reserved email identities", async () => {
    await expect(auth.upsertOauthUser({ provider: "google", providerAccountId: "reserved", email: "none@accounts.invalid", name: "Invalid" })).rejects.toThrow("Reserved");
    await expect(auth.upsertOauthUser({ provider: "google", providerAccountId: "existing", email: "learner1@example.com", name: "Existing" })).rejects.toThrow("Sign in");
  });
  it("creates an OAuth-only identity once and refreshes only its profile on return", async () => {
    const input = { provider: "google", providerAccountId: "google-unique", email: "oauth@example.com", name: "First" };
    const user = await auth.upsertOauthUser(input);
    expect(await auth.hasPassword(user.id)).toBe(false);
    expect(await auth.linkedProviders(user.id)).toEqual(["google"]);
    const returned = await auth.upsertOauthUser({ ...input, name: "Changed", image: "https://example.com/avatar" });
    expect(returned).toMatchObject({ id: user.id, name: "Changed", image: "https://example.com/avatar" });
    expect(await auth.hasPassword(1)).toBe(true);
    expect(await auth.hasPassword(999)).toBe(false);
    expect(await auth.linkedProviders(999)).toEqual([]);
    expect(await auth.linkOauthToUser(2, input)).toEqual({ ok: false, reason: "taken" });
  });
  it("links only to the signed-in owner and promotes only a placeholder email", async () => {
    const placeholder = await users.createUser({ username: "linkme", name: "Link Me", passwordHash: "hash" });
    const input = { provider: "google", providerAccountId: "link-id", email: "linked@example.com", name: "Linked" };
    expect(await auth.linkOauthToUser(placeholder.id, input)).toEqual({ ok: true });
    expect(await auth.linkOauthToUser(placeholder.id, input)).toEqual({ ok: true });
    expect((await users.getUserById(placeholder.id))?.email).toBe(input.email);
    expect(await auth.linkOauthToUser(2, { ...input, providerAccountId: "other-id" })).toEqual({ ok: false, reason: "email-conflict" });
  });
  it("rejects operator email drift and restores only the configured operator role", async () => {
    const input = { provider: "google", providerAccountId: "operator-id", email: "operator@example.com", name: "Operator" };
    const operator = await auth.upsertOauthUser(input);
    await users.setUserRole(operator.id, "learner");
    expect((await auth.upsertOauthUser(input)).role).toBe("admin");
    await expect(auth.upsertOauthUser({ ...input, email: "drift@example.com" })).rejects.toThrow("no longer matches");
  });
});
