import { readFileSync } from "node:fs";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

const source = readFileSync(new URL("../src/app/interview-questions/page.tsx", import.meta.url), "utf8");

describe("Python interview questions page", { timeout: 30_000 }, () => {
  it("is built from the lessons' public questions, never from the graded quiz bank", () => {
    expect(source).toContain("enriched?.faq");
    expect(source).not.toMatch(/\.quiz\b|publicQuestion|answerText/);
  });

  it("lists every released lesson's questions once, with matching structured data", async () => {
    const { COURSES, courseModules, loadLesson } = await import("../src/content");
    let expected = 0;
    for (const course of COURSES.filter((item) => item.released)) {
      for (const courseModule of courseModules(course.id)) {
        for (const meta of courseModule.lessons) {
          const lesson = await loadLesson(meta.id);
          expected += (lesson?.enriched?.faq ?? []).filter((item) => item.question?.trim() && item.answer?.trim()).length;
        }
      }
    }
    expect(expected).toBeGreaterThan(100);

    const { default: Page } = await import("../src/app/interview-questions/page");
    const page = (await Page()) as ReactElement<{ children: ReactElement[] }>;
    const jsonLd = page.props.children[0] as ReactElement<{ data: { mainEntity: unknown[] } }>;
    expect(jsonLd.props.data.mainEntity).toHaveLength(expected);
  });
});
