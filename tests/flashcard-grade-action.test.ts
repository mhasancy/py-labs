/**
 * WI-15: gradeFlashcard against a real migrated SQLite database. "Still
 * learning" queues the question for review at box 0, due now, once; "Know it"
 * and guests write nothing.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./db/queries/fixture";
import { LESSONS, loadLesson } from "@/content";

vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({ user: { id: 1 } as { id: number } | null, allowed: true }));
vi.mock("@/lib/session", () => ({ currentUser: vi.fn(async () => state.user) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: vi.fn(async () => state.allowed) }));

let fixture: ReturnType<typeof queryFixture>;
let action: typeof import("../src/app/actions/learn");
let questionId = "";

const rows = () =>
  fixture.sqlite.prepare("SELECT user_id, lesson_id, question_index, question_id, box, due_at, reviews FROM review_items").all() as {
    user_id: number; lesson_id: string; question_index: number; question_id: string; box: number; due_at: number; reviews: number;
  }[];

beforeAll(async () => {
  fixture = queryFixture("flashcard-grade-action");
  action = await import("../src/app/actions/learn");
  const lesson = await loadLesson(LESSONS[0].id);
  questionId = lesson!.quiz[2].id;
});

afterAll(async () => {
  await fixture.close();
});

beforeEach(() => {
  state.user = { id: 1 };
  state.allowed = true;
  fixture.sqlite.exec("DELETE FROM review_items;");
});

describe("gradeFlashcard", () => {
  it("rejects malformed input", async () => {
    expect(await action.gradeFlashcard({ questionId, known: "no" })).toEqual({ ok: false, message: "Unknown card." });
    expect(await action.gradeFlashcard({ questionId: "", known: false })).toEqual({ ok: false, message: "Unknown card." });
    expect(await action.gradeFlashcard({ questionId: "x".repeat(121), known: false })).toEqual({ ok: false, message: "Unknown card." });
    expect(await action.gradeFlashcard({ questionId, known: false, extra: 1 })).toEqual({ ok: false, message: "Unknown card." });
    expect(await action.gradeFlashcard({ questionId: "invented-question", known: false })).toEqual({ ok: false, message: "Unknown card." });
    expect(rows()).toEqual([]);
  });

  it("lets a guest use both buttons and saves nothing", async () => {
    state.user = null;
    expect(await action.gradeFlashcard({ questionId, known: false })).toEqual({ ok: true, data: { saved: false } });
    expect(await action.gradeFlashcard({ questionId, known: true })).toEqual({ ok: true, data: { saved: false } });
    expect(rows()).toEqual([]);
  });

  it("queues a still-learning card once, at box 0 and due now", async () => {
    const before = Date.now();
    expect(await action.gradeFlashcard({ questionId, known: false })).toEqual({ ok: true, data: { saved: true } });
    expect(await action.gradeFlashcard({ questionId, known: false })).toEqual({ ok: true, data: { saved: true } });
    const queued = rows();
    expect(queued).toHaveLength(1);
    expect(queued[0]).toMatchObject({ user_id: 1, lesson_id: LESSONS[0].id, question_index: 1000000002, question_id: questionId, box: 0, reviews: 0 });
    expect(queued[0].due_at).toBeGreaterThanOrEqual(before);
    expect(queued[0].due_at).toBeLessThanOrEqual(Date.now());
  });

  it("puts a card already in the queue back to box 0", async () => {
    await action.gradeFlashcard({ questionId, known: false });
    fixture.sqlite.prepare("UPDATE review_items SET box = 4, due_at = ? WHERE user_id = 1").run(Date.now() + 86_400_000);
    await action.gradeFlashcard({ questionId, known: false });
    expect(rows()).toMatchObject([{ box: 0 }]);
    expect(rows()[0].due_at).toBeLessThanOrEqual(Date.now());
  });

  it("changes nothing on the server for Know it", async () => {
    expect(await action.gradeFlashcard({ questionId, known: true })).toEqual({ ok: true, data: { saved: false } });
    expect(rows()).toEqual([]);
  });

  it("shows the queued card on the learner's due review list", async () => {
    await action.gradeFlashcard({ questionId, known: false });
    const { dueAssessmentReviews } = await import("@/lib/assessment");
    const due = await dueAssessmentReviews(1);
    expect(due.map((card) => card.questionId)).toEqual([questionId]);
    expect(JSON.stringify(due)).not.toContain("\"answer\"");
  });

  it("respects the learning rate budget", async () => {
    state.allowed = false;
    expect((await action.gradeFlashcard({ questionId, known: false })).ok).toBe(false);
    expect(rows()).toEqual([]);
  });
});
