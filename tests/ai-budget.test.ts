/**
 * WI-14 AI hints: the daily neuron budget and the hint cache against a real
 * migrated SQLite database (migration 0041).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./db/queries/fixture";

vi.mock("server-only", () => ({}));

let fixture: ReturnType<typeof queryFixture>;
let budget: typeof import("../src/lib/ai-budget");

beforeAll(async () => {
  fixture = queryFixture("ai-budget");
  budget = await import("../src/lib/ai-budget");
});

afterAll(async () => {
  await fixture.close();
});

describe("reserveNeurons", () => {
  it("reserves under the cap and refuses what would pass it", async () => {
    expect(await budget.reserveNeurons("2026-12-01", 40, 100)).toBe(true);
    expect(await budget.reserveNeurons("2026-12-01", 60, 100)).toBe(true);
    expect(await budget.reserveNeurons("2026-12-01", 1, 100)).toBe(false);
    expect(fixture.sqlite.prepare("SELECT reserved, calls FROM ai_neuron_budget WHERE day = ?").get("2026-12-01"))
      .toEqual({ reserved: 100, calls: 2 });
  });

  it("keeps each day separate", async () => {
    expect(await budget.reserveNeurons("2026-12-02", 100, 100)).toBe(true);
    expect(await budget.reserveNeurons("2026-12-03", 100, 100)).toBe(true);
  });

  it("refuses amounts that are not whole, positive and within the cap", async () => {
    for (const amount of [0, -1, 1.5, 101, Number.NaN]) {
      expect(await budget.reserveNeurons("2026-12-04", amount, 100)).toBe(false);
    }
    expect(fixture.sqlite.prepare("SELECT COUNT(*) AS n FROM ai_neuron_budget WHERE day = ?").get("2026-12-04")).toEqual({ n: 0 });
  });

  it("lets only one of two competing reservations through when both do not fit", async () => {
    const results = await Promise.all([
      budget.reserveNeurons("2026-12-05", 70, 100),
      budget.reserveNeurons("2026-12-05", 70, 100),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(fixture.sqlite.prepare("SELECT reserved FROM ai_neuron_budget WHERE day = ?").get("2026-12-05")).toEqual({ reserved: 70 });
  });

  it("names the UTC day", () => {
    expect(budget.utcDay(Date.UTC(2026, 11, 31, 23, 59))).toBe("2026-12-31");
  });
});

describe("hint cache", () => {
  it("builds the same key for code that differs only in trailing space", async () => {
    const a = await budget.hintCacheKey("@cf/a/b", "lab:lists:last-item", "x = 1\nprint(x)", "index-error");
    const b = await budget.hintCacheKey("@cf/a/b", "lab:lists:last-item", "x = 1   \r\nprint(x)\n\n", "index-error");
    const other = await budget.hintCacheKey("@cf/a/b", "lab:lists:last-item", "x = 2\nprint(x)", "index-error");
    const kind = await budget.hintCacheKey("@cf/a/b", "lab:lists:last-item", "x = 1\nprint(x)", "wrong-output");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(b).toBe(a);
    expect(other).not.toBe(a);
    expect(kind).not.toBe(a);
  });

  it("stores a hint once and serves it for 30 days", async () => {
    const now = Date.UTC(2026, 11, 10);
    await budget.saveHint("key-1", "Look at line 2.", now);
    await budget.saveHint("key-1", "A second answer is ignored.", now);
    expect(await budget.cachedHint("key-1", now)).toBe("Look at line 2.");
    expect(await budget.cachedHint("key-1", now + 29 * 86_400_000)).toBe("Look at line 2.");
    expect(await budget.cachedHint("key-1", now + 31 * 86_400_000)).toBeUndefined();
    expect(await budget.cachedHint("missing", now)).toBeUndefined();
  });

  it("prunes old hints and old budget days and keeps recent ones", async () => {
    const now = Date.UTC(2026, 11, 20);
    await budget.saveHint("old", "old hint", now - 40 * 86_400_000);
    await budget.saveHint("new", "new hint", now - 86_400_000);
    await budget.reserveNeurons("2026-12-19", 5, 100);
    const removed = await budget.pruneAiHints(now);
    expect(removed).toBeGreaterThanOrEqual(2);
    expect(await budget.cachedHint("new", now)).toBe("new hint");
    expect(fixture.sqlite.prepare("SELECT COUNT(*) AS n FROM ai_hint_cache WHERE key = 'old'").get()).toEqual({ n: 0 });
    const days = (fixture.sqlite.prepare("SELECT day FROM ai_neuron_budget ORDER BY day").all() as { day: string }[]).map((row) => row.day);
    expect(days).toEqual(["2026-12-19"]);
  });
});
