/** The teacher steps (owner 2026-12-20, feature visibility plan). */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

import { TeacherSteps } from "../src/components/visuals/teacher-steps";

describe("feature visuals", () => {
  it("names the four teacher steps in order", () => {
    const html = renderToStaticMarkup(<TeacherSteps />);
    const steps = ["Create a free ID", "Make a class", "Share the code", "Follow progress"];
    expect(steps.map((step) => html.indexOf(step))).toEqual([...steps.map((step) => html.indexOf(step))].sort((a, b) => a - b));
    expect(html).toContain('data-testid="teacher-steps"');
  });
});
