// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("@/app/actions/learn", () => ({ touchLesson: vi.fn(), viewLesson: vi.fn() }));
vi.mock("@/lib/python", () => ({ prewarmPython: () => () => undefined }));
vi.mock("@/components/xp-toast", () => ({ emitXpToast: vi.fn() }));

const { LessonClient } = await import("@/components/lesson-client");
const props = { lessonId: "what-is-python", lessonPath: "/courses/python-foundations/basics/what-is-python", moduleLessonIds: ["what-is-python"], initialModuleCompleted: 0 };
const line = "Free account: save your progress, keep a daily streak, earn badges and a certificate.";

afterEach(cleanup);

describe("guest line on the lesson completion card (WI-2c)", () => {
  it("tells a guest what a free account adds, beside the existing sign-up link", () => {
    render(<LessonClient {...props} signedIn={false} completed={false} />);
    expect(screen.getByTestId("text-guest-benefits").textContent).toBe(line);
    expect(screen.getByTestId("button-create-id-completion").getAttribute("href")).toContain("/signup?next=");
  });

  it("shows nothing extra to a signed-in learner", () => {
    render(<LessonClient {...props} signedIn completed={false} />);
    expect(screen.queryByTestId("text-guest-benefits")).toBeNull();
    expect(screen.getByTestId("button-complete")).toBeTruthy();
  });
});
