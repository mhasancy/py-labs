/**
 * WI-18: search now covers Lab tasks and lesson quizzes. It must never index
 * or show an answer, an explanation, a question, a solution, an expected output,
 * a test or a hint, because quiz questions are shared with module and final
 * exams and Lab solutions are server-only.
 */
import { beforeAll, describe, expect, it } from "vite-plus/test";
import { readFileSync, readdirSync } from "node:fs";
import { LESSONS, getSearchDocs, loadLesson, moduleForLesson, searchContent } from "@/content";
import { lessonLabHref } from "@/lib/course-url";
import type { QuizQuestion } from "@/content";

/** Lines long enough to mean something on their own; shorter ones (`5`, `True`) appear everywhere. */
const meaningful = (text: string | undefined) =>
  (text ?? "").split("\n").map((line) => line.trim()).filter((line) => line.length >= 12);

function keyText(question: QuizQuestion): string[] {
  const out = [question.explain, question.q.replace(/<[^>]+>/g, " ")];
  switch (question.kind) {
    case "true-false":
      break;
    case "multi-select":
      out.push(...question.answer.map((index) => question.options[index]));
      break;
    case "fill-blank":
      out.push(...question.answer, question.output, question.code);
      break;
    case "order-lines":
      out.push(question.lines.join("\n"), question.output);
      break;
    case "match-output":
      out.push(...question.pairs.flatMap((pair) => [pair.output]));
      break;
    default:
      out.push(question.options[question.answer]);
  }
  return out.flatMap(meaningful);
}

/**
 * Text a guest or learner already sees: the public course metadata, every
 * public lesson page, and every Lab prompt and starter (the Lab shows them).
 * Key text found there gives nothing away; text found nowhere there must
 * never reach search.
 */
async function shownText(): Promise<string> {
  const parts = [readFileSync("src/content/bundle.json", "utf8")];
  for (const file of readdirSync("src/content/lessons-public")) parts.push(readFileSync(`src/content/lessons-public/${file}`, "utf8"));
  for (const meta of LESSONS) for (const task of (await loadLesson(meta.id))?.labTasks ?? []) parts.push(task.prompt, task.starter);
  // The prompts as the Lab renders them (tags out, entities decoded).
  parts.push(readFileSync("src/content/search-labs.json", "utf8"));
  return parts.join("\n");
}

let cached: Promise<Set<string>> | undefined;
const secrets = () => (cached ??= collectSecrets());

async function collectSecrets() {
  const shown = await shownText();
  const visible = (text: string) => shown.includes(text) || shown.includes(JSON.stringify(text).slice(1, -1));
  const forbidden = new Set<string>();
  for (const meta of LESSONS) {
    const lesson = await loadLesson(meta.id);
    if (!lesson) continue;
    for (const question of lesson.quiz) {
      // Questions and explanations are exam material and never public.
      for (const text of [question.explain, question.q.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()]) if (text.length >= 12) forbidden.add(text);
      for (const text of keyText(question)) if (!visible(text)) forbidden.add(text);
    }
    for (const task of lesson.labTasks ?? []) {
      for (const text of [...meaningful(task.solution), ...meaningful(task.expectedOutput), ...meaningful(task.tests), ...task.hints.flatMap(meaningful)]) {
        if (!visible(text)) forbidden.add(text);
      }
    }
  }
  return forbidden;
}

describe("search never exposes answers", () => {
  // Reading every lesson and every public page once takes a few seconds.
  beforeAll(async () => {
    await secrets();
  }, 60_000);

  it("indexes Lab and quiz documents with no answer, question, solution, output, test or hint text", async () => {
    const forbidden = await secrets();
    expect(forbidden.size).toBeGreaterThan(1000);
    const docs = (await getSearchDocs()).filter((doc) => doc.kind === "lab" || doc.kind === "quiz");
    expect(docs.filter((doc) => doc.kind === "lab").length).toBeGreaterThan(300);
    expect(docs.filter((doc) => doc.kind === "quiz").length).toBeGreaterThan(40);
    const leaks = docs.flatMap((doc) => [...forbidden].filter((text) => `${doc.title} ${doc.subtitle} ${doc.text}`.includes(text)).map((text) => `${doc.kind}:${doc.id}: ${text}`));
    expect(leaks).toEqual([]);
  });

  it("builds each Lab document from its task title and prompt only, and each quiz document from the lesson summary", async () => {
    const docs = await getSearchDocs();
    for (const meta of LESSONS) {
      const lesson = await loadLesson(meta.id);
      (lesson?.labTasks ?? []).forEach((task, index) => {
        const doc = docs.find((item) => item.kind === "lab" && item.id === `${meta.id}-${index + 1}`);
        if (!doc) return; // unreleased course: no Lab page, no document
        expect(doc.title).toBe(task.title);
        expect(doc.text).toBe(task.prompt.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
        const courseModule = moduleForLesson(meta.id)!;
        expect(doc.href).toBe(`${lessonLabHref(courseModule.course, courseModule.id, meta.id)}#lab-task-${index + 1}`);
      });
      const quiz = docs.find((item) => item.kind === "quiz" && item.id === meta.id);
      if (quiz) expect(quiz.text).toBe(meta.summary);
    }
  });

  it("keeps the generated Lab index to titles and prompts", () => {
    const rows = JSON.parse(readFileSync("src/content/search-labs.json", "utf8")) as Record<string, unknown>[];
    expect(rows.length).toBe(420);
    for (const row of rows) expect(Object.keys(row).sort()).toEqual(["lessonId", "n", "text", "title"]);
  });

  it("returns no snippet with answer text for a broad query", async () => {
    const forbidden = await secrets();
    for (const query of ["print", "list", "loop", "error", "dictionary", "function"]) {
      for (const result of await searchContent(query, 200)) {
        if (result.kind !== "lab" && result.kind !== "quiz") continue;
        expect([...forbidden].filter((text) => result.snippet.includes(text)), `${query} ${result.id}`).toEqual([]);
      }
    }
  });
});
