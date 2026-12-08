import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

const sitemap = readFileSync(new URL("../src/app/sitemap.ts", import.meta.url), "utf8");

describe("sitemap routes", () => {
  it("builds every learning path through the route builders", () => {
    expect(sitemap).toContain("pathForModuleExam(mod.id)");
    expect(sitemap).not.toMatch(/`\$\{baseUrl\}\/(lesson|module|quiz|exam|lab|cheatsheet|course)\//);
  });
  it("lists one final exam per released course and only section-first paths", async () => {
    const { default: build } = await import("../src/app/sitemap");
    const paths = build().map((entry) => new URL(entry.url).pathname);
    expect(paths.filter((path) => path.endsWith("/final-exam"))).toEqual([
      "/quizzes/python-foundations/final-exam",
      "/quizzes/practical-python/final-exam",
      "/quizzes/python-in-depth/final-exam",
    ]);
    expect(paths).toContain("/courses/python-foundations/basics");
    expect(paths).toContain("/quizzes/python-foundations/basics/exam");
    expect(paths.filter((path) => /^\/(lesson|module|quiz|exam|lab|cheatsheet|course|docs)(\/|$)/.test(path))).toEqual([]);
    expect(new Set(paths).size).toBe(paths.length);
  });
});
