import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { CHEATSHEETS, COURSES, LESSONS, MODULES, getModule } from "@/content";
import { DESCRIPTION_MAX } from "@/lib/lesson-seo";
import {
  DESCRIPTION_MIN,
  cheatSheetDescription,
  courseQuizzesDescription,
  lessonLabDescription,
  moduleQuizzesDescription,
} from "@/lib/seo-descriptions";

const read = (file: string) => fs.readFileSync(path.resolve(__dirname, "..", file), "utf-8");

function expectSearchLength(description: string) {
  expect(description.length).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
  expect(description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
}

describe("descriptions built from the curriculum", () => {
  it("gives every cheat sheet a description of search length", () => {
    for (const sheet of CHEATSHEETS) expectSearchLength(cheatSheetDescription(sheet.intro, getModule(sheet.moduleId)?.title ?? sheet.title));
  });

  it("gives every course's and module's quiz page a description of search length", () => {
    for (const course of COURSES) expectSearchLength(courseQuizzesDescription(course.name));
    for (const courseModule of MODULES) expectSearchLength(moduleQuizzesDescription(courseModule.title, courseModule.blurb));
  });

  it("gives every lesson Lab a description of search length", () => {
    for (const lesson of LESSONS) expectSearchLength(lessonLabDescription(lesson.title));
  });
});

describe("fixed descriptions the live audit flagged", () => {
  // OpenSEO audit of the live site, 2026-12-12: these were under 70 or over 160 characters.
  const pages = [
    "src/app/courses/page.tsx",
    "src/app/quizzes/(hub)/page.tsx",
    "src/app/reference/page.tsx",
    "src/app/achievements/page.tsx",
  ];
  it.each(pages)("%s states a description of search length", (file) => {
    const match = read(file).match(/description:\s*"([^"]+)"/);
    expect(match).not.toBeNull();
    expectSearchLength(match![1]);
  });
});

describe("pages kept out of search say so in both signals", () => {
  it("search carries noindex in its own metadata, matching the middleware header", () => {
    expect(read("src/app/search/page.tsx")).toContain("robots: { index: false, follow: false }");
  });
});

describe("the flashcards page", () => {
  it("has server-rendered text about the decks, with a link to each module deck", () => {
    const source = read("src/app/flashcards/page.tsx");
    expect(source).toContain('data-testid="flashcards-about"');
    expect(source).toContain("flashcardsDeckHref(courseModule.id)");
  });
});
