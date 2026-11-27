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
    expect(visit("/lesson/first-program", "/lesson/first-program", refresh)).toBe(false);
    learning.markLearningDirty();
    expect(visit("/lesson/first-program", "/lesson/first-program", refresh)).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
    expect(visit("/practice", "/practice", refresh)).toBe(true);
    expect(visit("/lesson/first-program", "/lesson/first-program", refresh)).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("keeps independent pending revisions for Dashboard, Practice, module and lesson views", () => {
    const visit = learning.createLearningNavigationRefresh();
    const refresh = vi.fn();
    learning.markLearningDirty();
    for (const path of ["/dashboard", "/practice", "/practice/basics", "/module/basics", "/lesson/first-program"]) {
      expect(visit(path, path, refresh)).toBe(true);
    }
    expect(visit("/dashboard", "/dashboard", refresh)).toBe(false);
    expect(refresh).toHaveBeenCalledTimes(5);
    learning.markLearningDirty();
    expect(visit("/dashboard", "/dashboard", refresh)).toBe(false);
    expect(visit("/practice", "/practice", refresh)).toBe(true);
    expect(visit("/dashboard", "/dashboard", refresh)).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(7);
  });

  it("waits for the next navigation even if a late save settles after entering a different editor", () => {
    const visit = learning.createLearningNavigationRefresh();
    const refresh = vi.fn();
    visit("/lesson/first-program", "/lesson/first-program", refresh);
    visit("/practice/basics", "/practice/basics", refresh);
    learning.markLearningDirty();
    expect(visit("/practice/basics", "/practice/basics", refresh)).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
    visit("/files", "/files", refresh);
    expect(visit("/practice/basics", "/practice/basics", refresh)).toBe(true);
  });

  it("ignores retained effects whose pathname no longer matches the browser", () => {
    const visit = learning.createLearningNavigationRefresh();
    const refresh = vi.fn();
    learning.markLearningDirty();
    expect(visit("/practice", "/playground", refresh)).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
    expect(visit("/practice", "/practice", refresh)).toBe(true);
  });

  it("handles a genuine BFCache restore without duplicating ordinary visits or Strict Mode remounts", () => {
    const visit = learning.createLearningNavigationRefresh();
    const refresh = vi.fn();
    visit("/practice", "/practice", refresh);
    learning.markLearningDirty();
    expect(visit("/practice", "/practice", refresh)).toBe(false);
    expect(visit("/practice", "/practice", refresh, true)).toBe(true);
    expect(visit("/practice", "/practice", refresh, true)).toBe(false);
    const remount = learning.createLearningNavigationRefresh();
    expect(remount("/practice", "/practice", refresh)).toBe(false);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it.each(["/files", "/playground", "/admin", "/practice-extra", "/lesson/a/b", "/lesson/id?secret=value", "/lesson/" + "a".repeat(101)])(
    "never refreshes unrelated or unbounded route %s", (path) => {
      const visit = learning.createLearningNavigationRefresh();
      const refresh = vi.fn();
      learning.markLearningDirty();
      expect(visit(path, path, refresh)).toBe(false);
      expect(refresh).not.toHaveBeenCalled();
      expect(visit("/practice", "/practice", refresh)).toBe(true);
    },
  );

  it("keeps failed refreshes pending for a later navigation and coalesces all prior saves", () => {
    const visit = learning.createLearningNavigationRefresh();
    learning.markLearningDirty(); learning.markLearningDirty(); learning.markLearningDirty();
    expect(() => visit("/practice", "/practice", () => { throw new Error("navigation failed"); })).toThrow("navigation failed");
    const refresh = vi.fn();
    visit("/files", "/files", refresh);
    expect(visit("/practice", "/practice", refresh)).toBe(true);
    expect(visit("/practice", "/practice", refresh, true)).toBe(false);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("retains a newer save made during refresh and treats trailing slashes as the same learning view", () => {
    const visit = learning.createLearningNavigationRefresh();
    learning.markLearningDirty();
    expect(visit("/practice", "/practice", () => { learning.markLearningDirty(); })).toBe(true);
    const refresh = vi.fn();
    expect(visit("/practice", "/practice", refresh)).toBe(false);
    expect(visit("/practice/", "/practice/", refresh)).toBe(true);
    expect(visit("/practice", "/practice", refresh)).toBe(false);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("bounds remembered route metadata without consuming newer retained route revisions", () => {
    const visit = learning.createLearningNavigationRefresh();
    const refresh = vi.fn();
    learning.markLearningDirty();
    for (let index = 0; index < 65; index++) {
      const path = `/lesson/example-${index}`;
      expect(visit(path, path, refresh)).toBe(true);
    }
    expect(visit("/lesson/example-63", "/lesson/example-63", refresh)).toBe(false);
    // An evicted path gets a safe fresh read upon its next visit, never a timer.
    expect(visit("/lesson/example-0", "/lesson/example-0", refresh)).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(66);
  });
});
