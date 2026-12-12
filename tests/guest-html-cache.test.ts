import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vite-plus/test";
import {
  GuestPageStore,
  guestCacheEnabled,
  guestCacheKey,
  isGuestCachePath,
  isStorableResponse,
  nonceFromPolicy,
  responseFromStored,
  serveGuestPage,
  toStoredPage,
} from "@/lib/guest-html-cache";

const ORIGIN = "https://pylabs-staging.example.workers.dev";
const NONCE = "QUJDREVGR0hJSktMTU5PUFFSU1RVVldY";
const POLICY = `default-src 'self'; script-src 'self' 'nonce-${NONCE}' 'strict-dynamic'`;

function page(path: string, init: { cookie?: string; headers?: Record<string, string>; method?: string } = {}): Request {
  const headers = new Headers({ accept: "text/html,application/xhtml+xml", ...init.headers });
  if (init.cookie) headers.set("cookie", init.cookie);
  return new Request(`${ORIGIN}${path}`, { method: init.method ?? "GET", headers });
}

function rendered(body = `<html><script nonce="${NONCE}">a</script><script>self.__next_f.push([1,"${NONCE}"])</script></html>`, extra: Record<string, string> = {}): Response {
  return new Response(body, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": POLICY, "x-request-id": "first", "cache-control": "private, no-store", ...extra } });
}

describe("guest page cache switch", () => {
  it("is on for the staging and production app URLs only", () => {
    expect(guestCacheEnabled("https://pylabs-staging.mhasancy.workers.dev")).toBe(true);
    expect(guestCacheEnabled("https://pylabs.mahadi.net")).toBe(true);
    expect(guestCacheEnabled("http://pylabs.mahadi.net")).toBe(false);
    expect(guestCacheEnabled("https://other.mahadi.net")).toBe(false);
    expect(guestCacheEnabled("http://localhost:3000")).toBe(false);
    expect(guestCacheEnabled("http://pylabs-staging.mhasancy.workers.dev")).toBe(false);
    expect(guestCacheEnabled("https://workers.dev.example.com")).toBe(false);
    expect(guestCacheEnabled(undefined)).toBe(false);
    expect(guestCacheEnabled("not a url")).toBe(false);
  });
  it("is on for both wrangler environments and wires the worker behind the switch", () => {
    const worker = readFileSync("custom-worker.mjs", "utf8");
    expect(worker).toContain("if (guestCacheEnabled(env.NEXT_PUBLIC_APP_URL))");
    const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
    expect(guestCacheEnabled(config.vars.NEXT_PUBLIC_APP_URL)).toBe(true);
    expect(guestCacheEnabled(config.env.staging.vars.NEXT_PUBLIC_APP_URL)).toBe(true);
  });
});

describe("which requests may use the store", () => {
  it("allows only public page paths", () => {
    for (const path of ["/", "/courses", "/courses/python/basics/lists", "/labs/python", "/guide", "/privacy"]) expect(isGuestCachePath(path)).toBe(true);
    for (const path of ["/dashboard", "/account", "/admin", "/signin", "/signup", "/search", "/quizzes/python", "/coursesx", "/api/health", "/xp"]) expect(isGuestCachePath(path)).toBe(false);
  });
  it("skips any session or unknown cookie, query string, Next client request, non-GET and non-HTML request", () => {
    expect(guestCacheKey(page("/courses"))).not.toBeNull();
    expect(guestCacheKey(page("/courses", { cookie: "__Host-MahadiLabs_session=abc" }))).toBeNull();
    expect(guestCacheKey(page("/courses", { cookie: "MahadiLabs_session=abc" }))).toBeNull();
    expect(guestCacheKey(page("/courses", { cookie: "MahadiLabs_theme=light; pylabs_session_renewed=1" }))).toBeNull();
    expect(guestCacheKey(page("/courses", { cookie: "something" }))).toBeNull();
    expect(guestCacheKey(page("/courses?tab=2"))).toBeNull();
    expect(guestCacheKey(page("/courses", { headers: { rsc: "1" } }))).toBeNull();
    expect(guestCacheKey(page("/courses", { headers: { "next-router-prefetch": "1" } }))).toBeNull();
    expect(guestCacheKey(page("/courses", { headers: { authorization: "Bearer x" } }))).toBeNull();
    expect(guestCacheKey(page("/courses", { method: "POST" }))).toBeNull();
    expect(guestCacheKey(page("/courses", { headers: { accept: "application/json" } }))).toBeNull();
  });
  it("keys on the cookies that change the render and ignores Cloudflare's bot cookies", () => {
    const plain = guestCacheKey(page("/guide"));
    expect(guestCacheKey(page("/guide", { cookie: "__cf_bm=x; cf_clearance=y" }))).toBe(plain);
    expect(guestCacheKey(page("/guide", { cookie: "MahadiLabs_theme=dark" }))).toBe(plain);
    expect(guestCacheKey(page("/guide", { cookie: "MahadiLabs_theme=light" }))).not.toBe(plain);
    expect(guestCacheKey(page("/guide", { cookie: "pylabs_motion=off" }))).not.toBe(plain);
    expect(guestCacheKey(page("/guide", { cookie: "pylabs_font_scale=1.15" }))).not.toBe(plain);
    expect(guestCacheKey(page("/guide", { cookie: "pylabs_font_scale=9" }))).toBe(guestCacheKey(page("/guide", { cookie: "pylabs_font_scale=1.3" })));
  });
});

describe("what may be kept", () => {
  it("keeps only a 200 HTML page with a nonce policy and no cookie being set", () => {
    expect(isStorableResponse(rendered())).toBe(true);
    expect(isStorableResponse(rendered(undefined, { "set-cookie": "a=b" }))).toBe(false);
    expect(isStorableResponse(new Response("x", { status: 404, headers: { "content-type": "text/html", "content-security-policy": POLICY } }))).toBe(false);
    expect(isStorableResponse(new Response("x", { status: 308, headers: { location: "/signin" } }))).toBe(false);
    expect(isStorableResponse(new Response("{}", { headers: { "content-type": "application/json", "content-security-policy": POLICY } }))).toBe(false);
    expect(isStorableResponse(new Response("x", { headers: { "content-type": "text/html", "content-security-policy": "default-src 'self'" } }))).toBe(false);
  });
  it("drops the request id and cache headers and refuses a body without the nonce", () => {
    expect(nonceFromPolicy(POLICY)).toBe(NONCE);
    const stored = toStoredPage(`<script nonce="${NONCE}"></script>`, rendered().headers, 0);
    expect(stored?.headers.map(([name]) => name)).toEqual(["content-security-policy", "content-type"]);
    expect(toStoredPage("<html>no nonce here</html>", rendered().headers, 0)).toBeNull();
  });
});

describe("serving a stored page", () => {
  it("swaps every copy of the old nonce in the body and the policy, with a new request id and no browser caching", async () => {
    const stored = toStoredPage(await rendered().text(), rendered().headers, 0)!;
    const response = responseFromStored(stored, "TkVXTk9OQ0VORVdOT05DRU5FV05PTkNF", "second");
    const body = await response.text();
    expect(body).not.toContain(NONCE);
    expect(body.split("TkVXTk9OQ0VORVdOT05DRU5FV05PTkNF").length - 1).toBe(2);
    expect(response.headers.get("content-security-policy")).toContain("'nonce-TkVXTk9OQ0VORVdOT05DRU5FV05PTkNF'");
    expect(response.headers.get("content-security-policy")).not.toContain(NONCE);
    expect(response.headers.get("x-request-id")).toBe("second");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-guest-cache")).toBe("hit");
  });
  it("gives two visitors two different nonces", async () => {
    const stored = toStoredPage(await rendered().text(), rendered().headers, 0)!;
    const a = responseFromStored(stored).headers.get("content-security-policy");
    const b = responseFromStored(stored).headers.get("content-security-policy");
    expect(a).not.toBe(b);
  });
  it("renders on a miss, stores in the background, then serves the second visit without rendering", async () => {
    const store = new GuestPageStore();
    const render = vi.fn(async () => rendered());
    const pending: Promise<unknown>[] = [];
    const first = await serveGuestPage(page("/courses"), store, render, p => pending.push(p), 1000);
    expect(first.headers.get("x-guest-cache")).toBe("miss");
    expect(await first.text()).toContain(NONCE);
    await Promise.all(pending);
    const second = await serveGuestPage(page("/courses"), store, render, p => pending.push(p), 2000);
    expect(second.headers.get("x-guest-cache")).toBe("hit");
    expect(await second.text()).not.toContain(NONCE);
    expect(render).toHaveBeenCalledTimes(1);
  });
  it("always renders for a signed-in visitor and never stores their page", async () => {
    const store = new GuestPageStore();
    const render = vi.fn(async () => rendered());
    const signedIn = page("/courses", { cookie: "__Host-MahadiLabs_session=abc" });
    await serveGuestPage(signedIn, store, render, () => undefined);
    await serveGuestPage(signedIn, store, render, () => undefined);
    expect(render).toHaveBeenCalledTimes(2);
    expect(store.size).toBe(0);
  });
  it("expires entries and evicts the oldest beyond the cap", () => {
    const store = new GuestPageStore(2);
    const entry = (expires: number) => ({ body: "x", headers: [], nonce: "n", expires });
    store.set("a", entry(100));
    expect(store.get("a", 50)).toBeDefined();
    expect(store.get("a", 100)).toBeUndefined();
    store.set("a", entry(500));
    store.set("b", entry(500));
    store.set("c", entry(500));
    expect(store.size).toBe(2);
    expect(store.get("a", 0)).toBeUndefined();
    expect(store.get("c", 0)).toBeDefined();
  });
});
