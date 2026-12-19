import { describe, expect, it } from "vite-plus/test";
import { heatmapWindowStart } from "@/lib/heatmap-window";

const DAY = 86_400_000;
const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

describe("heatmapWindowStart", () => {
  it("starts on the joining day while the account is younger than the window", () => {
    const joined = Date.parse("2026-12-01T15:30:00Z");
    expect(heatmapWindowStart(joined, 120, Date.parse("2026-12-19T09:00:00Z"))).toBe(day("2026-12-01"));
  });

  it("ends today once the account is older than the window", () => {
    const joined = Date.parse("2026-01-10T08:00:00Z");
    const now = Date.parse("2026-12-19T23:59:00Z");
    const start = heatmapWindowStart(joined, 120, now);
    expect(start).toBe(day("2026-12-19") - 119 * DAY);
    // 120 days counted from the start reach today, never past it.
    expect(start + 119 * DAY).toBe(day("2026-12-19"));
  });

  it("uses UTC days, not the server's zone", () => {
    const joined = Date.parse("2026-12-18T23:30:00Z");
    expect(heatmapWindowStart(joined, 120, joined + 60_000)).toBe(day("2026-12-18"));
  });
});
