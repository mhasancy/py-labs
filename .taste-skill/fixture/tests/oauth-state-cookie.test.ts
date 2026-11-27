import { afterEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Google OAuth state cookie (F011)", () => {
  it("is a __Host- cookie in production, so a sibling subdomain cannot plant one", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    const google = await import("@/lib/google");
    expect(google.GOOGLE_STATE_COOKIE).toBe("__Host-MahadiLabs_oauth");
  });

  it("derives a distinct link binding per session token", async () => {
    const { oauthLinkBinding } = await import("@/lib/google");
    const first = oauthLinkBinding("a".repeat(43));
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(first).not.toBe(oauthLinkBinding("b".repeat(43)));
    expect(first).toBe(oauthLinkBinding("a".repeat(43)));
  });
});
