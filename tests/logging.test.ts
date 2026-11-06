import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createLogger, currentLogContext, extractRequestContext, redactSensitiveData, runWithLogContext } from "@/lib/logging";
import { logEvent } from "@/lib/observability";
afterEach(() => vi.restoreAllMocks());
describe("request logging", () => {
  it("drops secrets, nested bodies, PII, full URLs and invalid numeric fields", () => {
    expect(redactSensitiveData({ token: "secret", body: { code: "print(1)" }, email: "person@example.invalid", route: "/x?token=s", component: "person@example.invalid", code: "Bearer token", count: Infinity, status: 200, failed: false, pending: null })).toEqual({ status: 200, failed: false, pending: null });
  });
  it("generates a trusted UUID and never logs caller query or supplied request ID", () => {
    const result = extractRequestContext(new Request("https://mahadi.net/api/files/123?token=secret", { headers: { "x-request-id": "attacker" } }), "/api/files/[id]");
    expect(result.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(result).toEqual({ requestId: result.requestId, route: "/api/files/[id]", method: "GET" });
  });
  it("correlates existing and new logger calls while protecting trusted fields", async () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => undefined);
    await runWithLogContext({ requestId: "trusted", route: "/api/health", method: "GET" }, async () => {
      createLogger().info("http.request", { requestId: "forged", status: 200, password: "secret" });
      logEvent("database.query", { rowsRead: 1 });
    });
    for (const [line] of spy.mock.calls) expect(JSON.parse(String(line))).toMatchObject({ requestId: "trusted", route: "/api/health" });
    expect(JSON.stringify(spy.mock.calls)).not.toMatch(/forged|secret/);
    expect(currentLogContext()).toBeUndefined();
  });
  it("isolates concurrent contexts and sanitizes event names", async () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await Promise.all(["one", "two"].map(requestId => runWithLogContext({ requestId, route: "/api/health", method: "GET" }, async () => {
      await Promise.resolve(); createLogger().warn("unsafe\nsecret", { component: "runtime" });
    })));
    expect(spy.mock.calls.map(([line]) => JSON.parse(String(line)))).toEqual(expect.arrayContaining([
      expect.objectContaining({ event: "application.event", requestId: "one" }), expect.objectContaining({ event: "application.event", requestId: "two" }),
    ]));
  });
});
