import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./fixture";
vi.mock("server-only", () => ({}));
const fixture = queryFixture("admin");
const admin = await import("@/db/queries/admin");
const learning = await import("@/db/queries/learning");
const files = await import("@/db/queries/files");
const analytics = await import("@/db/queries/analytics");
afterAll(() => fixture.close());

describe("admin domain visibility and aggregate contracts", () => {
  it("paginates and searches in SQL, keeping exact summary XP and hidden overrides", async () => {
    await learning.markLessonViewed(1, "what-is-python", true);
    await learning.markLessonViewed(2, "what-is-python", true);
    expect(await admin.getLeaderboardOverride(1)).toBeNull();
    await admin.setLeaderboardOverride(1, 0);
    expect(await admin.getLeaderboardOverride(1)).toBe(0);
    const page = await admin.adminUsers(" LEARNER1 ", 100, 1);
    expect(page).toMatchObject({ total: 1, page: 1, pageSize: 10, totalPages: 1 });
    expect(page.items[0]).toMatchObject({ id: 1, showOnLeaderboard: false, xp: await analytics.xpForUser(1) });
    expect((await admin.adminUsers("does-not-exist")).items).toEqual([]);
    await admin.setLeaderboardOverride(1, 1);
    expect((await admin.adminUsers("learner1")).items[0].showOnLeaderboard).toBe(true);
  });
  it("filters the whole directory in SQL before cutting the page", async () => {
    fixture.sqlite.prepare("UPDATE users SET active = 0 WHERE id = 5").run();
    const banned = await admin.adminUsers("", 1, 10, "lastSeen", "desc", { status: "banned" });
    expect(banned.items.map((row) => row.id)).toEqual([5]);
    expect(banned.total).toBe(1);
    const active = await admin.adminUsers("", 1, 10, "lastSeen", "desc", { status: "active", role: "learner" });
    expect(active.items.some((row) => row.id === 5)).toBe(false);
    expect((await admin.adminUsers("", 1, 10, "lastSeen", "desc", { role: "admin" })).total).toBe(0);
    fixture.sqlite.prepare("UPDATE users SET email = 'learner6@accounts.invalid' WHERE id = 6").run();
    expect((await admin.adminUsers("unlinked")).items.map((row) => row.id)).toEqual([6]);
    fixture.sqlite.prepare("UPDATE users SET active = 1, email = 'learner5@example.com' WHERE id = 5").run();
    fixture.sqlite.prepare("UPDATE users SET email = 'learner6@example.com' WHERE id = 6").run();
  });
  it("returns bounded learner history and omits password hash in the basic detail DTO", async () => {
    await learning.logActivity(1, "lesson", "what-is-python");
    const detail = await admin.adminUserDetail(1);
    expect(detail?.user).toMatchObject({ id: 1, active: true });
    expect(detail?.user).not.toHaveProperty("passwordHash");
    expect(detail?.lessons).toHaveLength(1);
    expect(await admin.adminUserDetail(999)).toBeUndefined();
    expect(await admin.adminActivity(1)).toHaveLength(1);
    expect((await admin.adminActivity(1))[0]).toMatchObject({ kind: "lesson", name: "Learner 1", userId: 1 });
  });
  it("never includes unshared private filenames in admin file lists or the learner profile", async () => {
    const privateFile = await files.insertFile({ userId: 1, name: "private.py", mimeType: "text/plain", size: 7, storageKey: "domain/private", kind: "code" });
    const shared = await files.insertFile({ userId: 1, name: "shared.py", mimeType: "text/plain", size: 9, storageKey: "domain/shared", kind: "code" });
    await files.shareFileWithAdmin(shared.id);
    expect((await admin.adminFiles()).map((row) => row.id)).toEqual([shared.id]);
    expect((await admin.adminFilesForOwner(1)).map((row) => row.id)).toEqual([shared.id]);
    const profile = await admin.adminLearnerProfile(1);
    expect(profile?.files.map((row) => row.id)).toEqual([shared.id]);
    expect(profile?.fileCount).toBe(2);
    expect(profile?.files.find((row) => row.id === privateFile.id)).toBeUndefined();
    expect(profile?.modules.length).toBeGreaterThan(0);
    expect(profile?.showOnLeaderboard).toBe(true);
    expect(await admin.adminLearnerProfile(999)).toBeNull();
  });
  it("surfaces minimized feedback and deletes exactly the selected record", async () => {
    const result = fixture.sqlite.prepare("INSERT INTO feedback(user_id,message,created_at) VALUES(1,'A reproducible bug',?)").run(Date.now());
    expect(await admin.adminFeedbackCount()).toBe(1);
    expect((await admin.adminFeedbackList())[0]).toMatchObject({ userId: 1, userName: "Learner 1", message: "A reproducible bug" });
    await admin.deleteFeedbackItem(Number(result.lastInsertRowid));
    expect(await admin.adminFeedbackCount()).toBe(0);
    expect(await admin.adminFeedbackList()).toEqual([]);
  });
  it("keeps overview response keys stable for the dashboard", async () => {
    const overview = await admin.adminOverview();
    expect(overview.totals.users).toBe(6);
    expect(overview.totals.lessonsCompleted).toBe(2);
    expect(overview).toHaveProperty("signups");
    expect(overview).toHaveProperty("activityByDay");
    expect(overview).toHaveProperty("hardestQuizzes");
    expect(overview).toHaveProperty("hardestExercises");
    expect(overview).toHaveProperty("popularLessons");
  });
});
