import { describe, expect, it } from "vite-plus/test";
import { QUIZ_ATTEMPT_SIZE, drawLessonQuestions } from "../src/lib/quiz-draw";

const KINDS = ["concept", "predict-output", "spot-the-bug", "syntax", "true-false", "multi-select", "fill-blank", "order-lines", "match-output"];

/** 18 questions: 7 easy, 8 medium, 3 hard; every kind present, 5 predict-output. */
function bank() {
  const rows: { id: string; kind: string; difficulty: string }[] = [];
  const kinds = [...KINDS, "predict-output", "predict-output", "predict-output", "predict-output", "concept", "spot-the-bug", "fill-blank", "multi-select", "true-false"];
  kinds.forEach((kind, i) => rows.push({ id: `q${i + 1}`, kind, difficulty: i < 7 ? "easy" : i < 15 ? "medium" : "hard" }));
  return rows;
}

/** A small seeded generator so the tests are repeatable. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe("drawLessonQuestions", () => {
  it("draws 12 with the 5, 5, 2 mix, every kind, and no repeat", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const drawn = drawLessonQuestions(bank(), seeded(seed));
      expect(drawn).toHaveLength(QUIZ_ATTEMPT_SIZE);
      expect(new Set(drawn.map((q) => q.id)).size).toBe(QUIZ_ATTEMPT_SIZE);
      expect(drawn.filter((q) => q.difficulty === "easy")).toHaveLength(5);
      expect(drawn.filter((q) => q.difficulty === "medium")).toHaveLength(5);
      expect(drawn.filter((q) => q.difficulty === "hard")).toHaveLength(2);
      expect(new Set(drawn.map((q) => q.kind)).size).toBe(KINDS.length);
      expect(drawn.filter((q) => q.kind === "predict-output").length).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps bank order and gives different sets on different draws", () => {
    const pool = bank();
    const order = new Map(pool.map((q, i) => [q.id, i]));
    const sets = new Set<string>();
    for (let seed = 1; seed <= 20; seed += 1) {
      const drawn = drawLessonQuestions(pool, seeded(seed));
      const positions = drawn.map((q) => order.get(q.id)!);
      expect(positions).toEqual([...positions].sort((a, b) => a - b));
      sets.add(drawn.map((q) => q.id).join(","));
    }
    expect(sets.size).toBeGreaterThan(10);
  });

  it("returns a bank of 12 or fewer whole", () => {
    const pool = bank().slice(0, 12);
    expect(drawLessonQuestions(pool, seeded(3))).toEqual(pool);
  });

  it("tops up from other difficulties when one has too few questions", () => {
    const pool = bank().map((q) => (q.difficulty === "hard" ? { ...q, difficulty: "medium" } : q));
    const drawn = drawLessonQuestions(pool, seeded(9));
    expect(drawn).toHaveLength(QUIZ_ATTEMPT_SIZE);
    expect(drawn.filter((q) => q.difficulty === "easy")).toHaveLength(5);
  });
});

describe("quiz banks", () => {
  it("every lesson of the course plan holds a bank of 18 that draws a full attempt", async () => {
    const { readFileSync } = await import("node:fs");
    const plan = JSON.parse(readFileSync("content/course-plan.json", "utf8")) as { courses: Record<string, { lessons: string[] }> };
    const ids = Object.values(plan.courses).flatMap((course) => course.lessons);
    expect(ids.length).toBeGreaterThanOrEqual(62);
    for (const id of ids) {
      const bankFile = JSON.parse(readFileSync(`content/quizzes/${id}.json`, "utf8")) as { questions: { id: string; kind: string; difficulty: string }[] };
      expect(bankFile.questions, id).toHaveLength(18);
      const drawn = drawLessonQuestions(bankFile.questions);
      expect(drawn, id).toHaveLength(QUIZ_ATTEMPT_SIZE);
    }
  });
});
