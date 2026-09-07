import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { applyLocalMigrations } from "../script/migrations";
import { getQuestion, LESSONS } from "@/content";
import { CERTIFICATE_PASSING_PERCENT } from "@/lib/scoring";

vi.mock("server-only", () => ({}));

process.env.PYQUEST_DB = join(mkdtempSync(join(tmpdir(), "pyquest-quiz-")), "test.db");
beforeAll(() => {
  const database = new Database(process.env.PYQUEST_DB);
  applyLocalMigrations(database);
  database.close();
});

describe("Quiz grading integrity & authoritative scoring", () => {
  it("exports CERTIFICATE_PASSING_PERCENT as 80%", () => {
    expect(CERTIFICATE_PASSING_PERCENT).toBe(80);
  });

  it("retrieves canonical answer keys via getQuestion", () => {
    const sampleLesson = LESSONS[0];
    expect(sampleLesson.quiz.length).toBeGreaterThan(0);

    const firstQ = sampleLesson.quiz[0];
    const retrieved = getQuestion(firstQ.id);
    expect(retrieved).toBeDefined();
    expect(retrieved?.id).toBe(firstQ.id);
    expect(retrieved?.answer).toBe(firstQ.answer);
    expect(typeof retrieved?.answer).toBe("number");
  });

  it("authoritatively computes quiz score from answer choices", () => {
    const sampleLesson = LESSONS[0];
    const questions = sampleLesson.quiz;
    expect(questions.length).toBeGreaterThan(1);

    // Simulate all correct choices
    const allCorrectAnswers = questions.map((q) => ({
      questionId: q.id,
      chosen: q.answer,
    }));

    let verifiedScore = 0;
    for (const ans of allCorrectAnswers) {
      const q = getQuestion(ans.questionId);
      if (q && q.answer === ans.chosen) {
        verifiedScore++;
      }
    }
    expect(verifiedScore).toBe(questions.length);

    // Simulate tampering: choosing wrong answer
    const tamperedAnswers = questions.map((q, idx) => ({
      questionId: q.id,
      chosen: idx === 0 ? (q.answer + 1) % 4 : q.answer,
    }));

    let tamperedScore = 0;
    for (const ans of tamperedAnswers) {
      const q = getQuestion(ans.questionId);
      if (q && q.answer === ans.chosen) {
        tamperedScore++;
      }
    }
    expect(tamperedScore).toBe(questions.length - 1);
  });
});
