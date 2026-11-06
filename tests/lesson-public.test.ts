import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { splitLesson } from "../script/lesson-public.mjs";

const EXERCISE_KEYS = ["exercise", "exercises", "practice_tasks", "practice_exercises", "self_study_exercises"];
const EXERCISE_SECRETS = ["solution", "solution_code", "hints", "hint", "test_cases", "tests", "expected_output", "expectedOutput"];
const QUIZ_KEYS = ["quiz", "interactive_quiz", "quiz_questions", "additional_quiz_questions"];
const QUIZ_SECRETS = ["answer", "explain"];

function leaks(value: unknown, path: string, secretFields: string[] | null, out: string[]): void {
  if (Array.isArray(value)) return value.forEach((item) => leaks(item, path, secretFields, out));
  if (value === null || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (secretFields?.includes(key)) out.push(`${path}.${key}`);
    const next = EXERCISE_KEYS.includes(key) ? EXERCISE_SECRETS : QUIZ_KEYS.includes(key) ? QUIZ_SECRETS : null;
    leaks(child, `${path}.${key}`, next, out);
  }
}

const lessons = readdirSync("content/lessons")
  .filter((name) => name.endsWith(".json"))
  .map((name) => ({ name, json: JSON.parse(readFileSync(`content/lessons/${name}`, "utf8")) }));

describe("public lesson JSON", () => {
  it("removes every answer key, solution, hint and test from the browser copy", () => {
    const found: string[] = [];
    for (const { name, json } of lessons) leaks(splitLesson(json).publicLesson, name, null, found);
    expect(found).toEqual([]);
  });

  it("moves the removed values into the server-only secrets, keyed by path", () => {
    const { publicLesson, secrets } = splitLesson({
      exercises: [{ title: "Lab", hints: ["a", "b"], solution: "print(1)", expected_output: "1" }],
      additional_quiz_questions: [{ q: "?", options: ["x", "y"], answer: 1, explain: "because" }],
    });
    expect(publicLesson.exercises[0]).toEqual({ title: "Lab", hintCount: 2 });
    expect(publicLesson.additional_quiz_questions[0]).toEqual({ q: "?", options: ["x", "y"] });
    expect(secrets).toMatchObject({
      "exercises.0.hints": ["a", "b"],
      "exercises.0.solution": "print(1)",
      "exercises.0.expected_output": "1",
      "additional_quiz_questions.0.answer": 1,
      "additional_quiz_questions.0.explain": "because",
    });
  });

  it("removes solution_code and tests from practice exercises and the main exercise", () => {
    const { publicLesson, secrets } = splitLesson({
      practice_exercises: [{ title: "Lab", hint: "try x", solution_code: "x = 1", tests: "assert x == 1" }],
      exercise: { prompt: "p", starter: "s", hints: ["h"], solution: "x = 1", tests: "assert x == 1" },
    });
    expect(publicLesson.practice_exercises[0]).toEqual({ title: "Lab" });
    expect(publicLesson.exercise).toEqual({ prompt: "p", starter: "s", hintCount: 1 });
    expect(secrets).toMatchObject({
      "practice_exercises.0.hint": "try x",
      "practice_exercises.0.solution_code": "x = 1",
      "practice_exercises.0.tests": "assert x == 1",
      "exercise.tests": "assert x == 1",
    });
  });

  it("keeps published teaching content: worked-example solutions, FAQ answers and explanations", () => {
    const { publicLesson, secrets } = splitLesson({
      worked_examples: [{ solution: "x = 1", explanation: "sets x" }],
      faq: [{ question: "Why?", answer: "Because." }],
    });
    expect(publicLesson.worked_examples[0]).toEqual({ solution: "x = 1", explanation: "sets x" });
    expect(publicLesson.faq[0].answer).toBe("Because.");
    expect(secrets).toEqual({});
  });

  it("finds secrets under enriched_content as well as the root", () => {
    const { secrets } = splitLesson({ enriched_content: { exercises: [{ solution: "s" }] } });
    expect(Object.keys(secrets)).toEqual(["enriched_content.exercises.0.solution"]);
  });

  // A view that only swapped its import is correct while its lesson has no labs, tasks or booster
  // quiz to render. Once such data is authored, the view must fetch the removed fields on demand.
  it("has every view that renders exercises or a booster quiz use the reveal hook", () => {
    const RENDERED = ["exercises", "practice_tasks", "practice_exercises", "additional_quiz_questions", "quiz_questions", "interactive_quiz"];
    const viewDir = "src/app/lesson/[id]";
    const missing = readdirSync(viewDir)
      .filter((name) => name.endsWith("-view.tsx"))
      .filter((name) => {
        const source = readFileSync(`${viewDir}/${name}`, "utf8");
        // Content-only views have their own published examples and do not read
        // the authored exercise/quiz bank. They need no secret-reveal hook.
        if (!/import\s+lessonData\s+from/.test(source)) return false;
        const { publicLesson } = splitLesson(JSON.parse(readFileSync(`content/lessons/${name.replace("-view.tsx", ".json")}`, "utf8")));
        const hasItems = RENDERED.some((key) => publicLesson[key]?.length || publicLesson.enriched_content?.[key]?.length);
        return hasItems && !source.includes("useLessonSecrets(");
      });
    expect(missing).toEqual([]);
  });
});
