/** Real actions, session cookies, password hashing and migrated SQLite; only framework request context is adapted. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { applyLocalMigrations } from "../script/migrations";
import { MODULES, exerciseIdsForModule, type QuizQuestion } from "@/content";
import { FULL_LESSONS as LESSONS } from "./helpers/lessons";
import { selectionFor } from "./helpers/quiz";

const boundary = vi.hoisted(() => ({
  values: new Map<string, string>(),
  headers: new Headers({ "cf-connecting-ip": "192.0.2.90" }),
  sms: [] as string[],
  phoneRecovery: true,
}));
vi.mock("server-only", () => ({}));
// The phone flow is paused in production; these tests keep it working for when it returns.
vi.mock("@/lib/recovery-channels", () => ({ get PHONE_RECOVERY_ENABLED() { return boundary.phoneRecovery; } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`REDIRECT:${path}`); } }));
vi.mock("next/headers", () => ({
  headers: async () => boundary.headers,
  cookies: async () => ({
    get: (name: string) => boundary.values.has(name) ? { value: boundary.values.get(name)! } : undefined,
    has: (name: string) => boundary.values.has(name),
    set: (name: string, value: string, options?: { maxAge?: number }) => {
      if (options?.maxAge === 0) boundary.values.delete(name); else boundary.values.set(name, value);
    },
    delete: (name: string) => boundary.values.delete(name),
  }),
}));
vi.mock("@/lib/sms", () => ({ sendSms: async (_phone: string, body: string) => { boundary.sms.push(body); } }));
const directory = mkdtempSync(join(tmpdir(), "pylabs-critical-"));
process.env.PYLABS_DB = join(directory, "critical.db");
process.env.STORAGE_DIR = join(directory, "objects");
let sqlite: Database.Database;
let auth: typeof import("@/app/actions/auth");
let session: typeof import("@/lib/session");
let learn: typeof import("@/app/actions/learn");
let quizzes: typeof import("@/actions/quiz-submit");
let files: typeof import("@/app/actions/files");
let download: typeof import("@/app/api/files/[id]/route");
let queries: typeof import("@/lib/queries");

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
const password = "Critical-flow-Password-7!";
async function signup(username: string) {
  const result = await auth.signUp(null, form({ username, name: "Flow Learner", password, confirm: password }));
  expect(result).toEqual({ ok: true, data: { redirectTo: "/dashboard" } });
  const user = await session.requireUser();
  expect(user.username).toBe(username);
  return user;
}
function correctSelections(attemptId: string, correct = true) {
  const rows = sqlite.prepare(`SELECT s.question_json FROM issued_assessment_attempts a,json_each(a.questions_json) q
    JOIN assessment_question_snapshots s ON s.curriculum_revision=a.curriculum_revision AND s.question_id=q.value
    WHERE a.id=? ORDER BY CAST(q.key AS INTEGER)`).all(attemptId) as { question_json: string }[];
  return rows.map(({ question_json }) => selectionFor(JSON.parse(question_json) as QuizQuestion, correct));
}
beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  sqlite.pragma("foreign_keys=ON");
  applyLocalMigrations(sqlite);
  [auth, session, learn, quizzes, files, download, queries] = await Promise.all([
    import("@/app/actions/auth"), import("@/lib/session"), import("@/app/actions/learn"),
    import("@/actions/quiz-submit"), import("@/app/actions/files"), import("@/app/api/files/[id]/route"), import("@/lib/queries"),
  ]);
});
beforeEach(() => {
  boundary.values.clear(); boundary.sms.length = 0;
  sqlite.prepare("DELETE FROM rate_limit_buckets").run();
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
afterAll(async () => {
  (await import("@/db/client")).closeLocalDb(); sqlite.close();
  rmSync(directory, { recursive: true, force: true });
});

describe("complete critical application paths", () => {
  it("signs up, completes lessons, finalizes an issued exam and verifies an immutable certificate", async () => {
    const user = await signup("learnflow");
    for (const lesson of LESSONS) expect((await learn.touchLesson(lesson.id, true)).ok).toBe(true);
    for (const lesson of LESSONS) {
      sqlite.prepare("INSERT INTO learning_quiz_best (user_id, scope, target_id, best_score, total, perfect, attempts) VALUES (?, 'lesson', ?, 10, 10, 1, 1)").run(user.id, lesson.id);
    }
    for (const mod of MODULES) {
      for (const exId of exerciseIdsForModule(mod)) {
        sqlite.prepare("INSERT INTO user_exercise_records (user_id, exercise_id, status, xp_awarded, created_at) VALUES (?, ?, 'solved', 5, ?)").run(user.id, exId, Date.now());
      }
      sqlite.prepare("INSERT INTO learning_quiz_best (user_id, scope, target_id, best_score, total, perfect, attempts) VALUES (?, 'module', ?, 10, 10, 1, 1)").run(user.id, mod.id);
    }
    const first = await quizzes.beginQuiz("final", "python-foundations-v1");
    expect(first.ok).toBe(true);
    if (!first.ok || !first.data) throw new Error("Expected issued final attempt");
    const submission = { attemptId: first.data.attemptId, selections: correctSelections(first.data.attemptId) };
    const completed = await learn.submitQuiz(submission);
    expect(completed.ok).toBe(true);
    const beforeReplay = await queries.progressSnapshot(user.id);
    expect((await learn.submitQuiz(submission)).ok).toBe(true);
    expect((await queries.progressSnapshot(user.id)).xp).toBe(beforeReplay.xp);
    const certificates = await import("@/lib/certificates");
    const issued = await certificates.issueCertificate(user.id, "python-foundations-v1");
    expect(issued).toBeDefined();
    expect(await certificates.verifyCertificate(issued!.id)).toMatchObject({ valid: true, recipientName: "Flow Learner", revoked: false });
    expect((await session.currentUser())?.id).toBe(user.id);
    await expect(auth.signOut()).rejects.toThrow("REDIRECT:/");
    expect(await session.currentUser()).toBeNull();
  }, 30_000);

  it("completes a quiz-completed lesson only by passing its quiz, and keeps the lock for other lessons", async () => {
    const user = await signup("quizdone");
    expect((await quizzes.beginQuiz("lesson", "syntax-comments")).ok).toBe(false);
    // A failing attempt answers a valid wrong option for every question.
    const failing = await quizzes.beginQuiz("lesson", "first-program");
    if (!failing.ok || !failing.data) throw new Error("Expected issued lesson attempt");
    const wrong = correctSelections(failing.data.attemptId, false);
    expect((await learn.submitQuiz({ attemptId: failing.data.attemptId, selections: wrong })).ok).toBe(true);
    expect((await queries.progressSnapshot(user.id)).lessons["first-program"]?.completed).toBeFalsy();
    const passing = await quizzes.beginQuiz("lesson", "first-program");
    if (!passing.ok || !passing.data) throw new Error("Expected issued lesson attempt");
    expect((await learn.submitQuiz({ attemptId: passing.data.attemptId, selections: correctSelections(passing.data.attemptId) })).ok).toBe(true);
    expect((await queries.progressSnapshot(user.id)).lessons["first-program"]?.completed).toBe(true);
  }, 30_000);

  it("uploads bytes, grants a recipient, downloads with authorization, and immediately revokes access", async () => {
    const recipient = await signup("flowfriend");
    const owner = await signup("flowowner");
    const data = new FormData(); data.set("file", new File(["print('shared')\n"], "flow.py", { type: "text/x-python" }));
    expect((await files.uploadFile(null, data)).ok).toBe(true);
    const file = (await queries.findUserFileByName(owner.id, "flow.py"))!;
    const params = { params: Promise.resolve({ id: String(file.id) }) };
    expect((await files.shareOwnFileWithUser(file.id, "flowfriend")).ok).toBe(true);
    // The Playground's Share dialog lists the grants on the owner's file (WI-19).
    expect(await files.listOwnFileShares(file.id)).toEqual({ ok: true, shares: [{ shareKey: `user:${recipient.id}`, recipientUsername: "flowfriend" }], publicLinkId: null, classes: [] });
    expect((await files.listOwnFileShares(0)).ok).toBe(false);
    await session.startSession(recipient.id);
    expect((await files.listOwnFileShares(file.id)).ok).toBe(false);
    const response = await download.GET(new Request(`https://app.example.test/api/files/${file.id}`), params);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("print('shared')\n");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const etag = response.headers.get("etag")!;
    const conditional = new Request(`https://app.example.test/api/files/${file.id}`, { headers: { "if-none-match": etag } });
    expect((await download.GET(conditional, params)).status).toBe(304);
    await session.startSession(owner.id);
    expect((await files.revokeOwnFileShare(file.id, `user:${recipient.id}`)).ok).toBe(true);
    await session.startSession(recipient.id);
    expect((await download.GET(conditional, params)).status).toBe(404);
    expect((await files.removeFile(file.id)).ok).toBe(false);
    await session.startSession(owner.id);
    expect((await files.removeFile(file.id)).ok).toBe(true);
    expect(await queries.getFile(file.id)).toBeUndefined();
  });

  it("serves active document types as opaque bytes with an ETag that does not expose the storage key (F017)", async () => {
    const owner = await signup("flowactive");
    for (const [name, type] of [["page.html", "text/html"], ["image.svg", "image/svg+xml"], ["notes.py", "text/x-python"]] as const) {
      const data = new FormData(); data.set("file", new File(["<svg onload=alert(1)>\n"], name, { type }));
      expect((await files.uploadFile(null, data)).ok).toBe(true);
      const file = (await queries.findUserFileByName(owner.id, name))!;
      const response = await download.GET(new Request(`https://app.example.test/api/files/${file.id}`), { params: Promise.resolve({ id: String(file.id) }) });
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe(name.endsWith(".py") ? file.mimeType : "application/octet-stream");
      expect(response.headers.get("content-disposition")).toContain(`attachment; filename="${name}"`);
      expect(response.headers.get("etag")).not.toContain(file.storageKey);
    }
  });

  it("enforces the deployed ten-attempt sign-in budget and denies the eleventh without creating sessions", async () => {
    const user = await signup("limitflow");
    await session.endSession();
    for (let index = 0; index < 10; index++) {
      expect(await auth.signIn(null, form({ identity: "limitflow", password: "incorrect-password" })))
        .toEqual({ ok: false, message: "That ID and password do not match." });
    }
    expect(await auth.signIn(null, form({ identity: "limitflow", password })))
      .toEqual({ ok: false, message: "Please wait before trying again." });
    expect(sqlite.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id=?").get(user.id)).toEqual({ count: 0 });
    sqlite.prepare("UPDATE rate_limit_buckets SET reset_at=0").run();
    expect(await auth.signIn(null, form({ identity: "limitflow", password, next: "https://attacker.example" })))
      .toEqual({ ok: true, data: { redirectTo: "/dashboard" } });
  });

  it("shares one sign-in budget across every alias of an account (F015)", async () => {
    sqlite.prepare("UPDATE rate_limit_buckets SET reset_at=0").run();
    await signup("aliasflow");
    await session.endSession();
    const aliases = ["aliasflow", "aliasflow@mahadi.net", "AliasFlow"];
    for (let index = 0; index < 10; index++) {
      expect(await auth.signIn(null, form({ identity: aliases[index % aliases.length], password: "incorrect-password" })))
        .toEqual({ ok: false, message: "That ID and password do not match." });
    }
    // A fresh alias used to bring a fresh budget of ten.
    expect(await auth.signIn(null, form({ identity: "aliasflow@mahati.net", password })))
      .toEqual({ ok: false, message: "Please wait before trying again." });
    sqlite.prepare("UPDATE rate_limit_buckets SET reset_at=0").run();
  });

  it("stores notes, saves practice without mastery XP, and rejects guest and forged updates", async () => {
    expect((await learn.touchLesson(LESSONS[0].id, true)).ok).toBe(false);
    expect((await quizzes.beginQuiz("final", "python-foundations-v1")).ok).toBe(false);
    expect((await learn.submitExercise({})).ok).toBe(false);
    const user = await signup("noteflow");
    const lesson = LESSONS.find(item => item.exercise?.expectedOutput !== undefined)!;
    expect((await learn.updateNote(lesson.id, "  persistent note  ")).ok).toBe(true);
    expect(await queries.getNote(user.id, lesson.id)).toBe("persistent note");
    expect((await learn.updateDailyGoal(5)).ok).toBe(true);
    expect((await learn.updateDailyGoal(99)).ok).toBe(false);
    expect((await learn.updateNote(lesson.id, "x".repeat(8001))).ok).toBe(false);
    expect((await learn.touchLesson("invented", true)).ok).toBe(false);
    // Bookmarks were removed (2026-11-27): no save action remains.
    expect("toggleSaved" in learn).toBe(false);
    expect((await learn.submitQuiz({ score: 999, correct: true })).ok).toBe(false);
    vi.mocked(revalidatePath).mockClear();
    const result = await learn.submitExercise({ lessonId: lesson.id, code: "print('practice')", reportedOutput: lesson.exercise!.expectedOutput });
    expect(result).toMatchObject({ ok: true, data: { xpAwarded: 0 } });
    expect(revalidatePath).not.toHaveBeenCalled();
    const savedPractice = await queries.progressSnapshot(user.id);
    expect(result.ok && result.data.exercises[lesson.id]).toEqual(savedPractice.exercises[lesson.id]);
    expect(savedPractice.exercises[lesson.id]?.passed).toBe(true);
    expect((await learn.submitExercise({ lessonId: lesson.id, code: "print(1)", passed: true })).ok).toBe(false);
    // Playground Runs are no longer logged (2026-12-09): no Run action remains.
    expect("logPlaygroundRun" in learn).toBe(false);
    expect((await queries.listAchievements(user.id)).length).toBeGreaterThan(0);
    expect((await learn.updateNote(lesson.id, "  ")).ok).toBe(true);
    expect(await queries.getNote(user.id, lesson.id)).toBe("");
    for (const key of ["general", "course:python-foundations-v1", "module:basics"]) {
      expect((await learn.updateNote(key, "kept")).ok).toBe(true);
      expect(await learn.getMyNote(key)).toEqual({ ok: true, data: "kept" });
    }
    expect((await learn.updateNote("module:invented", "forged")).ok).toBe(false);
    expect((await learn.getMyNote("invented")).ok).toBe(false);
    // A note whose page is gone takes no new text but can still be deleted.
    await queries.saveNote(user.id, "removed-lesson", "old");
    expect((await learn.updateNote("removed-lesson", "new")).ok).toBe(false);
    expect((await learn.updateNote("removed-lesson", "")).ok).toBe(true);
    expect(await queries.getNote(user.id, "removed-lesson")).toBe("");
  });

  it("verifies a phone before offering it for recovery and atomically spends a recovery code", async () => {
    const user = await signup("phoneflow");
    expect((await auth.startPhoneVerification(null, form({ phone: "invalid" }))).ok).toBe(false);
    expect((await auth.confirmPhoneVerification(null, form({ code: "123" }))).ok).toBe(false);
    expect((await auth.confirmPhoneVerification(null, form({ code: "123456" }))).ok).toBe(false);
    expect((await auth.startPhoneVerification(null, form({ phone: "+12025550190" }))).ok).toBe(true);
    const code = boundary.sms.at(-1)!.match(/\b\d{6}\b/)![0];
    expect((await auth.confirmPhoneVerification(null, form({ code: "000000" }))).ok).toBe(false);
    expect((await auth.confirmPhoneVerification(null, form({ code }))).ok).toBe(true);
    expect(await auth.startRecovery(null, form({ identity: "phoneflow" })))
      .toMatchObject({ stage: "methods", phone: { maskedPhone: "•••••90" } });
    expect((await auth.sendRecoveryPhoneCode(null, form({ identity: "phoneflow" }))).ok).toBe(true);
    const recoveryCode = boundary.sms.at(-1)!.match(/\b\d{6}\b/)![0];
    const next = "Rotated-critical-password-8!";
    expect((await auth.confirmRecovery(null, form({ identity: "phoneflow", code: "000000", next, confirm: next }))).ok).toBe(false);
    await expect(auth.confirmRecovery(null, form({ identity: "phoneflow", code: recoveryCode, next, confirm: next })))
      .rejects.toThrow("REDIRECT:/signin?reset=1");
    expect(await session.currentUser()).toBeNull();
    expect(await queries.findRecoveryCode(user.id)).toBeUndefined();
    expect(await session.verifyPassword(next, (await queries.getUserById(user.id))!.passwordHash)).toBe(true);
    expect((await auth.confirmRecovery(null, form({ identity: "phoneflow", code: recoveryCode, next, confirm: next }))).ok).toBe(false);
    await session.startSession(user.id);
    expect((await auth.removeMyPhone()).ok).toBe(true);
    expect((await queries.getUserById(user.id))!.phone).toBeNull();
  });

  it("requires the current password and two distinct normalized answers for security recovery", async () => {
    const user = await signup("answerflow");
    const questions = { current: password, question1: "first_school", answer1: " Blue School ", question2: "favorite_book", answer2: "A Long Book" };
    expect((await auth.updateMySecurityQuestions(null, form({ ...questions, current: "wrong-password" }))).ok).toBe(false);
    expect((await auth.updateMySecurityQuestions(null, form({ ...questions, question2: "first_school" }))).ok).toBe(false);
    expect((await auth.updateMySecurityQuestions(null, form({ ...questions, answer1: "x" }))).ok).toBe(false);
    expect((await auth.updateMySecurityQuestions(null, form(questions))).ok).toBe(true);
    const methods = await auth.startRecovery(null, form({ identity: "answerflow" }));
    expect(methods).toMatchObject({ stage: "methods", questions: [{ key: "first_school" }, { key: "favorite_book" }] });
    const next = "Questions-rotated-password-7!";
    const reset = { identity: "answerflow", question1: "first_school", answer1: "blue school", question2: "favorite_book", answer2: "a long book", next, confirm: next };
    expect((await auth.confirmSecurityRecovery(null, form({ ...reset, answer1: "wrong answer" }))).ok).toBe(false);
    await expect(auth.confirmSecurityRecovery(null, form(reset))).rejects.toThrow("REDIRECT:/signin?reset=1");
    expect(await session.currentUser()).toBeNull();
    expect(await session.verifyPassword(next, (await queries.getUserById(user.id))!.passwordHash)).toBe(true);
    await session.startSession(user.id);
    expect((await auth.updateMySecurityQuestions(null, form({ remove: "1", current: next }))).ok).toBe(true);
    expect(await queries.listSecurityQuestions(user.id)).toEqual([]);
  }, 15_000);

  it("binds administrator recovery to the requesting browser and rejects replay after a successful reset", async () => {
    const user = await signup("grantflow");
    expect((await auth.startRecovery(null, form({ identity: "grantflow" })))).toMatchObject({ stage: "methods", admin: { status: "none" } });
    expect((await auth.requestAdminRecoveryHelp(null, form({ identity: "grantflow" }))).ok).toBe(true);
    expect((await auth.requestAdminRecoveryHelp(null, form({ identity: "grantflow" }))).ok).toBe(true);
    const grantModule = await import("@/lib/admin-recovery-grant");
    const ownerCookie = boundary.values.get(grantModule.ADMIN_RECOVERY_COOKIE)!;
    boundary.values.delete(grantModule.ADMIN_RECOVERY_COOKIE);
    // Another browser sees a pending request without its reference.
    const elsewhere = await auth.startRecovery(null, form({ identity: "grantflow" }));
    expect(elsewhere).toMatchObject({ admin: { status: "pending" } });
    expect((elsewhere as { admin: { reference?: string } }).admin.reference).toBeUndefined();
    boundary.values.set(grantModule.ADMIN_RECOVERY_COOKIE, ownerCookie);
    const pending = await auth.startRecovery(null, form({ identity: "grantflow" }));
    expect(pending).toMatchObject({ admin: { status: "pending", reference: expect.stringMatching(/^[0-9A-F]{4}-[0-9A-F]{4}$/) } });
    const { normalizeAdminRecoveryReference } = await import("@/lib/recovery");
    const reference = normalizeAdminRecoveryReference((pending as { admin: { reference: string } }).admin.reference)!;
    const state = await queries.activeAdminRecoveryState(user.id);
    expect(await queries.approveAdminRecoveryRequest(state.requestId!, user.id, 60_000, "00000000")).toBe(false);
    expect(await queries.approveAdminRecoveryRequest(state.requestId!, user.id, 60_000, reference)).toBe(true);
    expect(await auth.startRecovery(null, form({ identity: "grantflow" }))).toMatchObject({ admin: { status: "approved" } });
    const grants = await import("@/lib/admin-recovery-grant");
    const cookie = boundary.values.get(grants.ADMIN_RECOVERY_COOKIE)!;
    boundary.values.delete(grants.ADMIN_RECOVERY_COOKIE);
    const next = "Grant-rotated-password-7!";
    const reset = form({ identity: "grantflow", next, confirm: next });
    expect((await auth.confirmAdminRecovery(null, reset)).ok).toBe(false);
    expect(await auth.startRecovery(null, form({ identity: "grantflow" }))).toMatchObject({ admin: { status: "approved_elsewhere" } });
    boundary.values.set(grants.ADMIN_RECOVERY_COOKIE, cookie);
    await expect(auth.confirmAdminRecovery(null, reset)).rejects.toThrow("REDIRECT:/signin?reset=1");
    expect(await grants.currentAdminRecoveryGrant()).toBeUndefined();
    expect(await session.currentUser()).toBeNull();
    expect((await auth.confirmAdminRecovery(null, reset)).ok).toBe(false);
  });

  it("validates profile and password changes, revokes other sessions, and supports sign out on all devices", async () => {
    const user = await signup("profileflow");
    expect((await auth.updateMyProfile(null, form({ name: "x" }))).ok).toBe(false);
    expect((await auth.updateMyProfile(null, form({ name: "Updated Name", school: "x".repeat(101) }))).ok).toBe(false);
    expect((await auth.updateMyProfile(null, form({ name: "Updated Name", school: "Example School" }))).ok).toBe(true);
    expect((await queries.getUserById(user.id))!.name).toBe("Updated Name");
    await queries.createSession(user.id, "competing-device-token-for-test");
    const next = "Changed-profile-password-8!";
    expect((await auth.changePassword(null, form({ current: password, next: "short", confirm: "short" }))).ok).toBe(false);
    expect((await auth.changePassword(null, form({ current: "incorrect-password", next, confirm: next }))).ok).toBe(false);
    expect((await auth.changePassword(null, form({ current: password, next, confirm: next }))).ok).toBe(true);
    expect(await queries.getSessionUser("competing-device-token-for-test")).toBeUndefined();
    expect((await session.currentUser())?.id).toBe(user.id);
    await expect(auth.signOutAllDevices()).rejects.toThrow("REDIRECT:/signin?reason=signed-out-all");
    expect(await session.currentUser()).toBeNull();
    expect((await auth.signIn(null, form({ identity: "profileflow", password: next }))).ok).toBe(true);
    sqlite.prepare("UPDATE sessions SET created_at=? WHERE user_id=?").run(Date.now() - 16 * 60_000, user.id);
    await expect(auth.removeMyPhone()).rejects.toThrow("reauthenticate");
  });

  it("refuses every phone recovery step while paused but keeps the stored number", async () => {
    const user = await signup("pausedflow");
    await queries.setUserPhone(user.id, "+12025550191");
    sqlite.prepare("UPDATE users SET phone_verified_at=? WHERE id=?").run(Date.now(), user.id);
    boundary.phoneRecovery = false;
    try {
      const sent = boundary.sms.length;
      const paused = { ok: false, message: expect.stringContaining("Phone recovery is paused") };
      expect(await auth.startPhoneVerification(null, form({ phone: "+12025550192" }))).toMatchObject(paused);
      expect(await auth.confirmPhoneVerification(null, form({ code: "123456" }))).toMatchObject(paused);
      expect(await auth.sendRecoveryPhoneCode(null, form({ identity: "pausedflow" }))).toMatchObject(paused);
      expect(await auth.confirmRecovery(null, form({ identity: "pausedflow", code: "123456" }))).toMatchObject(paused);
      expect(await auth.startRecovery(null, form({ identity: "pausedflow" }))).toMatchObject({ stage: "methods", phone: null });
      expect(boundary.sms).toHaveLength(sent);
      expect((await queries.getUserById(user.id))!.phone).toBe("+12025550191");
    } finally {
      boundary.phoneRecovery = true;
    }
  });
  it("verifies Google signatures, nonce and state before creating or explicitly linking an account", async () => {
    const google = await import("@/lib/google");
    const start = await import("@/app/api/auth/google/route");
    const callback = await import("@/app/api/auth/google/callback/route");
    const origin = "https://app.example.test";
    const request = (suffix: string) => new NextRequest(origin + suffix, { headers: boundary.headers });
    // The Google button is a form: the start is a POST, and a GET link starts nothing.
    const startForm = (fields: Record<string, string>) => new NextRequest(origin + "/api/auth/google", {
      method: "POST", headers: boundary.headers, body: new URLSearchParams(fields),
    });
    vi.stubEnv("GOOGLE_CLIENT_ID", ""); vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    expect(google.googleEnabled()).toBe(false);
    expect(() => google.createAuthRequest(origin, "/dashboard")).toThrow("not configured");
    expect((await start.POST(startForm({}))).headers.get("location")).toContain("google-unconfigured");
    const oldLink = await start.GET(request("/api/auth/google?next=/courses"));
    expect(oldLink.status).toBe(303);
    expect(oldLink.headers.get("location")).toBe(origin + "/signin?next=%2Fcourses");
    vi.stubEnv("GOOGLE_CLIENT_ID", "synthetic-google-client");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "synthetic-google-secret");
    expect(google.googleEnabled()).toBe(true);
    const { privateKey, publicKey } = await generateKeyPair("RS256");
    const jwk = { ...await exportJWK(publicKey), kid: "test-key", alg: "RS256", use: "sig" };
    let token = "";
    let tokenStatus = 200;
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "https://www.googleapis.com/oauth2/v3/certs") return Response.json({ keys: [jwk] });
      if (url === "https://oauth2.googleapis.com/token") return Response.json(token ? { id_token: token } : {}, { status: tokenStatus });
      throw new Error("Unexpected outbound test URL");
    }));
    const sign = async (claims: Record<string, unknown>) => new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: "test-key" }).setIssuer("https://accounts.google.com")
      .setAudience("synthetic-google-client").setSubject("google-flow-subject").setIssuedAt().setExpirationTime("5m").sign(privateKey);
    const exchange = { code: "synthetic-code", verifier: "test-verifier", nonce: "test-nonce", origin };
    tokenStatus = 400;
    await expect(google.exchangeCode(exchange)).rejects.toThrow("exchange failed");
    tokenStatus = 200;
    await expect(google.exchangeCode(exchange)).rejects.toThrow("no ID token");
    token = await sign({ nonce: "wrong-nonce", email: "oauth@example.invalid" });
    await expect(google.exchangeCode(exchange)).rejects.toThrow("nonce");
    token = await sign({ nonce: "test-nonce" });
    await expect(google.exchangeCode(exchange)).rejects.toThrow("email address");
    token = await sign({ nonce: "test-nonce", email: "OAuth@Example.invalid", name: "  Google Learner  ", email_verified: true, picture: "https://example.invalid/picture" });
    expect(await google.exchangeCode(exchange)).toMatchObject({ email: "oauth@example.invalid", name: "Google Learner", emailVerified: true });
    const response = await start.POST(startForm({ next: "https://attacker.example" }));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toContain("code_challenge_method=S256");
    // Linking while signed out redirects to sign-in instead of throwing a 500.
    const signedOutLink = await start.POST(startForm({ mode: "link" }));
    expect(signedOutLink.status).toBe(303);
    expect(signedOutLink.headers.get("location")).toContain("/signin?next=%2Faccount");
    const pending = JSON.parse(boundary.values.get(google.GOOGLE_STATE_COOKIE)!) as { state: string; nonce: string; next: string };
    expect(pending.next).toBe("/dashboard");
    token = await sign({ nonce: pending.nonce, email: "oauth@example.invalid", email_verified: true });
    const signedIn = await callback.GET(request(`/api/auth/google/callback?code=synthetic&state=${pending.state}`));
    expect(signedIn.headers.get("location")).toBe(origin + "/dashboard");
    expect((await session.currentUser())?.email).toBe("oauth@example.invalid");
    expect(boundary.values.has(google.GOOGLE_STATE_COOKIE)).toBe(false);
    expect((await callback.GET(request("/api/auth/google/callback?code=synthetic&state=old"))).headers.get("location")).toContain("google-expired");
    const owner = await signup("googlelink");
    await start.POST(startForm({ mode: "link" }));
    const linking = JSON.parse(boundary.values.get(google.GOOGLE_STATE_COOKIE)!) as { state: string; nonce: string };
    token = await new SignJWT({ nonce: linking.nonce, email: "linked@example.invalid", email_verified: true })
      .setProtectedHeader({ alg: "RS256", kid: "test-key" }).setIssuer("https://accounts.google.com")
      .setAudience("synthetic-google-client").setSubject("link-only-subject").setIssuedAt().setExpirationTime("5m").sign(privateKey);
    const linked = await callback.GET(request(`/api/auth/google/callback?code=synthetic&state=${linking.state}`));
    expect(linked.headers.get("location")).toBe(origin + "/account?link=ok");
    expect(await queries.linkedProviders(owner.id)).toEqual(["google"]);

    // A state cookie naming the right user but not minted by this session is refused (F011).
    const target = await signup("googlelink2");
    await start.POST(startForm({ mode: "link" }));
    const planted = JSON.parse(boundary.values.get(google.GOOGLE_STATE_COOKIE)!) as { state: string; nonce: string; linkBinding: string };
    expect(planted.linkBinding).toMatch(/^[0-9a-f]{64}$/);
    boundary.values.set(google.GOOGLE_STATE_COOKIE, JSON.stringify({ ...planted, linkBinding: "0".repeat(64) }));
    token = await new SignJWT({ nonce: planted.nonce, email: "planted@example.invalid", email_verified: true })
      .setProtectedHeader({ alg: "RS256", kid: "test-key" }).setIssuer("https://accounts.google.com")
      .setAudience("synthetic-google-client").setSubject("planted-subject").setIssuedAt().setExpirationTime("5m").sign(privateKey);
    const refused = await callback.GET(request(`/api/auth/google/callback?code=synthetic&state=${planted.state}`));
    expect(refused.headers.get("location")).toContain("google-expired");
    expect(await queries.linkedProviders(target.id)).toEqual([]);
  }, 15_000);
});
