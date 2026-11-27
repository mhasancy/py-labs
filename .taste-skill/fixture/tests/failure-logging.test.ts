/** Audit F019: failures are logged as fixed classes and named steps, never raw messages. */
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const jobs = vi.hoisted(() => ({
  leaderboard: vi.fn(async () => ({ status: "complete", rows: 0 })),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/api-context", () => ({ withApiContext: (_route: string, handler: unknown) => handler }));
vi.mock("@/jobs/orphan-cleanup", () => ({ cleanupOrphanedObjects: vi.fn(async () => ({ cleaned: 0, failed: 0 })) }));
vi.mock("@/jobs/privacy-retention", () => ({ purgeExpiredFeedback: vi.fn(async () => 0) }));
vi.mock("@/lib/rate-limit", () => ({ pruneRateLimits: vi.fn(async () => 0) }));
vi.mock("@/lib/operational-metrics", () => ({ pruneOperationalMetrics: vi.fn(async () => 0) }));
vi.mock("@/db/client", () => ({ rawRun: vi.fn(async () => 0) }));
vi.mock("@/lib/xp/service", () => ({ applyDailyNamePenalties: vi.fn(async () => 0) }));
vi.mock("@/jobs/update-summaries", () => ({
  rebuildLeaderboardCache: jobs.leaderboard,
  computeDailyStats: vi.fn(async () => ({ status: "complete", rows: 0 })),
  catchUpDailyStats: vi.fn(async () => ({ days: [], remaining: 0, overLimit: false })),
  pruneSummaryJobLeases: vi.fn(async () => 0),
}));

import { errorCode } from "@/lib/observability";

const SECRET = "a".repeat(40);
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("errorCode", () => {
  it("classifies without returning any part of the message", () => {
    const leaky = new Error("UNIQUE constraint failed: users.username (value 'maria.garcia@example.com')");
    expect(errorCode(leaky)).toBe("unique_constraint");
    expect(errorCode(new Error("NOT NULL constraint failed: users.name"))).toBe("constraint");
    expect(errorCode(new Error("D1_ERROR: database is locked"))).toBe("database");
    expect(errorCode(new Error("R2 put failed for bucket"))).toBe("storage");
    expect(errorCode(Object.assign(new Error("x"), { name: "TimeoutError" }))).toBe("timeout");
    expect(errorCode(new TypeError("undefined is not a function"))).toBe("type_error");
    expect(errorCode(new Error("learner code print(1)"))).toBe("error");
    expect(errorCode("not an error")).toBe("unknown");
  });
});

describe("maintenance failure", () => {
  it("names the failed step and error class, not the error text", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    jobs.leaderboard.mockRejectedValueOnce(new Error("D1_ERROR: no such table: leaderboard_cache (user maria@example.com)"));
    const logged: string[] = [];
    vi.spyOn(console, "error").mockImplementation((line: string) => { logged.push(line); });
    const { POST } = await import("@/app/api/internal/maintenance/route");
    const response = await (POST as (request: Request) => Promise<Response>)(
      new Request("http://localhost/api/internal/maintenance", { method: "POST", headers: { authorization: `Bearer ${SECRET}` } }),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Maintenance failed; retry is safe", step: "leaderboard_rebuild" });
    const failure = logged.map((line) => JSON.parse(line)).find((entry) => entry.event === "maintenance.failed");
    expect(failure).toMatchObject({ component: "leaderboard_rebuild", code: "database" });
    expect(logged.join("\n")).not.toMatch(/maria|no such table/);
  });
});
