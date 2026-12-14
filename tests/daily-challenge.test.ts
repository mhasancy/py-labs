import { describe, expect, it, vi } from "vite-plus/test";
import { dailyChallengeId } from "../src/lib/daily-challenge";

vi.mock("server-only", () => ({}));

const ids = Array.from({ length: 420 }, (_, i) => `lab:lesson-${String(i).padStart(3, "0")}:task`);
const dates = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2027, 0, 1) + i * 86_400_000).toISOString().slice(0, 10));

describe("daily challenge", () => {
  it("gives the same id for the same date", () => {
    expect(dailyChallengeId("2027-01-05", ids)).toBe(dailyChallengeId("2027-01-05", ids));
  });

  it("picks only from the input", () => {
    for (const date of dates) expect(ids).toContain(dailyChallengeId(date, ids));
  });

  it("varies over 60 days", () => {
    expect(new Set(dates.map((date) => dailyChallengeId(date, ids))).size).toBeGreaterThanOrEqual(40);
  });

  it("does not depend on input order", () => {
    const reversed = [...ids].reverse();
    for (const date of dates) expect(dailyChallengeId(date, reversed)).toBe(dailyChallengeId(date, ids));
  });

  it("refuses an empty list", () => {
    expect(() => dailyChallengeId("2027-01-05", [])).toThrow();
  });

  it("links a real lesson Lab task of a challenge kind", async () => {
    const { dailyChallengeFor } = await import("../src/lib/daily-challenge-target");
    const today = dailyChallengeFor("2027-01-05");
    expect(today).not.toBeNull();
    expect(today!.progressId).toMatch(/^lab:[a-z0-9-]+:[a-z0-9-]+$/);
    expect(today!.href).toMatch(/^\/labs\/.+#lab-task-\d+$/);
    expect(["Write it", "Complete it", "Fix it", "Predict, then run"]).toContain(today!.kindLabel);
  });
});
