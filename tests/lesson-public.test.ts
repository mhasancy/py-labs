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

  // The reveal action serves lesson-secrets.json, so that file must hold only
  // what the one lesson renderer reveals: never a scored lesson-quiz key.
  it("makes only renderer-referenced paths revealable, never a scored quiz key", () => {
    const revealable = JSON.parse(readFileSync("src/content/lesson-secrets.json", "utf8")) as Record<string, Record<string, unknown>>;
    const referenced = new Map<string, Set<string>>();
    for (const name of readdirSync("src/content/lessons")) {
      const enriched = JSON.parse(readFileSync(`src/content/lessons/${name}`, "utf8")).enriched;
      if (!enriched) continue;
      const paths = JSON.stringify(enriched).match(/"(?:hintsPath|solutionPath|expectedOutputPath|answerPath|explainPath)":"([^"]+)"/g) ?? [];
      referenced.set(name.slice(0, -5), new Set(paths.map((entry) => entry.split(":")[1].slice(1, -1))));
    }
    const norm = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase();
    const scored = new Set(readdirSync("content/quizzes").flatMap((name) => JSON.parse(readFileSync(`content/quizzes/${name}`, "utf8")).questions.map((q: { q: string }) => norm(q.q))));
    const unexpected: string[] = [];
    for (const [id, byPath] of Object.entries(revealable)) {
      const lesson = JSON.parse(readFileSync(`content/lessons/${id}.json`, "utf8"));
      for (const path of Object.keys(byPath)) {
        if (!referenced.get(id)?.has(path) || /^quiz\./.test(path)) unexpected.push(`${id} ${path}`);
        const question = path.match(/^(.*)\.(?:answer|explain)$/)?.[1].split(".").reduce((node, key) => node?.[key], lesson);
        if (question?.q && scored.has(norm(question.q))) unexpected.push(`${id} ${path} (scored question)`);
      }
    }
    expect(unexpected).toEqual([]);
    expect(Object.keys(revealable).length).toBeGreaterThan(0);
  });
});
