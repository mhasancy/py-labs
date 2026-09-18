import { describe, expect, it } from "vitest";
import { contentSecurityPolicy } from "@/lib/security-headers";
import { matchesSecret } from "@/lib/observability";

describe("production origin boundaries", () => {
  const nonce = "dGVzdC1ub25jZS1mb3ItcG9saWN5";
  it("restricts scripts to nonces, disables app workers, and permits only runner frames", () => {
    const csp = contentSecurityPolicy(nonce, { development: false, appOrigin: "https://app.example", runnerUrl: "https://runner.example/runner.html" });
    expect(csp).toContain(`script-src 'self' https://static.cloudflareinsights.com 'nonce-${nonce}' 'strict-dynamic';`);
    expect(csp).toContain("frame-src https://runner.example;");
    expect(csp).toContain("worker-src 'none'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("frame-ancestors 'self'");
  });
  it("fails closed for same-origin or unsafe runner URLs and malformed parent allowlists", () => {
    const csp = contentSecurityPolicy(nonce, { development: false, appOrigin: "https://app.example", runnerUrl: "https://app.example", embedOrigins: "*,javascript:alert(1),https://good.example" });
    expect(csp).toContain("frame-src 'none'");
    expect(csp).toContain("frame-ancestors 'self' https://good.example;");
    expect(csp).not.toContain("javascript");
  });
  it("rejects CSP nonce injection", () => {
    expect(() => contentSecurityPolicy("' unsafe-inline", { development: false, appOrigin: "https://app.example" })).toThrow();
  });
  it("fails closed for missing, short or unequal maintenance credentials", async () => {
    expect(await matchesSecret("x", "x")).toBe(false);
    expect(await matchesSecret("a".repeat(32), undefined)).toBe(false);
    expect(await matchesSecret("a".repeat(32), "b".repeat(32))).toBe(false);
    expect(await matchesSecret("a".repeat(32), "a".repeat(32))).toBe(true);
  });
});
