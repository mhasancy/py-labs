import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { debounce } from "../src/lib/debounce";
import { useDebouncedValue } from "../src/hooks/use-debounced-value";

const table = readFileSync(
  new URL("../src/components/admin/admin-learners-table.tsx", import.meta.url),
  "utf8",
);

afterEach(() => {
  vi.useRealTimers();
});

describe("debounce", () => {
  it("invokes once on the trailing edge with the latest arguments", () => {
    vi.useFakeTimers();
    const calls: string[] = [];
    const debounced = debounce((value: string) => void calls.push(value), 200);
    debounced("a");
    debounced("ab");
    debounced("abc");
    expect(calls).toEqual([]);
    vi.advanceTimersByTime(199);
    expect(calls).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(calls).toEqual(["abc"]);
  });
  it("restarts the wait on every call", () => {
    vi.useFakeTimers();
    let count = 0;
    const debounced = debounce(() => void (count += 1), 200);
    debounced();
    vi.advanceTimersByTime(150);
    debounced();
    vi.advanceTimersByTime(150);
    expect(count).toBe(0);
    vi.advanceTimersByTime(50);
    expect(count).toBe(1);
  });
});

describe("debounced admin search wiring", () => {
  it("is a client hook with a delayed value and cleanup", () => {
    const hook = readFileSync(
      new URL("../src/hooks/use-debounced-value.ts", import.meta.url),
      "utf8",
    );
    expect(useDebouncedValue).toBeTypeOf("function");
    expect(hook).toContain("setTimeout");
    expect(hook).toContain("clearTimeout");
  });
  it("filters the learner table from the debounced keystrokes", () => {
    expect(table).toContain("useDebouncedValue(search, 200)");
    expect(table).toContain("debouncedSearch");
  });
});
