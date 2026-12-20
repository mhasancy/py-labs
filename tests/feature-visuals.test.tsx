/** The course road and the teacher steps (owner 2026-12-20, feature visibility plan). */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

import { CourseRoad } from "../src/components/visuals/course-road";
import { TeacherSteps } from "../src/components/visuals/teacher-steps";
import { courseCatalog } from "../src/lib/course-catalog";
import { EMPTY_PROGRESS } from "../src/lib/scoring";

describe("feature visuals", () => {
  it("draws every open course on the road, in order, with its projects", () => {
    const catalog = courseCatalog(EMPTY_PROGRESS);
    const html = renderToStaticMarkup(<CourseRoad catalog={catalog} />);
    const open = catalog.filter((summary) => summary.availability === "open");
    let last = -1;
    for (const summary of open) {
      const at = html.indexOf(summary.course.name);
      expect(at).toBeGreaterThan(last);
      last = at;
    }
    expect(html).toContain("Start here");
    expect(html).toContain("3 projects");
  });

  it("names the four teacher steps in order", () => {
    const html = renderToStaticMarkup(<TeacherSteps />);
    const steps = ["Create a free ID", "Make a class", "Share the code", "Follow progress"];
    expect(steps.map((step) => html.indexOf(step))).toEqual([...steps.map((step) => html.indexOf(step))].sort((a, b) => a - b));
    expect(html).toContain('data-testid="teacher-steps"');
  });
});
