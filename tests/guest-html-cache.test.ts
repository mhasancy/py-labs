import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vite-plus/test";
import {
  GUEST_EDGE_TTL_SECONDS,
  GuestPageStore,
  fromSharedResponse,
  guestCacheEnabled,
  guestCacheKey,
  guestCacheQuery,
  isGuestCachePath,
  isStorableResponse,
  nonceFromPolicy,
  responseFromStored,
  serveGuestPage,
  sharedCacheRequest,
  toSharedResponse,
  toStoredPage,
  type SharedPageCache,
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
    expect(worker).toContain("env.CF_VERSION_METADATA?.id");
    const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
    expect(guestCacheEnabled(config.vars.NEXT_PUBLIC_APP_URL)).toBe(true);
    expect(guestCacheEnabled(config.env.staging.vars.NEXT_PUBLIC_APP_URL)).toBe(true);
    expect(config.version_metadata.binding).toBe("CF_VERSION_METADATA");
    expect(config.env.staging.version_metadata.binding).toBe("CF_VERSION_METADATA");
  });
});

describe("which requests may use the store", () => {
  it("allows only public page paths", () => {
    for (const path of ["/", "/courses", "/courses/python/basics/lists", "/labs/python", "/guide", "/privacy", "/quizzes", "/quizzes/python", "/flashcards", "/search", "/signin", "/signup"]) expect(isGuestCachePath(path)).toBe(true);
    for (const path of ["/dashboard", "/account", "/admin", "/leaderboard", "/certificates", "/coursesx", "/api/health", "/xp", "/signinx"]) expect(isGuestCachePath(path)).toBe(false);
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
  it("allows only the query keys a path renders from, once each, and keys on them in a fixed order", () => {
    expect(guestCacheQuery(new URL(`${ORIGIN}/courses`))).toBe("");
    expect(guestCacheQuery(new URL(`${ORIGIN}/labs?kind=refactor`))).toBe("?kind=refactor");
    expect(guestCacheQuery(new URL(`${ORIGIN}/quizzes/python?kind=output`))).toBe("?kind=output");
    expect(guestCacheQuery(new URL(`${ORIGIN}/signin?next=%2Fcourses%2Fpython`))).toBe("?next=%2Fcourses%2Fpython");
    expect(guestCacheQuery(new URL(`${ORIGIN}/search?q=dictionary`))).toBe("?q=dictionary");
    expect(guestCacheQuery(new URL(`${ORIGIN}/labs?kind=a&kind=b`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/labs?kind=a&utm_source=x`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/signin?error=1`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/signin?next=/x&reason=reauthenticate`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/courses?kind=refactor`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/search?q=${"a".repeat(121)}`))).toBeNull();
    expect(guestCacheKey(page("/labs?kind=refactor"))).not.toBe(guestCacheKey(page("/labs")));
    expect(guestCacheKey(page("/labs?kind=refactor"))).toBe(guestCacheKey(page("/labs?kind=refactor")));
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

/** An in-memory stand-in for caches.default: keyed by URL, honours nothing but presence. */
class FakeSharedCache implements SharedPageCache {
  readonly entries = new Map<string, Response>();
  async match(request: Request): Promise<Response | undefined> {
    return this.entries.get(request.url)?.clone();
  }
  async put(request: Request, response: Response): Promise<void> {
    this.entries.set(request.url, response);
  }
}

describe("the shared cache tier", () => {
  it("keys on the page's own origin, a path the app never serves and the Worker version", () => {
    const key = guestCacheKey(page("/labs?kind=refactor"))!;
    const a = new URL(sharedCacheRequest(key, "v1").url);
    expect(a.origin).toBe(ORIGIN);
    expect(a.pathname).toBe("/__guest-page-cache/v1");
    expect(a.searchParams.get("k")).toBe(key);
    expect(sharedCacheRequest(key, "v2").url).not.toBe(a.toString());
  });
  it("round-trips a stored page with its nonce in a header of its own and a public cache lifetime", async () => {
    const stored = toStoredPage(await rendered().text(), rendered().headers, 0)!;
    const kept = toSharedResponse(stored);
    expect(kept.headers.get("cache-control")).toBe(`public, max-age=${GUEST_EDGE_TTL_SECONDS}`);
    expect(kept.headers.get("x-request-id")).toBeNull();
    const back = await fromSharedResponse(kept, 1000);
    expect(back?.nonce).toBe(NONCE);
    expect(back?.body).toBe(stored.body);
    expect(back?.headers.map(([name]) => name)).toEqual(["content-security-policy", "content-type"]);
  });
  it("refuses anything it did not store: no nonce header, a nonce missing from the body or a policy that disagrees", async () => {
    expect(await fromSharedResponse(rendered(), 0)).toBeNull();
    const stored = toStoredPage(await rendered().text(), rendered().headers, 0)!;
    expect(await fromSharedResponse(toSharedResponse({ ...stored, body: "<html></html>" }), 0)).toBeNull();
    expect(await fromSharedResponse(toSharedResponse({ ...stored, nonce: "T1RIRVJOT05DRU9USEVSTk9OQ0U=" }), 0)).toBeNull();
    expect(await fromSharedResponse(new Response("x", { status: 404, headers: { "x-guest-nonce": NONCE } }), 0)).toBeNull();
  });
  it("lets a second isolate serve the page another isolate rendered, with a fresh nonce", async () => {
    const shared = { cache: new FakeSharedCache(), version: "v1" };
    const render = vi.fn(async () => rendered());
    const pending: Promise<unknown>[] = [];
    const first = await serveGuestPage(page("/quizzes"), new GuestPageStore(), render, p => pending.push(p), 1000, shared);
    expect(first.headers.get("x-guest-cache")).toBe("miss");
    await first.text();
    await Promise.all(pending);
    expect(shared.cache.entries.size).toBe(1);
    const otherIsolate = new GuestPageStore();
    const second = await serveGuestPage(page("/quizzes"), otherIsolate, render, p => pending.push(p), 2000, shared);
    expect(second.headers.get("x-guest-cache")).toBe("edge");
    expect(await second.text()).not.toContain(NONCE);
    expect(second.headers.get("content-security-policy")).not.toContain(NONCE);
    expect(render).toHaveBeenCalledTimes(1);
    const third = await serveGuestPage(page("/quizzes"), otherIsolate, render, p => pending.push(p), 3000, shared);
    expect(third.headers.get("x-guest-cache")).toBe("hit");
  });
  it("renders again after a deploy, since the new version id finds nothing", async () => {
    const cache = new FakeSharedCache();
    const render = vi.fn(async () => rendered());
    const pending: Promise<unknown>[] = [];
    await (await serveGuestPage(page("/guide"), new GuestPageStore(), render, p => pending.push(p), 0, { cache, version: "old" })).text();
    await Promise.all(pending);
    const after = await serveGuestPage(page("/guide"), new GuestPageStore(), render, p => pending.push(p), 0, { cache, version: "new" });
    expect(after.headers.get("x-guest-cache")).toBe("miss");
    expect(render).toHaveBeenCalledTimes(2);
  });
  it("renders normally when the shared cache fails, and never shares a signed-in page", async () => {
    const broken: SharedPageCache = { match: async () => { throw new Error("down"); }, put: async () => { throw new Error("down"); } };
    const render = vi.fn(async () => rendered());
    const pending: Promise<unknown>[] = [];
    const response = await serveGuestPage(page("/courses"), new GuestPageStore(), render, p => pending.push(p), 0, { cache: broken, version: "v1" });
    expect(response.status).toBe(200);
    await Promise.all(pending);
    const cache = new FakeSharedCache();
    await serveGuestPage(page("/courses", { cookie: "__Host-MahadiLabs_session=abc" }), new GuestPageStore(), render, p => pending.push(p), 0, { cache, version: "v1" });
    await Promise.all(pending);
    expect(cache.entries.size).toBe(0);
  });
});
