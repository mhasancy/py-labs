import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";
import { COURSES, LESSON_ALIASES, courseModules, getCourse } from "../src/content";
import type { QuizQuestion } from "../src/content";
import { selectionFor } from "./helpers/quiz";
import { COURSE_LOCKED_MESSAGE, resolveFinalTarget } from "../src/lib/courses";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: async () => true }));
let signedIn: { id: number } | undefined;
vi.mock("@/lib/session", () => ({ currentUser: async () => signedIn }));
process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-courses-")), "test.db");

const FOUNDATIONS = "python-foundations-v1";
const PRACTICAL = "practical-python-v1";
const IN_DEPTH = "python-in-depth-v1";
const foundationsModule = courseModules(FOUNDATIONS)[0];
const practicalModule = courseModules(PRACTICAL)[0];

let db: Database.Database;
let closeDb: () => void;
let assessment: typeof import("../src/lib/assessment");
let certificates: typeof import("../src/db/queries/certificates");
let quizzes: typeof import("../src/actions/quiz-submit");
let learn: typeof import("../src/app/actions/learn");

beforeAll(async () => {
  db = new Database(process.env.PYLABS_DB);
  db.pragma("foreign_keys = ON");
  applyLocalMigrations(db);
  assessment = await import("../src/lib/assessment");
  certificates = await import("../src/db/queries/certificates");
  quizzes = await import("../src/actions/quiz-submit");
  learn = await import("../src/app/actions/learn");
  closeDb = (await import("../src/db/client")).closeLocalDb;
  for (let id = 1; id <= 20; id++) {
    db.prepare("INSERT INTO users(id,email,username,name,password_hash,active,created_at) VALUES(?,?,?,?,?,1,?)")
      .run(id, `course${id}@example.test`, `course${id}`, `Course ${id}`, "synthetic-test-hash", Date.now());
  }
});
afterAll(() => { closeDb(); db.close(); });

function keys(attemptId: string): QuizQuestion[] {
  return (db.prepare(`SELECT s.question_json FROM issued_assessment_attempts a,json_each(a.questions_json) q
    JOIN assessment_question_snapshots s ON s.curriculum_revision=a.curriculum_revision AND s.question_id=q.value WHERE a.id=? ORDER BY CAST(q.key AS INTEGER)`)
    .all(attemptId) as { question_json: string }[]).map((row) => JSON.parse(row.question_json) as QuizQuestion);
}
async function takeFinal(userId: number, targetId: string, correct: number) {
  const issued = await assessment.createQuizAttempt(userId, "final", targetId);
  const selections = keys(issued.attemptId).map((q, i) => selectionFor(q, i < correct));
  return { issued, result: await assessment.finalizeQuizAttempt(userId, { attemptId: issued.attemptId, selections }) };
}
function complete(userId: number, lessonId: string, moduleId: string) {
  db.prepare("INSERT INTO lesson_progress(user_id,lesson_id,module_id,viewed_at,completed,completed_at) VALUES(?,?,?,?,1,?)")
    .run(userId, lessonId, moduleId, Date.now(), Date.now());
}
/** Completes every lesson of a course, except `skip`. */
function completeCourse(userId: number, courseId: string, skip?: string) {
  for (const courseModule of courseModules(courseId)) {
    for (const lesson of courseModule.lessons) if (lesson.id !== skip) complete(userId, lesson.id, courseModule.id);
  }
}
function grantCertificate(userId: number, courseId: string, revoked = 0) {
  db.prepare(`INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,created_at) VALUES(?,'final','synthetic',1,1,0,?)`).run(userId, Date.now());
  const attempt = (db.prepare("SELECT last_insert_rowid() AS id").get() as { id: number }).id;
  db.prepare(`INSERT INTO certificate_issuance(id,user_id,course_id,qualifying_attempt_id,issued_at,recipient_name,verification_hash,revoked) VALUES(?,?,?,?,?,?,?,?)`)
    .run(crypto.randomUUID(), userId, courseId, attempt, Date.now(), `Course ${userId}`, "0".repeat(64), revoked);
}

describe("course registry", () => {
  it("ships three released courses with a prerequisite chain and no old course", () => {
    expect(COURSES.map((c) => [c.id, c.prerequisite, c.released])).toEqual([[FOUNDATIONS, null, true], [PRACTICAL, FOUNDATIONS, true], [IN_DEPTH, PRACTICAL, true]]);
    expect(getCourse("python-from-scratch-v1")).toBeUndefined();
    for (const course of COURSES) expect(courseModules(course.id)).toHaveLength(6);
  });
  it("resolves only canonical, released final and placement targets", () => {
    expect(resolveFinalTarget("all")).toBeUndefined();
    expect(resolveFinalTarget("python-from-scratch-v1")).toBeUndefined();
    expect(resolveFinalTarget(FOUNDATIONS)).toMatchObject({ course: { id: FOUNDATIONS }, placement: false });
    expect(resolveFinalTarget(`${FOUNDATIONS}:placement`)).toMatchObject({ course: { id: FOUNDATIONS }, placement: true });
    expect(resolveFinalTarget(`${PRACTICAL}:placement`)).toMatchObject({ course: { id: PRACTICAL }, placement: true });
    expect(resolveFinalTarget(IN_DEPTH)).toMatchObject({ course: { id: IN_DEPTH }, placement: false });
    // Nothing requires Python in Depth, so it has no placement exam.
    expect(resolveFinalTarget(`${IN_DEPTH}:placement`)).toBeUndefined();
    expect(resolveFinalTarget("invented-course")).toBeUndefined();
  });
});

describe("courseUnlocked on primary", () => {
  it("opens prerequisite-free courses and refuses unreleased or unknown ones", async () => {
    expect(await certificates.courseUnlocked(1, FOUNDATIONS)).toBe(true);
    expect(await certificates.courseUnlocked(1, PRACTICAL)).toBe(false);
    expect(await certificates.courseUnlocked(1, IN_DEPTH)).toBe(false);
    expect(await certificates.courseUnlocked(1, "invented-course")).toBe(false);
  });
  it("unlocks through the prerequisite certificate, never a revoked or unrelated one", async () => {
    grantCertificate(2, FOUNDATIONS);
    expect(await certificates.courseUnlocked(2, PRACTICAL)).toBe(true);
    expect(await certificates.courseUnlocked(2, IN_DEPTH)).toBe(false);
    grantCertificate(3, "python-from-scratch-v1");
    expect(await certificates.courseUnlocked(3, PRACTICAL)).toBe(false);
    grantCertificate(4, FOUNDATIONS, 1);
    expect(await certificates.courseUnlocked(4, PRACTICAL)).toBe(false);
    grantCertificate(5, PRACTICAL);
    expect(await certificates.courseUnlocked(5, PRACTICAL)).toBe(false);
  });
  it("unlocks through a verified passing placement only", async () => {
    db.prepare(`INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,created_at) VALUES(6,'final',?,30,30,0,?)`).run(`${FOUNDATIONS}:placement`, Date.now());
    expect(await certificates.courseUnlocked(6, PRACTICAL)).toBe(false);
    const fail = await takeFinal(7, `${FOUNDATIONS}:placement`, 0);
    expect(fail.result.score).toBe(0);
    expect(await certificates.courseUnlocked(7, PRACTICAL)).toBe(false);
    const pass = await takeFinal(8, `${FOUNDATIONS}:placement`, 100);
    expect(pass.result.score).toBe(pass.result.total);
    expect(await certificates.courseUnlocked(8, PRACTICAL)).toBe(true);
  });
});

describe("placement exam", () => {
  it("draws only from its course and allows one issue per 24 hours per learner", async () => {
    const lessonIds = new Set(courseModules(FOUNDATIONS).flatMap((m) => m.lessons.map((l) => l.id)));
    const issued = await assessment.createQuizAttempt(9, "final", `${FOUNDATIONS}:placement`);
    expect(keys(issued.attemptId).every((q) => [...lessonIds].some((id) => q.id.startsWith(id)))).toBe(true);
    await expect(assessment.createQuizAttempt(9, "final", `${FOUNDATIONS}:placement`)).rejects.toThrow("once every 24 hours");
    await expect(assessment.createQuizAttempt(10, "final", `${FOUNDATIONS}:placement`)).resolves.toMatchObject({ attemptId: expect.any(String) });
    db.prepare("UPDATE issued_assessment_attempts SET created_at=created_at-? WHERE user_id=9").run(assessment.PLACEMENT_RETRY_MS + 1);
    await expect(assessment.createQuizAttempt(9, "final", `${FOUNDATIONS}:placement`)).resolves.toMatchObject({ attemptId: expect.any(String) });
  });
  it("never issues a certificate", async () => {
    completeCourse(8, FOUNDATIONS);
    expect(await certificates.issueCertificate(8, FOUNDATIONS)).toBeUndefined();
  });
});

describe("per-course certificates", () => {
  it("issues for one course from its own final and lessons, and verifies with its name", async () => {
    await takeFinal(11, FOUNDATIONS, 100);
    expect(await certificates.issueCertificate(11, FOUNDATIONS)).toBeUndefined();
    completeCourse(11, FOUNDATIONS);
    const record = await certificates.issueCertificate(11, FOUNDATIONS);
    expect(record?.course_id).toBe(FOUNDATIONS);
    expect(await certificates.issueCertificate(11, PRACTICAL)).toBeUndefined();
    expect(await certificates.verifyCertificate(record!.id)).toMatchObject({ valid: true, courseName: "Python Foundations" });
    expect(await certificates.courseUnlocked(11, PRACTICAL)).toBe(true);
  });
  it("refuses unknown and removed courses", async () => {
    expect(await certificates.issueCertificate(11, "python-from-scratch-v1")).toBeUndefined();
    expect(await certificates.issueCertificate(11, "invented-course")).toBeUndefined();
  });
  it("does not verify a certificate of a course that no longer exists", async () => {
    grantCertificate(12, "python-from-scratch-v1");
    const row = db.prepare("SELECT * FROM certificate_issuance WHERE user_id=12").get() as { id: string; user_id: number; course_id: string; qualifying_attempt_id: number; issued_at: number; recipient_name: string };
    const hash = await assessment.sha256(JSON.stringify([1, row.id, row.user_id, row.course_id, row.qualifying_attempt_id, row.issued_at, row.recipient_name]));
    db.prepare("UPDATE certificate_issuance SET verification_hash=? WHERE id=?").run(hash, row.id);
    expect(await certificates.verifyCertificate(row.id)).toEqual({ valid: false });
  });
});

describe("merged lessons count for their survivor (progress and unlocks only)", () => {
  it("maps every merged-away id to a served Foundations or Practical lesson", () => {
    expect(LESSON_ALIASES).toMatchObject({ "syntax-comments": "first-program", "datetime-parsing": "datetime-dates" });
    expect(Object.keys(LESSON_ALIASES)).toHaveLength(8);
  });
  it("issues the certificate when the survivor was completed under its merged id", async () => {
    await takeFinal(15, FOUNDATIONS, 100);
    completeCourse(15, FOUNDATIONS, "first-program");
    expect(await certificates.issueCertificate(15, FOUNDATIONS)).toBeUndefined();
    complete(15, "syntax-comments", "basics");
    expect((await certificates.issueCertificate(15, FOUNDATIONS))?.course_id).toBe(FOUNDATIONS);
  });
  it("opens the survivor's quiz and pays no lesson XP for the alias", async () => {
    const learning = await import("../src/db/queries/learning");
    complete(16, "operator-precedence", "flow");
    expect(await learning.isLessonCompleted(16, "operators")).toBe(true);
    expect(await learning.isLessonCompleted(16, "if-else")).toBe(false);
    const analytics = await import("../src/db/queries/analytics");
    expect((await analytics.progressSnapshot(16)).lessons.operators?.completed).toBe(true);
    expect(db.prepare("SELECT COUNT(*) AS n FROM xp_ledger WHERE user_id=16").get()).toEqual({ n: 0 });
  });
});

describe("server actions enforce the course lock (bypass attempts)", () => {
  it("rejects quizzes, exams and finals in a locked course", async () => {
    signedIn = { id: 13 };
    const lesson = practicalModule.lessons[0];
    expect(await quizzes.beginQuiz("lesson", lesson.id)).toEqual({ ok: false, message: COURSE_LOCKED_MESSAGE });
    expect(await quizzes.beginQuiz("module", practicalModule.id)).toEqual({ ok: false, message: COURSE_LOCKED_MESSAGE });
    expect(await quizzes.beginQuiz("final", PRACTICAL)).toEqual({ ok: false, message: COURSE_LOCKED_MESSAGE });
    expect(await quizzes.beginQuiz("final", `${PRACTICAL}:placement`)).toEqual({ ok: false, message: COURSE_LOCKED_MESSAGE });
    expect(await quizzes.beginQuiz("final", IN_DEPTH)).toEqual({ ok: false, message: COURSE_LOCKED_MESSAGE });
    expect(await quizzes.beginQuiz("final", `${IN_DEPTH}:placement`)).toEqual({ ok: false, message: "Unknown assessment." });
    expect(await quizzes.beginQuiz("final", "all")).toEqual({ ok: false, message: "Unknown assessment." });
  });
  it("rejects Lab saves in a locked course", async () => {
    signedIn = { id: 13 };
    const lesson = practicalModule.lessons.find((l) => l.id)!;
    expect(await learn.submitExercise({ lessonId: lesson.id, code: "print(1)", reportedOutput: "1" })).toEqual({ ok: false, message: COURSE_LOCKED_MESSAGE });
  });
  it("gates a course final on that course's modules only and leaves placement ungated", async () => {
    signedIn = { id: 14 };
    const final = await quizzes.beginQuiz("final", FOUNDATIONS);
    expect(final.ok).toBe(false);
    expect(final.message).toMatch(/complete all lessons/);
    expect((await quizzes.beginQuiz("final", `${FOUNDATIONS}:placement`)).ok).toBe(true);
  });
});
