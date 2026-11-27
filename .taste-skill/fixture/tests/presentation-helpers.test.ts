import { afterEach, describe, expect, it, vi } from "vite-plus/test";
const cookieValue = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: () => Promise.resolve({ get: () => cookieValue.value ? { value: cookieValue.value } : undefined }) }));
import { formatDateOnly, formatDateTime, formatTimeOnly } from "../src/lib/date";
import { intervalLabel, isMastered, MASTERED_BOX, schedule } from "../src/lib/review";
import { getTheme } from "../src/lib/theme";
import { cn } from "../src/lib/utils";
afterEach(() => { cookieValue.value = undefined; vi.restoreAllMocks(); });

describe("learner presentation helpers", () => {
  const stamp = Date.UTC(2026, 0, 1, 23, 30);
  it("formats explicit timezone dates across midnight and missing timestamps", () => {
    expect(formatDateOnly(stamp, "Never", "Asia/Dhaka")).toBe("Jan 2, 2026");
    expect(formatDateTime(stamp)).toContain("Jan 2, 2026");
    expect(formatTimeOnly(stamp, "UTC")).toContain("11:30");
    expect(formatDateTime(undefined, "Unknown")).toBe("Unknown");
    expect(formatDateOnly(null, "Not available")).toBe("Not available");
    expect(formatTimeOnly(null)).toBe("");
    expect(formatDateTime(stamp, "Never", false)).not.toContain("11:30");
  });
  it("falls back gracefully when a supplied timezone is invalid", () => {
    expect(formatDateTime(stamp, "Never", true, "invalid/zone")).toBe(new Date(stamp).toLocaleString());
    expect(formatDateOnly(stamp, "Never", "invalid/zone")).toBe(new Date(stamp).toLocaleDateString());
    expect(formatTimeOnly(stamp, "invalid/zone")).toBe(new Date(stamp).toLocaleTimeString());
  });
  it("keeps mastered reviews capped and resets an incorrect response", () => {
    const current = { box: MASTERED_BOX, lapses: 2, reviews: 10 };
    expect(schedule(current, true, 1000)).toMatchObject({ box: MASTERED_BOX, lapses: 2, reviews: 11, lastResult: 1 });
    expect(schedule(current, false, 1000)).toEqual({ box: 0, lapses: 3, reviews: 11, lastResult: 0, dueAt: 601000 });
    expect(isMastered(MASTERED_BOX)).toBe(true);
    expect(isMastered(0)).toBe(false);
    expect([0, 1, 2, 3, 100].map(intervalLabel)).toEqual(["10 min", "4 hours", "1 day", "3 days", "35 days"]);
  });
  it("accepts only supported cookie themes and merges conflicting utility classes", async () => {
    expect(await getTheme()).toBe("dark");
    cookieValue.value = "light";
    expect(await getTheme()).toBe("light");
    cookieValue.value = "arbitrary";
    expect(await getTheme()).toBe("dark");
    expect(cn("p-2", false, undefined, { hidden: false, block: true }, "p-4")).toBe("block p-4");
  });
});
