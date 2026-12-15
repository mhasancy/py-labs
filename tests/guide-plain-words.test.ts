/** The guide's overview is in plain words for school students (plan V3). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(process.cwd(), "src/components/guide-client.tsx"), "utf8");

describe("guide overview wording", () => {
  it.each(["WebAssembly", "Client-side", "Conflict and duplicate", "Personalized learning profile", "Pro tips", "cloud Drive", "(FAQ)"])(
    "does not use %s",
    (phrase) => {
      expect(source).not.toContain(phrase);
    },
  );

  it.each([
    "Make your free ID",
    "Courses and lessons",
    "The playground and saving",
    "Quizzes, exams and certificates",
    "Your Drive and sharing files",
    "Practice: Labs, examples and flashcards",
    "XP, levels, seasons and boards",
    "Keeping your account safe",
    "Shortcuts",
    "Text size and easier reading",
    "Feedback and help",
    "Questions people ask",
  ])("has the section %s", (title) => {
    expect(source).toContain(`title: "${title}"`);
  });
});
