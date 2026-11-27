import { describe, expect, it, vi } from "vite-plus/test";
import { parseClientErrorReport, routeClass, safeDigest, serverErrorFields } from "@/lib/error-reporting";
import { logEvent } from "@/lib/observability";
describe("error telemetry redaction", () => {
  it("never serializes error messages, stacks, request URLs, headers or private path segments", () => {
    const error = Object.assign(new Error("password=my-secret learner-source=print(1)"), { digest: "123456789" });
    const fields = serverErrorFields(error, { method: "POST" }, { routePath: "/api/files/private-account-id?token=secret", routeType: "route" }, "v1.5.0");
    expect(fields).toEqual({ digest: "123456789", release: "v1.5.0", method: "POST", route: "storage", routeType: "route" });
    expect(JSON.stringify(fields)).not.toMatch(/my-secret|print|private-account-id|token/);
  });
  it("accepts only the tiny fixed client report contract", () => {
    expect(parseClientErrorReport({ event: "runner_initialization", release: "v1.5.0" })).toEqual({ event: "runner_initialization", release: "v1.5.0" });
    expect(parseClientErrorReport({ event: "client_runtime", release: "v1.5.0", code: "print(1)" })).toBeNull();
    expect(parseClientErrorReport({ event: "python_exception", release: "v1.5.0" })).toBeNull();
    expect(parseClientErrorReport({ event: "client_runtime", release: "user@example.com" })).toBeNull();
    expect(parseClientErrorReport({ event: "client_runtime", release: "v1.5.0", digest: "email@example.com" })).toBeNull();
  });
  it("reduces every route to a fixed coarse category and rejects unsafe digest values", () => {
    expect(routeClass("/admin/users/alice@example.com")).toBe("admin");
    expect(routeClass("/unknown/secret-token")).toBe("page");
    expect(safeDigest("auth_token=secret")).toBeUndefined();
  });
  it("drops fields outside the log allowlist", () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => undefined);
    logEvent("request.failed", { release: "v1.5.0", password: "secret", codeBody: "learner source", url: "https://private.invalid" }, "error");
    expect(logger).toHaveBeenCalledWith('{"event":"request.failed","release":"v1.5.0"}');
    logger.mockRestore();
  });
});
