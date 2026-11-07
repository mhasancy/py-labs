import { describe, expect, it } from "vite-plus/test";
import { isActivePath } from "@/components/nav-link";

describe("isActivePath", () => {
  it("marks a section and its sub-pages", () => {
    expect(isActivePath("/lab", "/lab")).toBe(true);
    expect(isActivePath("/lab/module/basics", "/lab")).toBe(true);
    expect(isActivePath("/quizzes", "/quizzes")).toBe(true);
  });

  it("counts a course page as Courses", () => {
    expect(isActivePath("/course/python-from-scratch-v1", "/courses")).toBe(true);
    expect(isActivePath("/courses", "/courses")).toBe(true);
  });

  it("does not match a different section that shares a prefix", () => {
    expect(isActivePath("/lab-extra", "/lab")).toBe(false);
    expect(isActivePath("/", "/lab")).toBe(false);
    expect(isActivePath("/playground", "/lab")).toBe(false);
  });
});
