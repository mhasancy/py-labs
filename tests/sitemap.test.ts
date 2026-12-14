import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

const sitemap = readFileSync(new URL("../src/app/sitemap.ts", import.meta.url), "utf8");

describe("sitemap routes", () => {
  it("builds every learning path through the route builders", () => {
    expect(sitemap).not.toContain("new Date()");
    expect(sitemap).not.toMatch(/`\$\{baseUrl\}\/(lesson|module|quiz|exam|lab|cheatsheet|course)\//);
  });
  it("lists only indexable, section-first paths, each once", async () => {
    const { default: build } = await import("../src/app/sitemap");
    const { isNoIndexPath } = await import("../src/lib/seo");
    const paths = build().map((entry) => new URL(entry.url).pathname);
    expect(paths.filter((path) => isNoIndexPath(path))).toEqual([]);
    expect(paths).toContain("/quizzes/python-foundations");
    expect(paths).toContain("/quizzes/python-foundations/basics");
    expect(paths.filter((path) => /\/(exam|final-exam|placement-exam)$/.test(path))).toEqual([]);
    expect(paths).toContain("/courses/python-foundations/basics");
    const { LESSONS } = await import("../src/content");
    const { pathForLessonQuiz } = await import("../src/lib/routes");
    const quizLesson = LESSONS.find((lesson) => lesson.quizCount > 0);
    expect(quizLesson).toBeDefined();
    expect(paths).toContain(pathForLessonQuiz(quizLesson!.id));
    expect(paths).toContain("/quizzes");
    expect(paths).toContain("/playground");
    expect(paths).toContain("/projects");
    expect(paths).toContain("/interview-questions");
    expect(paths).toContain("/about");
    expect(paths).toContain("/teachers");
    expect(paths).toContain("/cheatsheets/all");
    expect(paths).not.toContain("/leaderboard");
    expect(paths).not.toContain("/search");
    expect(paths.filter((path) => /^\/(lesson|module|quiz|exam|lab|cheatsheet|course|docs)(\/|$)/.test(path))).toEqual([]);
    expect(new Set(paths).size).toBe(paths.length);
  });
  it("dates every entry by the newest release, not by the request", async () => {
    const { default: build } = await import("../src/app/sitemap");
    const { CHANGELOG } = await import("../src/lib/version");
    const newest = Math.max(...CHANGELOG.map((entry) => entry.date));
    const dates = new Set(build().map((entry) => new Date(entry.lastModified ?? 0).getTime()));
    expect([...dates]).toEqual([newest]);
  });
});
