/**
 * 30-day sliding sessions (plan Phase 2, owner decision D6): the middleware
 * sends the sign-in cookie again with a fresh 30-day lifetime at most once a
 * day, only on page requests, and never without a session cookie.
 */
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  SESSION_RENEWED_COOKIE,
  SESSION_RENEW_SECONDS,
  sessionRenewalCookies,
} from "../src/lib/session-cookie";

const TOKEN = "T".repeat(43);
const page = { method: "GET", pathname: "/dashboard", token: TOKEN, renewed: false, production: true };

afterEach(() => vi.unstubAllEnvs());

describe("sessionRenewalCookies", () => {
  it("renews the cookie for 30 days and marks the browser for a day", () => {
    expect(SESSION_MAX_AGE_SECONDS).toBe(30 * 86_400);
    expect(sessionRenewalCookies(page)).toEqual([
      { name: SESSION_COOKIE, value: TOKEN, options: { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: SESSION_MAX_AGE_SECONDS } },
      { name: SESSION_RENEWED_COOKIE, value: "1", options: { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: SESSION_RENEW_SECONDS } },
    ]);
    expect(sessionRenewalCookies({ ...page, method: "HEAD", production: false })[0].options.secure).toBe(false);
  });

  it.each([
    ["already renewed today", { renewed: true }],
    ["no session cookie", { token: undefined }],
    ["a malformed token", { token: "short" }],
    ["a server action POST", { method: "POST" }],
    ["an API route", { pathname: "/api/auth/google/callback" }],
    ["the API root", { pathname: "/api" }],
  ])("renews nothing for %s", (_label, change) => {
    expect(sessionRenewalCookies({ ...page, ...change })).toEqual([]);
  });
});

describe("middleware renewal", () => {
  const run = async (path: string, cookie: string | null, method = "GET") => {
    const { NextRequest } = await import("next/server");
    const { middleware } = await import("../src/middleware");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.example");
    const request = new NextRequest(`https://app.example${path}`, { method, headers: cookie ? { cookie } : {} });
    return middleware(request).headers.getSetCookie();
  };

  it("sends the session cookie again once, with the daily marker", async () => {
    const set = await run("/dashboard", `${SESSION_COOKIE}=${TOKEN}`);
    expect(set).toHaveLength(2);
    expect(set[0]).toMatch(new RegExp(`^${SESSION_COOKIE}=${TOKEN};`));
    expect(set[0]).toMatch(/Max-Age=2592000/i);
    expect(set[0]).toMatch(/HttpOnly/i);
    expect(set[0]).toMatch(/SameSite=lax/i);
    expect(set[0]).toMatch(/Path=\//i);
    expect(set[1]).toMatch(new RegExp(`^${SESSION_RENEWED_COOKIE}=1;.*Max-Age=86400`, "i"));
  });

  it("does not renew when the marker is present, without a session, or on a POST", async () => {
    expect(await run("/dashboard", `${SESSION_COOKIE}=${TOKEN}; ${SESSION_RENEWED_COOKIE}=1`)).toEqual([]);
    expect(await run("/dashboard", null)).toEqual([]);
    expect(await run("/account", `${SESSION_COOKIE}=${TOKEN}`, "POST")).toEqual([]);
  });
});
