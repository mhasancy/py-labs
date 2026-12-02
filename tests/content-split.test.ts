import { createHash } from "node:crypto";
import { statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LESSONS, allQuestions, findQuestion, loadLesson, moduleQuestions, MODULES, STATS } from "../src/content";
import { FULL_LESSONS } from "./helpers/lessons";

describe("split course content", () => {
  it("keeps the always-loaded index small so cold starts stay cheap", () => {
    expect(statSync(join(process.cwd(), "src/content/bundle.json")).size).toBeLessThan(400_000);
  });

  it("loads a full lesson on demand and rejects unknown ids", async () => {
    const lesson = await loadLesson("first-program");
    expect(lesson?.enriched?.concept_html.length).toBeGreaterThan(0);
    expect(lesson?.quiz.length).toBe(LESSONS.find((item) => item.id === "first-program")!.quizCount);
    expect(await loadLesson("no-such-lesson")).toBeUndefined();
    expect(await loadLesson("__proto__")).toBeUndefined();
  });

  it("precomputed quiz revisions equal the digest assessment code used to compute at runtime", () => {
    for (const lesson of FULL_LESSONS) {
      expect(lesson.quizRevision).toBe(createHash("sha256").update(JSON.stringify(lesson.quiz)).digest("hex"));
      expect(lesson.hasExercise).toBe(Boolean(lesson.exercise));
    }
  });

  it("finds any question by id without loading the whole bank", async () => {
    const sample = FULL_LESSONS.at(-1)!.quiz[0];
    expect((await findQuestion(sample.id))?.id).toBe(sample.id);
    expect(await findQuestion("nope")).toBeUndefined();
  });

  it("module and course question banks match the stats", async () => {
    expect((await allQuestions()).length).toBe(STATS.questions);
    for (const courseModule of MODULES) {
      expect((await moduleQuestions(courseModule.id)).length).toBe(courseModule.lessons.reduce((sum, lesson) => sum + lesson.quizCount, 0));
    }
  });
});
