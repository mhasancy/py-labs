import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/api-context", () => ({ withApiContext: (_route: string, handler: unknown) => handler }));
const mocks = vi.hoisted(() => ({ query: vi.fn(), r2: vi.fn(), password: vi.fn(), metrics: vi.fn(), overdue: vi.fn() }));
vi.mock("@/db/client", () => ({ rawGet: mocks.query }));
vi.mock("@/jobs/season-close", () => ({ overdueSeasonCloses: mocks.overdue }));
vi.mock("@/lib/storage", () => ({ resolveR2: mocks.r2 }));
vi.mock("@/lib/password", () => ({ passwordIterations: mocks.password }));
vi.mock("@/lib/operational-metrics", () => ({ getOperationalMetrics: mocks.metrics }));
import { GET } from "@/app/api/health/route";
const secret = "synthetic-health-secret-never-deployed-123456";
const ready = () => new Request("https://mahadi.net/api/health?ready=1", { headers: { Authorization: `Bearer ${secret}` } });
beforeEach(() => {
  for (const key of ["RECOVERY_PEPPER", "RATE_LIMIT_SECRET", "CRON_SECRET", "HEALTH_CHECK_TOKEN"]) vi.stubEnv(key, secret);
  vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("ALLOW_LOCAL_STORAGE", "false");
  mocks.r2.mockResolvedValue({}); mocks.metrics.mockResolvedValue({ reportsLast15Minutes: [], expiredRateLimitBuckets: 0 }); mocks.overdue.mockResolvedValue(0);
  mocks.query.mockImplementation(async (query: string) => query.includes("storage_accounts") ? { retainedBytes: 0 } : query.includes("orphan_cleanup_queue") ? { pending: 0, failed: 0, oldestDue: null } : undefined);
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });
describe("health checks", () => {
  it("returns cheap no-store liveness without querying any dependency", async () => {
    const response = await GET(new Request("https://mahadi.net/api/health"));
    expect(await response.json()).toEqual({ status: "ok" }); expect(response.headers.get("cache-control")).toBe("no-store");
    expect(mocks.query).not.toHaveBeenCalled(); expect(mocks.r2).not.toHaveBeenCalled();
  });
  it("rejects readiness access before dependency checks", async () => {
    const response = await GET(new Request("https://mahadi.net/api/health?ready=1"));
    expect(response.status).toBe(401); expect(await response.json()).toEqual({ status: "error" }); expect(mocks.query).not.toHaveBeenCalled();
  });
  it("accepts empty migrated tables and returns bounded metrics privately", async () => {
    const response = await GET(ready());
    expect(response.status).toBe(200); expect(await response.json()).toMatchObject({ status: "ok", ready: true, checks: { d1: "ok", r2: "binding-present", environment: "ok" } });
    expect(mocks.query).toHaveBeenCalledTimes(14); expect(mocks.r2).toHaveBeenCalledOnce();
    expect(mocks.query).toHaveBeenCalledWith("SELECT closed_at FROM seasons LIMIT 1");
    expect(mocks.query).toHaveBeenCalledWith("SELECT 1 FROM season_course_archive LIMIT 1");
    expect(mocks.overdue).toHaveBeenCalledOnce();
    expect(mocks.query).toHaveBeenCalledWith("SELECT xp_in_ledger FROM quiz_attempts LIMIT 1");
    expect(mocks.query).toHaveBeenCalledWith("SELECT season_id FROM xp_ledger LIMIT 1");
    expect(mocks.query).toHaveBeenCalledWith("SELECT 1 FROM user_season_course_xp LIMIT 1");
  });
  it.each(["secret", "password", "schema", "bucket"])("fails closed with only a minimal response when %s validation fails", async failure => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    if (failure === "secret") vi.stubEnv("CRON_SECRET", "");
    if (failure === "password") mocks.password.mockImplementation(() => { throw new Error("private config"); });
    if (failure === "schema") mocks.query.mockRejectedValue(new Error("private SQL"));
    if (failure === "bucket") mocks.r2.mockResolvedValue(undefined);
    const response = await GET(ready());
    expect(response.status).toBe(503); expect(await response.json()).toEqual({ status: "error" });
    expect(JSON.stringify(spy.mock.calls)).not.toContain("private");
    // The log names the check that failed, so an operator can tell a missing secret from a schema or R2 problem.
    const step = { secret: "secrets", password: "password_config", schema: "schema", bucket: "r2_binding" }[failure];
    const logged = spy.mock.calls.map(([line]) => JSON.parse(String(line))).find((entry) => entry.event === "health.readiness_failed");
    expect(logged).toMatchObject({ component: step }); spy.mockRestore();
  });
  it.each(["failed", "stale", "storage"])("reports %s operational pressure as degraded", async pressure => {
    mocks.query.mockImplementation(async (query: string) => query.includes("storage_accounts") ? { retainedBytes: pressure === "storage" ? 9_310_000_000 : 0 } : query.includes("orphan_cleanup_queue") ? { pending: 1, failed: pressure === "failed" ? 1 : 0, oldestDue: pressure === "stale" ? Date.now() - 2 * 86_400_000 : Date.now() } : undefined);
    const response = await GET(ready()); expect(response.status).toBe(503); expect(await response.json()).toMatchObject({ status: "degraded", ready: false });
  });
  it("reports an overdue season close as degraded", async () => {
    mocks.overdue.mockResolvedValue(1);
    const response = await GET(ready()); expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ status: "degraded", ready: false, seasons: { overdue: 1 } });
  });
  it("reports a burst of server errors as degraded, but not a few", async () => {
    mocks.metrics.mockResolvedValue({ reportsLast15Minutes: [{ event: "server_error", count: 24 }, { event: "client_runtime", count: 99 }], expiredRateLimitBuckets: 0 });
    expect((await GET(ready())).status).toBe(200);
    mocks.metrics.mockResolvedValue({ reportsLast15Minutes: [{ event: "server_error", count: 25 }], expiredRateLimitBuckets: 0 });
    const response = await GET(ready()); expect(response.status).toBe(503); expect(await response.json()).toMatchObject({ status: "degraded" });
  });
});
