import { describe, it, expect, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));
import { APP_VERSION, getLatestRelease } from "../src/lib/version";
import sitemap from "../src/app/sitemap";

describe("Platform Documentation, Legal Pages & Release Logs", () => {
  it("has v2.0.0 as the active application version", () => {
    expect(APP_VERSION).toBe("v2.0.0");
    const latest = getLatestRelease();
    expect(latest.version).toBe("v2.0.0");
    expect(latest.title).toContain("XP seasons");
  });

  it("includes only user-beneficial changes in the release log", () => {
    const latest = getLatestRelease();
    // Features must highlight user-beneficial capabilities
    expect(latest.features.some((f) => f.includes("Three courses"))).toBe(true);
    expect(latest.features.some((f) => f.includes("The Lab"))).toBe(true);
    // The public release describes visible behavior; migration details belong
    // in operator documentation, including when an admin UI change is visible.
    expect(JSON.stringify(latest)).not.toMatch(/xp_earned|revalidatePath|0017|INSERT SELECT/);
  });

  it("includes /guide, /privacy, and /terms in the sitemap", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/guide"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/docs"))).toBe(false);
    expect(urls.some((u) => u.endsWith("/privacy"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/terms"))).toBe(true);
  });
});
