import { describe, it, expect } from "vitest";
import { APP_VERSION, getLatestRelease } from "../src/lib/version";
import sitemap from "../src/app/sitemap";

describe("Platform Documentation, Legal Pages & Release Logs", () => {
  it("has v1.4.0 as the active application version", () => {
    expect(APP_VERSION).toBe("v1.4.0");
    const latest = getLatestRelease();
    expect(latest.version).toBe("v1.4.0");
    expect(latest.title).toContain("Universal Course Certificates");
  });

  it("includes only user-beneficial changes in the release log", () => {
    const latest = getLatestRelease();
    // Features must highlight user-beneficial capabilities
    expect(latest.features.some((f) => f.includes("Certificate"))).toBe(true);
    expect(latest.features.some((f) => f.includes("Sharing"))).toBe(true);
    expect(latest.features.some((f) => f.includes("Modal"))).toBe(true);

    // Any internal/admin change must only be termed as maintenance
    for (const imp of latest.improvements ?? []) {
      if (imp.toLowerCase().includes("admin")) {
        expect(imp).toMatch(/maintenance/i);
      }
    }
  });

  it("includes /docs, /privacy, and /terms in the sitemap", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/docs"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/privacy"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/terms"))).toBe(true);
  });
});
