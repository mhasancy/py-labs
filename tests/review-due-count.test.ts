/**
 * WI-16: countDueReviews against a real migrated SQLite database. It counts
 * what /review calls "Due now": due, current-revision, stable-id cards only.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./db/queries/fixture";
import { LESSONS } from "@/content";

vi.mock("server-only", () => ({}));

let fixture: ReturnType<typeof queryFixture>;
let assessment: typeof import("../src/lib/assessment");
const lesson = LESSONS.find((item) => item.quizRevision)!;

function card(user: number, index: number, dueAt: number, revision: string | null = lesson.quizRevision!, questionId: string | null = `${lesson.id}-q${index}`) {
  fixture.sqlite
    .prepare(`INSERT INTO review_items(user_id,lesson_id,question_index,question_id,curriculum_revision,box,due_at,lapses,reviews,last_result,created_at,updated_at,revision)
      VALUES (?,?,?,?,?,0,?,0,0,0,?,?,0)`)
    .run(user, lesson.id, index, questionId, revision, dueAt, dueAt, dueAt);
}

beforeAll(async () => {
  fixture = queryFixture("review-due-count");
  assessment = await import("../src/lib/assessment");
});
afterAll(async () => {
  await fixture.close();
});
beforeEach(() => {
  fixture.sqlite.exec("DELETE FROM review_items;");
});

describe("countDueReviews", () => {
  it("is 0 with no cards", async () => {
    expect(await assessment.countDueReviews(1)).toBe(0);
  });

  it("counts due cards and leaves out cards not yet due", async () => {
    const now = Date.now();
    card(1, 0, now - 60_000);
    card(1, 1, now - 1);
    card(1, 2, now + 86_400_000);
    expect(await assessment.countDueReviews(1)).toBe(2);
  });

  it("matches the Due now figure on /review, skipping stale revisions, positional rows and other learners", async () => {
    const now = Date.now() - 1000;
    card(1, 0, now);
    card(1, 1, now, "stale-revision");
    card(1, 2, now, lesson.quizRevision!, null);
    card(2, 3, now);
    expect(await assessment.countDueReviews(1)).toBe(1);
    expect((await assessment.assessmentReviewStats(1)).due).toBe(1);
  });

  it("counts the cards in each Leitner box in the same read, mastered cards in the last box", async () => {
    const { MASTERED_BOX } = await import("../src/lib/review");
    const now = Date.now();
    card(1, 0, now);
    card(1, 1, now);
    card(1, 2, now);
    card(2, 3, now);
    fixture.sqlite.prepare("UPDATE review_items SET box=1 WHERE question_index=1").run();
    fixture.sqlite.prepare("UPDATE review_items SET box=? WHERE question_index=2").run(MASTERED_BOX + 2);
    const stats = await assessment.assessmentReviewStats(1);
    expect(stats.boxCounts).toHaveLength(MASTERED_BOX + 1);
    expect(stats.boxCounts[0]).toBe(1);
    expect(stats.boxCounts[1]).toBe(1);
    expect(stats.boxCounts[MASTERED_BOX]).toBe(1);
    expect(stats.boxCounts.reduce((sum, count) => sum + count, 0)).toBe(stats.total);
    expect(stats.mastered).toBe(1);
  });

  it("reads through review_due_idx, so the header adds one index range read per page", () => {
    const plan = fixture.sqlite
      .prepare(`EXPLAIN QUERY PLAN SELECT COUNT(*) AS due FROM review_items r
        WHERE r.user_id=? AND r.due_at<=? AND r.question_id IS NOT NULL AND r.curriculum_revision=json_extract(?,'$."'||r.lesson_id||'"')`)
      .all(1, Date.now(), "{}") as { detail: string }[];
    expect(plan.map((row) => row.detail).join(" ")).toMatch(/USING INDEX review_due_idx/);
  });
});
