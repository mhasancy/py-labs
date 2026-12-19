import { describe, expect, it } from "vite-plus/test";
import { isAnswered, type PublicQuestion } from "@/lib/quiz-kinds";

const base = { id: "q1", q: "?", difficulty: "easy" } as const;
const blank = { ...base, kind: "fill-blank", code: "print(__)", output: "1" } as PublicQuestion;
const multi = { ...base, kind: "multi-select", options: ["a", "b"] } as PublicQuestion;
const match = {
  ...base,
  kind: "match-output",
  snippets: [{ id: "s0", code: "print(1)" }, { id: "s1", code: "print(2)" }],
  outputs: [{ id: "o0", text: "1" }, { id: "o1", text: "2" }],
} as PublicQuestion;
const choice = { ...base, kind: "concept", options: ["a", "b"] } as PublicQuestion;

describe("isAnswered", () => {
  it("needs a draft", () => {
    expect(isAnswered(choice, undefined)).toBe(false);
    expect(isAnswered(choice, { chosenOptionId: "q1:0" })).toBe(true);
  });

  it("treats a cleared blank as unanswered", () => {
    expect(isAnswered(blank, { text: "   " })).toBe(false);
    expect(isAnswered(blank, { text: "1" })).toBe(true);
  });

  it("treats a multi-select with nothing ticked as unanswered", () => {
    expect(isAnswered(multi, { chosenOptionIds: [] })).toBe(false);
    expect(isAnswered(multi, { chosenOptionIds: ["q1:1"] })).toBe(true);
  });

  it("needs every snippet matched", () => {
    expect(isAnswered(match, { matches: [{ snippetId: "s0", outputId: "o0" }] })).toBe(false);
    expect(isAnswered(match, { matches: [{ snippetId: "s0", outputId: "o0" }, { snippetId: "s1", outputId: "o1" }] })).toBe(true);
  });
});
