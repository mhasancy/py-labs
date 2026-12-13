import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

let learning: typeof import("@/lib/learning-refresh");
beforeEach(async () => {
  vi.resetModules();
  learning = await import("@/lib/learning-refresh");
});

describe("navigation-only learning refresh", () => {
  it("does not refresh the current editor when a delayed successful save settles", () => {
    const visit = learning.createLearningNavigationRefresh();
    const refresh = vi.fn();
    expect(visit("/courses/python-foundations/basics/first-program", "/courses/python-foundations/basics/first-program", refresh)).toBe(false);
    learning.markLearningDirty();
    expect(visit("/courses/python-foundations/basics/first-program", "/courses/python-foundations/basics/first-program", refresh)).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
    expect(visit("/labs", "/labs", refresh)).toBe(true);
    expect(visit("/courses/python-foundations/basics/first-program", "/courses/python-foundations/basics/first-program", refresh)).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("keeps independent pending revisions for Dashboard, Lab, course, module and lesson views", () => {
    const visit = learning.createLearningNavigationRefresh();
    const refresh = vi.fn();
    learning.markLearningDirty();
    for (const path of ["/dashboard", "/labs", "/labs/python-foundations/basics", "/courses", "/courses/python-from-scratch", "/courses/python-foundations/basics", "/courses/python-foundations/basics/first-program"]) {
      expect(visit(path, path, refresh)).toBe(true);
    }
    expect(visit("/dashboard", "/dashboard", refresh)).toBe(false);
    expect(refresh).toHaveBeenCalledTimes(7);
    learning.markLearningDirty();
    expect(visit("/dashboard", "/dashboard", refresh)).toBe(false);
    expect(visit("/labs", "/labs", refresh)).toBe(true);
    expect(visit("/dashboard", "/dashboard", refresh)).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(9);
  });

  it("waits for the next navigation even if a late save settles after entering a different editor", () => {
    const visit = learning.createLearningNavigationRefresh();
    const refresh = vi.fn();
    visit("/courses/python-foundations/basics/first-program", "/courses/python-foundations/basics/first-program", refresh);
    visit("/labs/python-foundations/basics", "/labs/python-foundations/basics", refresh);
    learning.markLearningDirty();
    expect(visit("/labs/python-foundations/basics", "/labs/python-foundations/basics", refresh)).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
    visit("/files", "/files", refresh);
    expect(visit("/labs/python-foundations/basics", "/labs/python-foundations/basics", refresh)).toBe(true);
  });

  it("ignores retained effects whose pathname no longer matches the browser", () => {
    const visit = learning.createLearningNavigationRefresh();
    const refresh = vi.fn();
    learning.markLearningDirty();
    expect(visit("/labs", "/playground", refresh)).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
    expect(visit("/labs", "/labs", refresh)).toBe(true);
  });

  it("handles a genuine BFCache restore without duplicating ordinary visits or Strict Mode remounts", () => {
    const visit = learning.createLearningNavigationRefresh();
    const refresh = vi.fn();
    visit("/labs", "/labs", refresh);
    learning.markLearningDirty();
    expect(visit("/labs", "/labs", refresh)).toBe(false);
    expect(visit("/labs", "/labs", refresh, true)).toBe(true);
    expect(visit("/labs", "/labs", refresh, true)).toBe(false);
    const remount = learning.createLearningNavigationRefresh();
    expect(remount("/labs", "/labs", refresh)).toBe(false);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it.each(["/files", "/playground", "/admin", "/labs-extra", "/practice", "/practice/basics", "/labs/a/b/c/d", "/courses/a/b/c/d", "/courses/id?secret=value", "/lesson/first-program", "/lab/module/basics", "/quizzes/python-foundations/basics/first-program", "/courses/" + "a".repeat(101)])(
    "never refreshes unrelated or unbounded route %s", (path) => {
      const visit = learning.createLearningNavigationRefresh();
      const refresh = vi.fn();
      learning.markLearningDirty();
      expect(visit(path, path, refresh)).toBe(false);
      expect(refresh).not.toHaveBeenCalled();
      expect(visit("/labs", "/labs", refresh)).toBe(true);
    },
  );

  it.each(["/quizzes", "/review", "/certificates", "/notes"])("refreshes %s after a quiz, review or note marks progress dirty", (path) => {
    const visit = learning.createLearningNavigationRefresh();
    const refresh = vi.fn();
    learning.markLearningDirty();
    expect(visit(path, path, refresh)).toBe(true);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("keeps failed refreshes pending for a later navigation and coalesces all prior saves", () => {
    const visit = learning.createLearningNavigationRefresh();
    learning.markLearningDirty(); learning.markLearningDirty(); learning.markLearningDirty();
    expect(() => visit("/labs", "/labs", () => { throw new Error("navigation failed"); })).toThrow("navigation failed");
    const refresh = vi.fn();
    visit("/files", "/files", refresh);
    expect(visit("/labs", "/labs", refresh)).toBe(true);
    expect(visit("/labs", "/labs", refresh, true)).toBe(false);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("retains a newer save made during refresh and treats trailing slashes as the same learning view", () => {
    const visit = learning.createLearningNavigationRefresh();
    learning.markLearningDirty();
    expect(visit("/labs", "/labs", () => { learning.markLearningDirty(); })).toBe(true);
    const refresh = vi.fn();
    expect(visit("/labs", "/labs", refresh)).toBe(false);
    expect(visit("/labs/", "/labs/", refresh)).toBe(true);
    expect(visit("/labs", "/labs", refresh)).toBe(false);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("bounds remembered route metadata without consuming newer retained route revisions", () => {
    const visit = learning.createLearningNavigationRefresh();
    const refresh = vi.fn();
    learning.markLearningDirty();
    for (let index = 0; index < 65; index++) {
      const path = `/courses/python-foundations/basics/example-${index}`;
      expect(visit(path, path, refresh)).toBe(true);
    }
    expect(visit("/courses/python-foundations/basics/example-63", "/courses/python-foundations/basics/example-63", refresh)).toBe(false);
    // An evicted path gets a safe fresh read upon its next visit, never a timer.
    expect(visit("/courses/python-foundations/basics/example-0", "/courses/python-foundations/basics/example-0", refresh)).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(66);
  });
});
