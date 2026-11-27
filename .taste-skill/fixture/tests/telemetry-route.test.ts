import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ allowed: vi.fn(async () => true), record: vi.fn(async () => undefined), log: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: mocks.allowed }));
vi.mock("@/lib/operational-metrics", () => ({ recordOperationalEvent: mocks.record }));
vi.mock("@/lib/observability", () => ({ logEvent: mocks.log }));
import { POST } from "@/app/api/telemetry/route";
const url = "https://app.example.invalid/api/telemetry";
function request(body: string, origin = "https://app.example.invalid"): Request {
  return new Request(url, { method: "POST", headers: { origin, "content-type": "application/json" }, body });
}
beforeEach(() => { vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.example.invalid"); });
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); mocks.allowed.mockResolvedValue(true); });
describe("telemetry ingestion", () => {
  it("rejects cross-origin and oversized messages before recording", async () => {
    expect((await POST(request("{}", "https://attacker.invalid"))).status).toBe(403);
    expect((await POST(request("x".repeat(1025)))).status).toBe(413);
    expect(mocks.record).not.toHaveBeenCalled();
  });
  it("fails closed at the distributed budget", async () => {
    mocks.allowed.mockResolvedValue(false);
    expect((await POST(request('{"event":"client_runtime","release":"v1.5.0"}'))).status).toBe(429);
    expect(mocks.record).not.toHaveBeenCalled();
  });
  it("accepts metadata and rejects learner code/error bodies", async () => {
    expect((await POST(request('{"event":"client_runtime","release":"v1.5.0"}'))).status).toBe(204);
    expect(mocks.record).toHaveBeenCalledWith("client_runtime");
    expect((await POST(request('{"event":"client_runtime","release":"v1.5.0","message":"private code"}'))).status).toBe(400);
    expect(JSON.stringify(mocks.log.mock.calls)).not.toContain("private code");
  });
});
