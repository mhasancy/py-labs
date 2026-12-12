import { describe, expect, it } from "vite-plus/test";
import { contentSecurityPolicy, pageOrigin, webAnalyticsToken } from "@/lib/security-headers";
import { matchesSecret } from "@/lib/observability";

describe("production origin boundaries", () => {
  const nonce = "dGVzdC1ub25jZS1mb3ItcG9saWN5";
  it("restricts scripts to nonces, disables app workers, and permits only runner frames", () => {
    const csp = contentSecurityPolicy(nonce, { development: false, appOrigin: "https://app.example", runnerUrl: "https://runner.example/runner.html" });
    expect(csp).toContain(`script-src 'self' 'nonce-${nonce}' 'strict-dynamic';`);
    expect(csp).toContain("connect-src 'self';");
    expect(csp).toContain("frame-src https://runner.example;");
    expect(csp).toContain("worker-src https://app.example/sw.js;");
    expect(csp).not.toContain("worker-src 'self'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("frame-ancestors 'self'");
  });
  it("fails closed for same-origin or unsafe runner URLs and malformed parent allowlists", () => {
    const csp = contentSecurityPolicy(nonce, { development: false, appOrigin: "https://app.example", runnerUrl: "https://app.example", embedOrigins: "*,javascript:alert(1),https://good.example" });
    expect(csp).toContain("frame-src 'none'");
    expect(csp).toContain("frame-ancestors 'self' https://good.example;");
    expect(csp).not.toContain("javascript");
  });
  it("allows Cloudflare Web Analytics only when a well-formed token is configured", () => {
    const csp = contentSecurityPolicy(nonce, { development: false, appOrigin: "https://app.example", webAnalytics: true });
    expect(csp).toContain(`script-src 'self' https://static.cloudflareinsights.com 'nonce-${nonce}' 'strict-dynamic';`);
    expect(csp).toContain("connect-src 'self' https://cloudflareinsights.com;");
    expect(webAnalyticsToken("0123456789abcdef0123456789abcdef")).toBe("0123456789abcdef0123456789abcdef");
    for (const bad of [undefined, "", "short", "abc\"><script>", "a".repeat(65)]) expect(webAnalyticsToken(bad)).toBeUndefined();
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

describe("page origin for the service worker policy", () => {
  it("keeps a loopback host that NextURL would rename to localhost", () => {
    expect(pageOrigin("http:", "127.0.0.1:3210", "http://localhost:3210")).toBe("http://127.0.0.1:3210");
    expect(pageOrigin("https:", "PyLabs.Example", "https://pylabs.example")).toBe("https://pylabs.example");
  });
  it("falls back for a missing or malformed Host header, so nothing reaches the policy unchecked", () => {
    expect(pageOrigin("https:", null, "https://app.example")).toBe("https://app.example");
    expect(pageOrigin("https:", "evil; script-src *", "https://app.example")).toBe("https://app.example");
    expect(pageOrigin("https:", "a.example/x", "https://app.example")).toBe("https://app.example");
    expect(pageOrigin("http:", "[::1]:3000", "http://localhost:3000")).toBe("http://localhost:3000");
  });
});
