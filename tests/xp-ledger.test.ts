/**
 * XP_SEASONS_PLAN.md phases X1 and X2: the append-only XP ledger (migration
 * 0030) is the only path that changes user_learning_stats.xp, and since 0031
 * only the TypeScript writer in src/lib/xp/ledger.ts adds to it. Covers the
 * schema rules, legacy rows, the 0031 switch (bridges gone, frozen pre-switch
 * baseline), erasure and the writer (replay, double submit, retake improvement
 * cap, baseline credit, guards, no negative amounts).
 */
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations, migrationFiles } from "../script/migrations";

process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-xp-ledger-")), "test.db");
vi.mock("server-only", () => ({}));

const NOW = Date.UTC(2027, 4, 10, 12);
let db: Database.Database;
let nextUser = 100;

type LedgerRow = { source: string; amount: number; target_id: string | null; idempotency_key: string; season_id: string | null };
const ledger = (id: number) =>
  db.prepare("SELECT source, amount, target_id, idempotency_key, season_id FROM xp_ledger WHERE user_id = ? ORDER BY id").all(id) as LedgerRow[];
const xp = (id: number) =>
  (db.prepare("SELECT xp FROM user_learning_stats WHERE user_id = ?").get(id) as { xp: number } | undefined)?.xp;
const ledgerSum = (id: number) =>
  (db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM xp_ledger WHERE user_id = ?").get(id) as { total: number }).total;

function addUser(target = db): number {
  const id = nextUser++;
  target.prepare("INSERT INTO users (id,email,username,name,password_hash,role,active,created_at) VALUES (?,?,?,?,'h','learner',1,?)")
    .run(id, `u${id}@example.invalid`, `u${id}`, "Learner", NOW);
  return id;
}
function insertLedger(id: number, row: { amount: unknown; source?: string; key?: string; target?: string | null; at?: number }) {
  return db.prepare(`INSERT INTO xp_ledger (user_id, amount, source, target_id, idempotency_key, created_at)
    VALUES (?, ?, ?, ?, ?, ?)`).run(id, row.amount, row.source ?? "quiz", row.target === undefined ? "t" : row.target,
    row.key ?? `k-${id}-${Math.random()}`, row.at ?? NOW);
}
function completeLesson(id: number, lessonId: string) {
  db.prepare(`INSERT INTO lesson_progress (user_id, lesson_id, module_id, viewed_at, completed, completed_at)
    VALUES (?, ?, 'basics', ?, 1, ?)`).run(id, lessonId, NOW, NOW);
}
function verifiedQuiz(id: number, issued: string, xpEarned: number | null, scope = "lesson", target = "first-program") {
  verifiedAttempt(db, id, issued, { xpEarned, scope, target, score: 2, total: 2 });
}
/** A verified attempt as finalization (before 0031) wrote it; the guard triggers need an open issued attempt. */
function verifiedAttempt(target: Database.Database, id: number, issued: string,
  a: { xpEarned: number | null; scope: string; target: string; score: number; total: number }) {
  const questions = JSON.stringify(Array.from({ length: a.total }, (_, index) => `q${index}`));
  target.prepare(`INSERT INTO issued_assessment_attempts (id, user_id, scope, target_id, curriculum_revision, questions_json, created_at, expires_at)
    VALUES (?, ?, ?, ?, 'r1', ?, ?, ?)`).run(issued, id, a.scope, a.target, questions, NOW - 1000, NOW + 600_000);
  target.prepare(`INSERT INTO quiz_attempts (user_id, scope, target_id, score, total, answers, created_at, verified, issued_attempt_id, xp_earned)
    VALUES (?, ?, ?, ?, ?, '[]', ?, 1, ?, ?)`).run(id, a.scope, a.target, a.score, a.total, NOW, issued, a.xpEarned);
}

beforeAll(() => {
  db = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(db);
});

describe("migration 0030 legacy rows", () => {
  it("records each existing XP total once, so the ledger and the authority agree from day one", () => {
    const older = new Database(":memory:");
    older.pragma("foreign_keys = ON");
    try {
      for (const file of migrationFiles()) {
        if (file >= "0030_") break;
        older.exec(readFileSync(`migrations/${file}`, "utf8"));
      }
      const learner = addUser(older);
      const empty = addUser(older);
      older.prepare(`INSERT INTO lesson_progress (user_id, lesson_id, module_id, viewed_at, completed, completed_at)
        VALUES (?, 'first-program', 'basics', ?, 1, ?)`).run(learner, NOW, NOW);
      older.prepare("INSERT INTO user_xp_events (user_id, amount, source, created_at) VALUES (?, 5, 'one_time', ?)").run(learner, NOW);
      const before = older.prepare("SELECT user_id, xp FROM user_learning_stats ORDER BY user_id").all();

      older.exec(readFileSync("migrations/0030_xp_ledger.sql", "utf8"));

      expect(older.prepare("SELECT user_id, xp FROM user_learning_stats ORDER BY user_id").all()).toEqual(before);
      expect(older.prepare("SELECT user_id, amount, source, target_id, course_id, season_id, idempotency_key FROM xp_ledger ORDER BY id").all()).toEqual([
        { user_id: learner, amount: 15, source: "legacy", target_id: null, course_id: null, season_id: null, idempotency_key: `legacy:${learner}` },
        { user_id: learner, amount: 0, source: "legacy", target_id: "first-program", course_id: null, season_id: null, idempotency_key: `lesson:${learner}:first-program` },
      ]);
      expect(older.prepare("SELECT COUNT(*) AS n FROM xp_ledger WHERE user_id = ?").get(empty)).toEqual({ n: 0 });

      // The lesson's +10 is inside the legacy total; the marker holds its key,
      // so un-completing and completing it again pays nothing.
      older.prepare("UPDATE lesson_progress SET completed = 0 WHERE user_id = ?").run(learner);
      older.prepare("UPDATE lesson_progress SET completed = 1 WHERE user_id = ?").run(learner);
      expect(older.prepare("SELECT xp FROM user_learning_stats WHERE user_id = ?").get(learner)).toEqual({ xp: 15 });
      expect(older.pragma("foreign_key_check")).toEqual([]);
    } finally {
      older.close();
    }
  });

  it("closes the legacy source after the backfill, markers included, and (0031) the bridge source", () => {
    const id = addUser();
    expect(() => insertLedger(id, { amount: 5, source: "legacy", target: null })).toThrow("xp_ledger_source_closed");
    expect(() => insertLedger(id, { amount: 0, source: "legacy", target: "for-loop", key: `lesson:${id}:for-loop` })).toThrow("xp_ledger_source_closed");
    expect(() => insertLedger(id, { amount: 5, source: "event", target: "one_time:first_note" })).toThrow("xp_ledger_source_closed");
  });
});

describe("ledger rules", () => {
  it("accepts only positive integer amounts from known sources", () => {
    const id = addUser();
    for (const amount of [0, -5, 1.5, "seven", null]) expect(() => insertLedger(id, { amount })).toThrow();
    expect(() => insertLedger(id, { amount: 5, source: "exercise" })).toThrow();
    expect(() => insertLedger(id, { amount: 1001 })).toThrow();
    expect(ledger(id)).toEqual([]);
    expect(xp(id)).toBe(0);
  });

  it("refuses a second row with the same idempotency key", () => {
    const id = addUser();
    insertLedger(id, { amount: 4, key: "dup" });
    expect(() => insertLedger(id, { amount: 4, key: "dup" })).toThrow(/UNIQUE/);
    expect(xp(id)).toBe(4);
  });

  it("is append-only while the learner exists", () => {
    const id = addUser();
    insertLedger(id, { amount: 4 });
    expect(() => db.prepare("UPDATE xp_ledger SET amount = 400 WHERE user_id = ?").run(id)).toThrow("xp_ledger_is_append_only");
    expect(() => db.prepare("DELETE FROM xp_ledger WHERE user_id = ?").run(id)).toThrow("xp_ledger_is_append_only");
    expect(ledgerSum(id)).toBe(4);
  });

  it("is the only path that changes lifetime XP", () => {
    const id = addUser();
    insertLedger(id, { amount: 6 });
    expect(() => db.prepare("UPDATE user_learning_stats SET xp = 999 WHERE user_id = ?").run(id)).toThrow("xp_changes_only_through_ledger");
    expect(() => db.prepare("UPDATE user_learning_stats SET xp = 0 WHERE user_id = ?").run(id)).toThrow("xp_changes_only_through_ledger");
    db.prepare("UPDATE user_learning_stats SET name = 'Renamed' WHERE user_id = ?").run(id);
    expect(xp(id)).toBe(6);
  });

  it("adds each award to the learner's XP and to that UTC day's XP", () => {
    const id = addUser();
    insertLedger(id, { amount: 3, at: Date.UTC(2027, 0, 1, 23, 59) });
    insertLedger(id, { amount: 4, at: Date.UTC(2027, 0, 2, 0, 1) });
    expect(xp(id)).toBe(7);
    // The sign-up day has its own zero-XP activity row; only award days are checked.
    expect(db.prepare("SELECT day, xp FROM user_daily_activity WHERE user_id = ? AND xp > 0 ORDER BY day").all(id))
      .toEqual([{ day: "2027-01-01", xp: 3 }, { day: "2027-01-02", xp: 4 }]);
  });

  it.each([
    ["2027-01-01T00:00:00.000Z", "2027-S1"],
    ["2027-04-30T23:59:59.999Z", "2027-S1"],
    ["2027-05-01T00:00:00.000Z", "2027-S2"],
    ["2027-08-31T23:59:59.999Z", "2027-S2"],
    ["2027-09-01T00:00:00.000Z", "2027-S3"],
    ["2027-12-31T23:59:59.999Z", "2027-S3"],
  ])("puts an award at %s in season %s (UTC)", (iso, season) => {
    const id = addUser();
    insertLedger(id, { amount: 1, at: Date.parse(iso) });
    expect(ledger(id)[0]?.season_id).toBe(season);
  });

  it("refuses a written season id: it is generated from created_at", () => {
    const id = addUser();
    expect(() => db.prepare(`INSERT INTO xp_ledger (user_id, amount, source, target_id, idempotency_key, created_at, season_id)
      VALUES (?, 1, 'quiz', 't', 'season-forged', ?, '1999-S1')`).run(id, NOW)).toThrow();
  });
});

describe("after 0031: no SQL path pays XP", () => {
  it("a lesson completion flag pays nothing by itself but still counts the lesson", () => {
    const id = addUser();
    completeLesson(id, "first-program");
    expect(xp(id)).toBe(0);
    expect(ledger(id)).toEqual([]);
    expect(db.prepare("SELECT lessons_completed FROM user_learning_stats WHERE user_id = ?").get(id)).toEqual({ lessons_completed: 1 });
    db.prepare("UPDATE lesson_progress SET completed = 0 WHERE user_id = ?").run(id);
    expect(db.prepare("SELECT lessons_completed FROM user_learning_stats WHERE user_id = ?").get(id)).toEqual({ lessons_completed: 0 });
  });

  it("a verified attempt with an old-style receipt pays nothing", () => {
    const id = addUser();
    verifiedQuiz(id, `lesson-${id}`, 14);
    verifiedQuiz(id, `module-${id}`, 24, "module", "basics");
    expect(ledger(id)).toEqual([]);
    expect(xp(id)).toBe(0);
  });

  it("0037 dropped every pre-ledger XP table and notifications; XP lives in the ledger alone", () => {
    const dropped = ["user_xp_events", "user_one_time_rewards", "user_worked_example_records", "user_notification_xp", "user_name_penalties", "notifications", "notification_reads", "notification_dismissals"];
    expect(db.prepare(`SELECT name FROM sqlite_master WHERE name IN (${dropped.map(() => "?").join(",")})`).all(...dropped)).toEqual([]);
    const id = addUser();
    expect(xp(id)).toBe(0);
    expect(db.prepare("SELECT other_xp FROM user_learning_stats WHERE user_id = ?").get(id)).toEqual({ other_xp: 0 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM user_learning_stats s WHERE s.xp <> (SELECT COALESCE(SUM(l.amount), 0) FROM xp_ledger l WHERE l.user_id = s.user_id)").get()).toEqual({ n: 0 });
  });

  it("a ledger-backed receipt must not also carry xp_earned", () => {
    const id = addUser();
    db.prepare(`INSERT INTO issued_assessment_attempts (id, user_id, scope, target_id, curriculum_revision, questions_json, created_at, expires_at)
      VALUES (?, ?, 'lesson', 'first-program', 'r1', '["q1"]', ?, ?)`).run(`both-${id}`, id, NOW - 1000, NOW + 600_000);
    expect(() => db.prepare(`INSERT INTO quiz_attempts (user_id, scope, target_id, score, total, answers, created_at, verified, issued_attempt_id, xp_earned, xp_in_ledger)
      VALUES (?, 'lesson', 'first-program', 1, 1, '[]', ?, 1, ?, 2, 1)`).run(id, NOW, `both-${id}`)).toThrow(/CHECK/);
  });

  it("keeps lifetime XP equal to the ledger sum for every learner", () => {
    const rows = db.prepare(`SELECT s.user_id, s.xp, COALESCE((SELECT SUM(amount) FROM xp_ledger l WHERE l.user_id = s.user_id), 0) AS total
      FROM user_learning_stats s`).all() as { user_id: number; xp: number; total: number }[];
    expect(rows.length).toBeGreaterThan(5);
    for (const row of rows) expect(row.xp, `learner ${row.user_id}`).toBe(row.total);
  });
});

describe("migration 0031 switch", () => {
  it("drops the bridges, keeps every learner's XP and freezes pre-switch credit as the new rules would grant it", async () => {
    const writer = await import("@/lib/xp/ledger");
    const older = new Database(":memory:");
    older.pragma("foreign_keys = ON");
    const run = (stop: string) => {
      for (const file of migrationFiles()) {
        if (file >= stop) break;
        older.exec(readFileSync(`migrations/${file}`, "utf8"));
      }
    };
    try {
      run("0030_");
      const learner = addUser(older);
      const other = addUser(older);
      // Before 0030: a 9/12 lesson quiz (0024 first-attempt receipt), a perfect
      // module exam, a passed final and a perfect placement exam.
      verifiedAttempt(older, learner, "pre-lesson", { scope: "lesson", target: "for-loop", score: 9, total: 12, xpEarned: 12 });
      verifiedAttempt(older, learner, "pre-module", { scope: "module", target: "basics", score: 15, total: 15, xpEarned: 40 });
      verifiedAttempt(older, learner, "pre-final", { scope: "final", target: "final:foundations", score: 25, total: 30, xpEarned: 40 });
      verifiedAttempt(older, learner, "pre-placement", { scope: "final", target: "foundations:placement", score: 30, total: 30, xpEarned: 0 });
      // A failed module exam: it earned XP under 0024 but is not a pass.
      verifiedAttempt(older, other, "pre-fail", { scope: "module", target: "basics", score: 6, total: 15, xpEarned: 0 });
      older.exec(readFileSync("migrations/0030_xp_ledger.sql", "utf8"));
      // Between 0030 and 0031: a perfect 4/4 lesson quiz, paid by the bridge
      // under the old rules (2*(2*4-4)+10 = 18, more than the new 8 + 6).
      verifiedAttempt(older, learner, "bridged-lesson", { scope: "lesson", target: "lists", score: 4, total: 4, xpEarned: 18 });
      const before = older.prepare("SELECT user_id, xp FROM user_learning_stats ORDER BY user_id").all();

      older.exec(readFileSync("migrations/0031_xp_award_paths.sql", "utf8"));

      expect(older.prepare("SELECT user_id, xp FROM user_learning_stats ORDER BY user_id").all()).toEqual(before);
      expect(older.prepare("SELECT source, target_id, credit FROM xp_award_baseline WHERE user_id = ? ORDER BY source, target_id").all(learner)).toEqual([
        { source: "course_final", target_id: "final:foundations", credit: 150 },
        { source: "module_exam", target_id: "basics", credit: 40 },
        { source: "module_exam_perfect", target_id: "basics", credit: 20 },
        { source: "quiz", target_id: "for-loop", credit: 18 },
        // 2*4 credited minus the 18 the bridge already paid under 'quiz'.
        { source: "quiz", target_id: "lists", credit: -10 },
        { source: "quiz_perfect", target_id: "lists", credit: 6 },
      ]);
      expect(older.prepare("SELECT COUNT(*) AS n FROM xp_award_baseline WHERE user_id = ?").get(other)).toEqual({ n: 0 });

      const pay = (award: Parameters<typeof writer.xpImprovementStatement>[0]) => {
        const statement = writer.xpImprovementStatement(award);
        return older.prepare(`${statement.sql} RETURNING amount`).get(...(statement.params ?? [])) as { amount: number } | undefined;
      };
      const quiz = (target: string, attempt: string, score: number, total: number) =>
        pay({ userId: learner, source: "quiz", targetId: target, courseId: null, key: writer.xpKeys.attempt(learner, attempt), earned: 2 * score, cap: 2 * total, at: NOW });
      // Retakes pay only the improvement over the pre-switch best.
      expect(quiz("for-loop", "post-1", 9, 12)).toBeUndefined();
      expect(quiz("for-loop", "post-2", 11, 12)?.amount).toBe(4);
      expect(quiz("lists", "post-3", 4, 4)).toBeUndefined();
      // A pass, perfect bonus or final paid before the switch is never paid again.
      const once = (userId: number, source: "module_exam" | "module_exam_perfect" | "course_final" | "quiz_perfect", target: string, amount: number) =>
        pay({ userId, source, targetId: target, courseId: null, key: writer.xpKeys.attempt(userId, `${source}-${target}`), earned: amount, cap: amount, at: NOW });
      expect(once(learner, "module_exam", "basics", 40)).toBeUndefined();
      expect(once(learner, "module_exam_perfect", "basics", 20)).toBeUndefined();
      expect(once(learner, "course_final", "final:foundations", 150)).toBeUndefined();
      expect(once(learner, "quiz_perfect", "lists", 6)).toBeUndefined();
      // A pre-switch failure leaves the pass to be earned in full.
      expect(once(other, "module_exam", "basics", 40)?.amount).toBe(40);

      // No bridge survives.
      const xpOf = (id: number) => (older.prepare("SELECT xp FROM user_learning_stats WHERE user_id = ?").get(id) as { xp: number }).xp;
      const now = xpOf(learner);
      verifiedAttempt(older, learner, "post-receipt", { scope: "lesson", target: "strings", score: 3, total: 3, xpEarned: 16 });
      older.prepare("INSERT INTO user_xp_events (user_id, amount, source, created_at) VALUES (?, 5, 'one_time', ?)").run(learner, NOW);
      older.prepare(`INSERT INTO lesson_progress (user_id, lesson_id, module_id, viewed_at, completed, completed_at)
        VALUES (?, 'strings', 'basics', ?, 1, ?)`).run(learner, NOW, NOW);
      expect(xpOf(learner)).toBe(now);

      // The baseline is frozen and leaves with the account.
      expect(() => older.prepare("INSERT INTO xp_award_baseline VALUES (?, 'quiz', 'x', 1)").run(learner)).toThrow("xp_award_baseline_is_frozen");
      expect(() => older.prepare("UPDATE xp_award_baseline SET credit = 0 WHERE user_id = ?").run(learner)).toThrow("xp_award_baseline_is_frozen");
      expect(() => older.prepare("DELETE FROM xp_award_baseline WHERE user_id = ?").run(learner)).toThrow("xp_award_baseline_is_frozen");
      older.prepare("DELETE FROM users WHERE id = ?").run(learner);
      expect(older.prepare("SELECT COUNT(*) AS n FROM xp_award_baseline WHERE user_id = ?").get(learner)).toEqual({ n: 0 });
      expect(older.pragma("foreign_key_check")).toEqual([]);
    } finally {
      older.close();
    }
  });
});

describe("account erasure", () => {
  it("removes the learner's ledger rows through the users cascade", () => {
    const id = addUser();
    completeLesson(id, "first-program");
    verifiedQuiz(id, `erase-${id}`, 6);
    insertLedger(id, { amount: 2 });
    insertLedger(id, { amount: 5, source: "lesson", target: "first-program", key: `lesson:${id}:first-program` });
    db.prepare("DELETE FROM users WHERE id = ?").run(id);
    expect(ledger(id)).toEqual([]);
    expect(xp(id)).toBeUndefined();
    expect(db.pragma("foreign_key_check")).toEqual([]);
  });
});

describe("ledger writer", () => {
  let writer: typeof import("@/lib/xp/ledger");
  let id: number;
  beforeAll(async () => {
    writer = await import("@/lib/xp/ledger");
  });
  beforeEach(() => {
    id = addUser();
  });
  const base = () => ({ userId: id, targetId: "for-loop", courseId: "python-foundations-v1", at: NOW });

  it("pays a once-only award a single time across replays", async () => {
    const award = { ...base(), source: "lesson" as const, amount: 5, key: writer.xpKeys.once("lesson", id, "for-loop") };
    expect(await writer.awardXp(award)).toBe(5);
    expect(await writer.awardXp(award)).toBe(0);
    expect(await writer.awardXp({ ...award, amount: 50 })).toBe(0);
    expect(xp(id)).toBe(5);
    expect(ledger(id)).toEqual([{ source: "lesson", amount: 5, target_id: "for-loop", idempotency_key: `lesson:${id}:for-loop`, season_id: "2027-S2" }]);
  });

  it("pays a double submit once", async () => {
    const award = { ...base(), source: "module_exam" as const, amount: 40, key: writer.xpKeys.once("module_exam", id, "basics") };
    const paid = await Promise.all([writer.awardXp(award), writer.awardXp(award)]);
    expect(paid.sort()).toEqual([0, 40]);
    expect(xp(id)).toBe(40);
  });

  it("pays only the improvement on a retake, capped at the quiz maximum", async () => {
    const attempt = (attemptId: string, earned: number) => writer.awardXpImprovement({
      ...base(), source: "quiz", earned, cap: 24, key: writer.xpKeys.attempt(id, attemptId),
    });
    expect(await attempt("a1", 10)).toBe(10);
    expect(await attempt("a1", 20)).toBe(0); // replay of a1, even with a forged higher score
    expect(await attempt("a2", 8)).toBe(0); // worse retake: nothing, and nothing taken back
    expect(await attempt("a3", 16)).toBe(6);
    expect(await attempt("a4", 30)).toBe(8); // capped at 24 in total
    expect(await attempt("a5", 24)).toBe(0);
    expect(xp(id)).toBe(24);
    expect(ledger(id).every((row) => row.amount > 0)).toBe(true);
  });

  it("pays a concurrent improvement once", async () => {
    const attempt = (attemptId: string) => writer.awardXpImprovement({
      ...base(), source: "quiz", earned: 12, cap: 24, key: writer.xpKeys.attempt(id, attemptId),
    });
    const paid = await Promise.all([attempt("c1"), attempt("c2")]);
    expect(paid.sort((a, b) => a - b)).toEqual([0, 12]);
    expect(xp(id)).toBe(12);
  });

  it("keeps improvement totals per source and target", async () => {
    const attempt = (targetId: string, attemptId: string) => writer.awardXpImprovement({
      ...base(), targetId, source: "quiz", earned: 10, cap: 24, key: writer.xpKeys.attempt(id, attemptId),
    });
    expect(await attempt("for-loop", "t1")).toBe(10);
    expect(await attempt("lists", "t2")).toBe(10);
    expect(xp(id)).toBe(20);
  });

  it("skips zero and rejects negative, fractional or oversized amounts before any write", async () => {
    const award = { ...base(), source: "quiz_perfect" as const, key: writer.xpKeys.once("quiz_perfect", id, "for-loop") };
    expect(writer.xpAwardStatement({ ...award, amount: 0 })).toBeNull();
    expect(await writer.awardXp({ ...award, amount: 0 })).toBe(0);
    for (const amount of [-6, 1.5, writer.XP_AWARD_MAX + 1, Number.NaN]) {
      expect(() => writer.xpAwardStatement({ ...award, amount })).toThrow(RangeError);
      expect(() => writer.xpImprovementStatement({ ...award, earned: amount, cap: 24 })).toThrow(RangeError);
    }
    expect(ledger(id)).toEqual([]);
  });

  it("rejects award sources reserved for SQL and malformed targets", () => {
    const award = { ...base(), amount: 5, key: "k" };
    for (const source of ["legacy", "event", "exercise"]) {
      expect(() => writer.xpAwardStatement({ ...award, source: source as "lesson" })).toThrow(RangeError);
    }
    expect(() => writer.xpAwardStatement({ ...award, source: "lesson", targetId: "" })).toThrow(RangeError);
    expect(() => writer.xpAwardStatement({ ...award, source: "lesson", key: "" })).toThrow(RangeError);
    expect(() => writer.xpAwardStatement({ ...award, source: "lesson", userId: 0 })).toThrow(RangeError);
  });

  it("builds statements a caller can batch with the write that earns them", async () => {
    const { rawBatch } = await import("@/db/client");
    const statement = writer.xpAwardStatement({ ...base(), source: "course_final", amount: 150, key: writer.xpKeys.once("course_final", id, "python-foundations-v1") });
    expect(statement?.params).toHaveLength(7);
    await expect(rawBatch([statement!, { sql: "INSERT INTO notes(user_id,lesson_id,body,updated_at) VALUES(999999,'x','',0)" }])).rejects.toThrow();
    expect(xp(id)).toBe(0);
    await rawBatch([statement!]);
    expect(xp(id)).toBe(150);
  });

  it("pays nothing when its guard fails, in the same statement as the insert", async () => {
    const guard = { sql: "EXISTS (SELECT 1 FROM lesson_progress WHERE user_id = ? AND lesson_id = ? AND completed = 1)", params: [id, "for-loop"] };
    const award = { ...base(), source: "lesson" as const, amount: 5, key: writer.xpKeys.once("lesson", id, "for-loop"), guard };
    expect(await writer.awardXp(award)).toBe(0);
    expect(await writer.awardXpImprovement({ ...award, source: "quiz", earned: 10, cap: 24, key: writer.xpKeys.attempt(id, "g1") })).toBe(0);
    expect(ledger(id)).toEqual([]);
    completeLesson(id, "for-loop");
    expect(await writer.awardXp(award)).toBe(5);
    expect(xp(id)).toBe(5);
  });

  it("an attempt's receipt is the sum of its main and bonus keys only", async () => {
    const main = writer.xpKeys.attempt(id, "r1");
    const bonus = writer.xpKeys.attemptBonus(id, "r1");
    expect(bonus).toBe(`${main}:perfect`);
    await writer.awardXpImprovement({ ...base(), source: "quiz", earned: 24, cap: 24, key: main });
    await writer.awardXpImprovement({ ...base(), source: "quiz_perfect", earned: 6, cap: 6, key: bonus });
    await writer.awardXpImprovement({ ...base(), targetId: "lists", source: "quiz", earned: 4, cap: 24, key: writer.xpKeys.attempt(id, "r2") });
    expect(await writer.xpPaidForKeys(id, [main, bonus])).toBe(30);
    expect(await writer.xpPaidForKeys(id + 1, [main, bonus])).toBe(0);
    await expect(writer.xpPaidForKeys(id, [])).rejects.toThrow(RangeError);
  });
});
