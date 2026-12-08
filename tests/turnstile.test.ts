import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { turnstileSiteKey, verifyTurnstile } from "@/lib/turnstile";
import { contentSecurityPolicy } from "@/lib/security-headers";

const KEY = "0x4AAAAAAAtestkey";
beforeEach(() => {
  vi.stubEnv("TURNSTILE_SITE_KEY", "");
  vi.stubEnv("TURNSTILE_SECRET_KEY", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Turnstile gate", () => {
  it("is off, and never calls Cloudflare, without a site key", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await verifyTurnstile(undefined)).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts only well-formed site keys", () => {
    expect(turnstileSiteKey(KEY)).toBe(KEY);
    for (const bad of [undefined, "", "short", 'a"><script>', "x".repeat(81)]) expect(turnstileSiteKey(bad)).toBeUndefined();
  });

  it("fails closed when enabled without a secret", async () => {
    vi.stubEnv("TURNSTILE_SITE_KEY", KEY);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await verifyTurnstile("token")).toBe(false);
  });

  it("rejects a missing, empty or oversized token without calling Cloudflare", async () => {
    vi.stubEnv("TURNSTILE_SITE_KEY", KEY);
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const token of [undefined, null, "", 42, "x".repeat(2049)]) expect(await verifyTurnstile(token)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes only when Cloudflare says success, sending the secret and caller address", async () => {
    vi.stubEnv("TURNSTILE_SITE_KEY", KEY);
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ success: true }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await verifyTurnstile("good", "203.0.113.9")).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    // workerd rejects redirect:"error" (every call throws); "manual" is supported and a 3xx is refused by response.ok.
    expect(init.redirect).toBe("manual");
    const body = init.body as URLSearchParams;
    expect(body.get("secret")).toBe("secret");
    expect(body.get("response")).toBe("good");
    expect(body.get("remoteip")).toBe("203.0.113.9");
    fetchMock.mockResolvedValue(Response.json({ success: false }));
    expect(await verifyTurnstile("bad")).toBe(false);
    fetchMock.mockResolvedValue(new Response("nope", { status: 500 }));
    expect(await verifyTurnstile("x")).toBe(false);
  });

  it("fails closed on a network error or timeout", async () => {
    vi.stubEnv("TURNSTILE_SITE_KEY", KEY);
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    expect(await verifyTurnstile("token")).toBe(false);
  });

  it("opens the challenge origin in the CSP only when asked", () => {
    const nonce = "abcdefghijklmnopqrstuvwxyz012345";
    const base = { development: false, appOrigin: "https://app.example" };
    const off = contentSecurityPolicy(nonce, base);
    const on = contentSecurityPolicy(nonce, { ...base, turnstile: true });
    expect(off).not.toContain("challenges.cloudflare.com");
    expect(off).toContain("frame-src 'none'");
    expect(on).toContain("frame-src https://challenges.cloudflare.com");
    expect(on).toMatch(/script-src [^;]*https:\/\/challenges\.cloudflare\.com/);
    expect(on).toMatch(/connect-src [^;]*https:\/\/challenges\.cloudflare\.com/);
    expect(on).toContain("'strict-dynamic'");
    expect(on.match(/script-src [^;]*/)![0]).not.toContain("unsafe-");
  });
});

describe("Turnstile CSP reaches pages visitors navigate from", () => {
  it("allows the challenge origin on non-auth pages while a site key is set (client navigation keeps the first page's CSP)", async () => {
    const { NextRequest } = await import("next/server");
    const { middleware } = await import("../src/middleware");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.example");
    vi.stubEnv("TURNSTILE_SITE_KEY", KEY);
    for (const path of ["/", "/courses", "/signin"]) {
      const csp = middleware(new NextRequest(`https://app.example${path}`)).headers.get("content-security-policy") ?? "";
      // A configured runner origin may also be listed, so match within the directive.
      expect(csp.match(/frame-src [^;]*/)?.[0], path).toContain("https://challenges.cloudflare.com");
    }
    vi.stubEnv("TURNSTILE_SITE_KEY", "");
    expect(middleware(new NextRequest("https://app.example/")).headers.get("content-security-policy")).not.toContain("challenges.cloudflare.com");
  });
});
