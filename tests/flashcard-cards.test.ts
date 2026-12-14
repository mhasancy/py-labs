/** Flashcards keep only questions you can answer in your head (plan V6). */
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

const { MODULES, moduleQuestions } = await import("@/content");
const { FLASHCARD_EXCLUDED_KINDS, flashcardModuleIds, flashcardQuestions } = await import("@/lib/flashcard-cards");

describe("flashcardQuestions", () => {
  it("drops order-lines and match-output and keeps the other kinds in order", () => {
    expect([...FLASHCARD_EXCLUDED_KINDS].sort()).toEqual(["match-output", "order-lines"]);
    const cards = [
      { id: "a", kind: "concept" },
      { id: "b", kind: "order-lines" },
      { id: "c", kind: "match-output" },
      { id: "d", kind: "predict-output" },
    ];
    expect(flashcardQuestions(cards).map((card) => card.id)).toEqual(["a", "d"]);
  });
});

describe("flashcardModuleIds", () => {
  it("is the set of modules that keep at least one card after filtering", async () => {
    const expected = new Set<string>();
    let kept = 0;
    let all = 0;
    for (const courseModule of MODULES) {
      const questions = await moduleQuestions(courseModule.id);
      const cards = flashcardQuestions(questions);
      all += questions.length;
      kept += cards.length;
      if (cards.length > 0) expected.add(courseModule.id);
    }
    expect(await flashcardModuleIds()).toEqual(expected);
    // The total is the quiz questions minus the two excluded kinds.
    let excluded = 0;
    for (const courseModule of MODULES) {
      excluded += (await moduleQuestions(courseModule.id)).filter((q) => FLASHCARD_EXCLUDED_KINDS.has(q.kind)).length;
    }
    expect(kept).toBe(all - excluded);
  });
});
