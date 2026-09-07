import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import config from "../next.config";

describe("Security headers in next.config.ts", () => {
  it("defines comprehensive security headers on document routes", async () => {
    const rules = await config.headers!();
    const docRule = rules.find((entry) => entry.source === "/:path*");
    expect(docRule, "document headers rule not found").toBeDefined();

    const getHeader = (name: string) =>
      docRule!.headers.find((h) => h.key.toLowerCase() === name.toLowerCase())?.value;

    expect(getHeader("x-content-type-options")).toBe("nosniff");
    expect(getHeader("x-frame-options")).toBe("SAMEORIGIN");
    expect(getHeader("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(getHeader("strict-transport-security")).toContain("max-age=31536000");
    expect(getHeader("strict-transport-security")).toContain("includeSubDomains");

    const csp = getHeader("content-security-policy");
    expect(csp).toBeDefined();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("worker-src 'self'");
    expect(csp).toContain("frame-ancestors 'self'");
  });
});
