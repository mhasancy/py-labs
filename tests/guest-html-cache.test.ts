import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vite-plus/test";
import {
  GUEST_CACHE_IGNORED_QUERY_KEYS,
  GUEST_EDGE_TTL_SECONDS,
  GUEST_PRERENDER_FORMAT,
  GuestPageStore,
  assetBuiltTier,
  fromSharedResponse,
  guestCacheEnabled,
  guestCacheKey,
  guestCacheQuery,
  isGuestCachePath,
  isStorableResponse,
  nonceFromPolicy,
  parsePrerendered,
  acceptsHtml,
  prerenderAssetPath,
  prerenderPathForKey,
  prerenderPathForUrl,
  responseFromStored,
  SHELL_COOKIE,
  SIGNED_IN_SHELL_PREFIXES,
  isSignedInShellPath,
  serveGuestPage,
  shellResponse,
  signedInShellKey,
  sharedCacheRequest,
  toSharedResponse,
  toStoredPage,
  type BuiltTier,
  type SharedPageCache,
} from "@/lib/guest-html-cache";
import { failedBoundary, homeNeedsLiveRender, linkedPagePaths, pageFile, prerenderFileName, sitemapPaths } from "../script/prerender-guest-pages.mjs";

vi.mock("server-only", () => ({}));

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
    expect(guestCacheQuery(new URL(`${ORIGIN}/search?q=dictionary`))).toBe("?q=dictionary");
    expect(guestCacheQuery(new URL(`${ORIGIN}/playground?snippet=cs:basics:3`))).toBe("?snippet=cs%3Abasics%3A3");
    expect(guestCacheQuery(new URL(`${ORIGIN}/playground?template=turtle-star&snippet=cs:basics:3`))).toBe("?snippet=cs%3Abasics%3A3&template=turtle-star");
    expect(guestCacheQuery(new URL(`${ORIGIN}/playground?fileId=12`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/playground?link=abc`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/labs?kind=a&kind=b`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/labs?kind=a&utm_source=x`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/signin?error=1`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/signin?next=/x&reason=reauthenticate`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/courses?kind=refactor`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/search?q=${"a".repeat(121)}`))).toBeNull();
    expect(guestCacheKey(page("/labs?kind=refactor"))).not.toBe(guestCacheKey(page("/labs")));
    expect(guestCacheKey(page("/labs?kind=refactor"))).toBe(guestCacheKey(page("/labs?kind=refactor")));
  });
  // Every "Sign in to save" link carries its own `next`; crawlers follow all of
  // them, and each was a full render (CPU limit work, 2026-12-21).
  it("leaves `next` out of a sign-in page's key, since the form reads it in the browser", () => {
    expect(GUEST_CACHE_IGNORED_QUERY_KEYS).toEqual({ "/signin": ["next"], "/signup": ["next"] });
    expect(guestCacheQuery(new URL(`${ORIGIN}/signin?next=%2Fcourses%2Fpython`))).toBe("");
    expect(guestCacheKey(page("/signin?next=%2Fcourses%2Fpython"))).toBe(guestCacheKey(page("/signin")));
    expect(guestCacheKey(page("/signup?next=%2Fquizzes"))).toBe(guestCacheKey(page("/signup")));
    // Still bounded like any query: once, short, and only beside keys the page allows.
    expect(guestCacheQuery(new URL(`${ORIGIN}/signin?next=/a&next=/b`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/signin?next=/${"a".repeat(120)}`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/signin?next=/x&error=google-failed`))).toBeNull();
    expect(guestCacheQuery(new URL(`${ORIGIN}/courses?next=/x`))).toBeNull();
    const form = readFileSync("src/components/auth-form.tsx", "utf8");
    expect(form).toContain('new URLSearchParams(window.location.search).get("next")');
    for (const file of ["src/app/signin/page.tsx", "src/app/signup/page.tsx"]) expect(readFileSync(file, "utf8")).not.toMatch(/next=\{next\}/);
  });
  it("answers any request that takes HTML, as crawlers send it, but not one that names other types only", () => {
    for (const accept of ["*/*", "", "text/html", "text/plain,text/html,application/xhtml+xml,application/xml", "application/json,text/plain,*/*;q=0.8"]) {
      expect(acceptsHtml(accept)).toBe(true);
      expect(guestCacheKey(page("/courses", { headers: { accept } }))).toBe(guestCacheKey(page("/courses")));
    }
    expect(acceptsHtml(null)).toBe(true);
    expect(guestCacheKey(new Request(`${ORIGIN}/courses`))).toBe(guestCacheKey(page("/courses")));
    for (const accept of ["application/json", "text/css", "image/avif,image/webp"]) {
      expect(acceptsHtml(accept)).toBe(false);
      expect(guestCacheKey(page("/courses", { headers: { accept } }))).toBeNull();
    }
  });
  it("lets a HEAD request use the store, never the signed-in shell", () => {
    expect(guestCacheKey(page("/courses", { method: "HEAD" }))).toBe(guestCacheKey(page("/courses")));
    expect(guestCacheKey(page("/courses", { method: "PUT" }))).toBeNull();
    expect(signedInShellKey(page("/courses", { method: "HEAD", cookie: "__Host-MahadiLabs_session=abc" }))).toBeNull();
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
  it("answers a HEAD with a stored page's headers and no body, and stores nothing from a HEAD render", async () => {
    const store = new GuestPageStore();
    const headRender = vi.fn(async () => new Response(null, { status: 200, headers: rendered().headers }));
    const missed = await serveGuestPage(page("/courses", { method: "HEAD" }), store, headRender, () => undefined, 1000);
    expect(missed.body).toBeNull();
    expect(store.size).toBe(0);
    const pending: Promise<unknown>[] = [];
    await serveGuestPage(page("/courses"), store, async () => rendered(), p => pending.push(p), 1000);
    await Promise.all(pending);
    const head = await serveGuestPage(page("/courses", { method: "HEAD" }), store, headRender, () => undefined, 2000);
    expect(head.status).toBe(200);
    expect(head.headers.get("x-guest-cache")).toBe("hit");
    expect(head.headers.get("content-type")).toContain("text/html");
    expect(nonceFromPolicy(head.headers.get("content-security-policy"))).not.toBe(NONCE);
    expect(head.body).toBeNull();
    expect(headRender).toHaveBeenCalledTimes(1);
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

describe("pages built at deploy", () => {
  const year = new Date(5000).getUTCFullYear();
  const file = (body = `<html><script nonce="${NONCE}">a</script></html>`, meta: Partial<{ nonce: string; year: number; headers: Array<[string, string]> }> = {}) =>
    pageFile({ nonce: NONCE, year, headers: [["content-type", "text/html; charset=utf-8"], ["content-security-policy", POLICY], ["x-request-id", "built"]], ...meta }, body);
  const builtFrom = (files: Record<string, string>, origin = ORIGIN): BuiltTier & { calls: string[] } => {
    const calls: string[] = [];
    return { appOrigin: origin, calls, load: async path => { calls.push(path); return files[path] ?? null; } };
  };

  it("names a page's file the same way in the deploy script and the Worker, inside one folder", async () => {
    for (const path of ["/guide", "/courses/python-basics", "/../secrets", "/"]) {
      const assetPath = await prerenderAssetPath(path);
      expect(assetPath).toBe(`/__guest-prerender/${prerenderFileName(path)}`);
      expect(assetPath).toMatch(/^\/__guest-prerender\/[0-9a-f]{40}\.page\.gz$/);
    }
  });
  // A part that failed on the deploying computer must never be stored: in the
  // browser React cannot rebuild a server part, so the whole page fails
  // (production /playground, 2026-12-14, digest 1217652408).
  it("flags a page holding a part that failed to render", () => {
    expect(failedBoundary('<p>Start</p><!--$!--><template data-dgst="1217652408"></template><!--/$-->')).toBe(true);
    expect(failedBoundary("<template data-dgst='99'></template>")).toBe(true);
  });
  it("does not flag redirects, not-found markers or a clean page", () => {
    expect(failedBoundary('<template data-dgst="NEXT_REDIRECT;replace;/signin?next=%2Freview;307;"></template>')).toBe(false);
    expect(failedBoundary('<template data-dgst="NEXT_HTTP_ERROR_FALLBACK;404"></template>')).toBe(false);
    expect(failedBoundary('<template data-dgst="NEXT_NOT_FOUND"></template>')).toBe(false);
    expect(failedBoundary("<main><h1>Playground</h1></main>")).toBe(false);
  });
  it("skips a page with a failed part when building the deploy copies", () => {
    const script = readFileSync("script/prerender-guest-pages.mjs", "utf8");
    expect(script).toMatch(/failedBoundary\(body\)\s*\?\s*"a part failed to render"/);
  });
  it("only answers the app's own origin with the default look, by path and allowed query", () => {
    const suffix = "|t=dark|m=on|s=1.00";
    expect(prerenderPathForKey(`${ORIGIN}/guide${suffix}`, ORIGIN)).toBe("/guide");
    expect(prerenderPathForKey(`${ORIGIN}/guide|t=light|m=on|s=1.00`, ORIGIN)).toBeNull();
    expect(prerenderPathForKey(`${ORIGIN}/guide|t=dark|m=on|s=1.10`, ORIGIN)).toBeNull();
    expect(prerenderPathForKey(`${ORIGIN}/search?q=list${suffix}`, ORIGIN)).toBe("/search?q=list");
    expect(prerenderPathForKey(`https://mahadi.net/guide${suffix}`, ORIGIN)).toBeNull();
    // The Worker and the deploy script name a query view the same way.
    const key = guestCacheKey(page("/playground?template=turtle-star"));
    expect(prerenderPathForKey(key!, ORIGIN)).toBe(prerenderPathForUrl(new URL(`${ORIGIN}/playground?template=turtle-star`)));
    expect(prerenderPathForKey(guestCacheKey(page("/signin?next=%2Fcourses"))!, ORIGIN)).toBe("/signin");
  });
  it("names a linked page as the Worker would look it up, and nothing the Worker would render live", () => {
    expect(prerenderPathForUrl(new URL(`${ORIGIN}/quizzes/python-foundations/basics/exam`))).toBe("/quizzes/python-foundations/basics/exam");
    expect(prerenderPathForUrl(new URL(`${ORIGIN}/playground?snippet=cs:flow:2`))).toBe("/playground?snippet=cs%3Aflow%3A2");
    expect(prerenderPathForUrl(new URL(`${ORIGIN}/signup?next=%2Flabs`))).toBe("/signup");
    expect(prerenderPathForUrl(new URL(`${ORIGIN}/labs?kind=refactor&utm_source=x`))).toBeNull();
    expect(prerenderPathForUrl(new URL(`${ORIGIN}/dashboard`))).toBeNull();
    expect(prerenderPathForUrl(new URL(`${ORIGIN}/leaderboard`))).toBeNull();
  });
  it("follows a page's own links to the guest pages they open, once each", () => {
    const html = [
      '<a href="/quizzes/python-foundations/basics/exam">Exam</a>',
      '<a href="/playground?snippet=cs:basics:1">Run</a>',
      '<a href="/playground?snippet=cs:basics:1">Again</a>',
      '<a href="/playground?template=turtle-star&amp;snippet=cs:basics:2">Both</a>',
      '<a href="/signin?next=%2Fcourses%2Fpython-foundations">Sign in</a>',
      '<a href="/signin?next=%2Flabs">Sign in again</a>',
      '<a href="/dashboard">Dashboard</a>',
      '<a href="https://docs.python.org/3/">Docs</a>',
      '<a href="#main">Skip</a>',
      '<link rel="stylesheet" href="/_next/static/css/app.css"/>',
      '<a href="/labs?kind=refactor&amp;utm_source=mail">Tracked</a>',
    ].join("");
    expect(linkedPagePaths(html, ORIGIN).sort()).toEqual([
      "/playground?snippet=cs%3Abasics%3A1",
      "/playground?snippet=cs%3Abasics%3A2&template=turtle-star",
      "/quizzes/python-foundations/basics/exam",
      "/signin",
    ]);
  });
  it("covers every page in the sitemap, so the deploy can build them all", async () => {
    const { default: build } = await import("../src/app/sitemap");
    const outside = build().map(entry => new URL(entry.url).pathname).filter(path => !isGuestCachePath(path));
    expect(outside).toEqual([]);
  });
  it("reads back only a file in this format, from this year, whose nonce matches its policy and body", () => {
    const stored = parsePrerendered(file(), 5000);
    expect(stored?.nonce).toBe(NONCE);
    expect(stored?.headers.map(([name]) => name)).not.toContain("x-request-id");
    expect(parsePrerendered(file(undefined, { year: year - 1 }), 5000)).toBeNull();
    expect(parsePrerendered(file("<html>no nonce here</html>"), 5000)).toBeNull();
    expect(parsePrerendered(file(undefined, { nonce: "T1RIRVJOT05DRU9USEVSTk9OQ0U=" }), 5000)).toBeNull();
    expect(parsePrerendered(file().replace(`"format":${GUEST_PRERENDER_FORMAT}`, `"format":99`), 5000)).toBeNull();
    expect(parsePrerendered("not json\n<html></html>", 5000)).toBeNull();
    expect(parsePrerendered("", 5000)).toBeNull();
  });
  it("serves a built page with a fresh nonce and no render, then from memory", async () => {
    const built = builtFrom({ "/guide": file() });
    const render = vi.fn(async () => rendered());
    const store = new GuestPageStore();
    const first = await serveGuestPage(page("/guide"), store, render, () => undefined, 5000, undefined, built);
    expect(first.headers.get("x-guest-cache")).toBe("build");
    expect(first.headers.get("cache-control")).toContain("no-store");
    const body = await first.text();
    const nonce = nonceFromPolicy(first.headers.get("content-security-policy"));
    expect(nonce).not.toBe(NONCE);
    expect(body).toContain(`nonce="${nonce}"`);
    const second = await serveGuestPage(page("/guide"), store, render, () => undefined, 6000, undefined, built);
    expect(second.headers.get("x-guest-cache")).toBe("hit");
    expect(render).not.toHaveBeenCalled();
    expect(built.calls).toEqual(["/guide"]);
  });
  it("renders as before when there is no built copy, it fails, or the visitor's request is not the default page", async () => {
    const render = vi.fn(async () => rendered());
    const broken: BuiltTier = { appOrigin: ORIGIN, load: async () => { throw new Error("assets down"); } };
    const missing = await serveGuestPage(page("/courses"), new GuestPageStore(), render, () => undefined, 5000, undefined, builtFrom({}));
    expect(missing.headers.get("x-guest-cache")).toBe("miss");
    const failed = await serveGuestPage(page("/courses"), new GuestPageStore(), render, () => undefined, 5000, undefined, broken);
    expect(failed.headers.get("x-guest-cache")).toBe("miss");
    const built = builtFrom({ "/guide": file() });
    const light = await serveGuestPage(page("/guide", { cookie: "MahadiLabs_theme=light" }), new GuestPageStore(), render, () => undefined, 5000, undefined, built);
    expect(light.headers.get("x-guest-cache")).toBe("miss");
    // Labs are not a signed-in shell path, so a signed-in learner there always gets a full render.
    const signedIn = await serveGuestPage(page("/labs", { cookie: "__Host-MahadiLabs_session=abc" }), new GuestPageStore(), render, () => undefined, 5000, undefined, builtFrom({ "/labs": file() }));
    expect(signedIn.headers.get("x-guest-cache")).toBeNull();
    expect(built.calls).toEqual([]);
  });
  it("unzips a file from the static assets and treats a missing one as none", async () => {
    const { gzipSync } = await import("node:zlib");
    const assets = { fetch: vi.fn(async (request: Request) => {
      const name = new URL(request.url).pathname;
      return name === (await prerenderAssetPath("/guide")) ? new Response(gzipSync(file())) : new Response("Not found", { status: 404 });
    }) };
    const tier = assetBuiltTier(assets, `${ORIGIN}/`);
    expect(tier.appOrigin).toBe(ORIGIN);
    expect(await tier.load("/guide")).toBe(file());
    expect(await tier.load("/other")).toBeNull();
  });
  it("is built by every deploy and hidden from direct requests", () => {
    const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
    expect(config.assets.run_worker_first).toEqual(["/__guest-prerender/*"]);
    expect(config.assets.html_handling).toBe("none");
    expect(config.env.staging.assets).toBeUndefined();
    const worker = readFileSync("custom-worker.mjs", "utf8");
    expect(worker).toContain("startsWith(GUEST_PRERENDER_PREFIX)");
    expect(worker).toContain("assetBuiltTier(env.ASSETS, env.NEXT_PUBLIC_APP_URL)");
    const deploy = readFileSync("script/deploy.mjs", "utf8");
    expect(deploy.indexOf("script/prerender-guest-pages.mjs")).toBeGreaterThan(deploy.indexOf('"test:worker"'));
    expect(deploy.indexOf("script/prerender-guest-pages.mjs")).toBeLessThan(deploy.indexOf("applyMigrations();\n"));
  });
  it("keeps the home page live while its weekly count reads the database, and builds only the app's own sitemap paths", () => {
    expect(homeNeedsLiveRender({ HOME_WEEKLY_COUNT_MIN: "500" })).toBe(true);
    expect(homeNeedsLiveRender({ HOME_WEEKLY_COUNT_MIN: "" })).toBe(false);
    expect(homeNeedsLiveRender({})).toBe(false);
    const xml = `<urlset><url><loc>${ORIGIN}/</loc></url><url><loc> ${ORIGIN}/guide </loc></url><url><loc>${ORIGIN}/guide</loc></url><url><loc>${ORIGIN}/search?q=a</loc></url><url><loc>https://elsewhere.example/x</loc></url></urlset>`;
    expect(sitemapPaths(xml, ORIGIN)).toEqual(["/", "/guide"]);
  });
});

describe("signed-in shell for reading pages", () => {
  const year = new Date(5000).getUTCFullYear();
  const SESSION = "__Host-MahadiLabs_session=abc";
  const file = () => pageFile({ nonce: NONCE, year, headers: [["content-type", "text/html; charset=utf-8"], ["content-security-policy", POLICY]] }, `<html><script nonce="${NONCE}">a</script></html>`);
  const builtFrom = (files: Record<string, string>): BuiltTier & { calls: string[] } => {
    const calls: string[] = [];
    return { appOrigin: ORIGIN, calls, load: async path => { calls.push(path); return files[path] ?? null; } };
  };

  it("covers reading pages only, never home, labs, quizzes, the playground or account pages", () => {
    for (const path of ["/courses/python-foundations/basics/variables-constants", "/reference/list/list-append", "/cheatsheets", "/guide", "/about"]) expect(isSignedInShellPath(path)).toBe(true);
    for (const path of ["/", "/labs/python-foundations/basics/x", "/quizzes/a/b/c", "/playground", "/dashboard", "/signin", "/courses-old"]) expect(isSignedInShellPath(path)).toBe(false);
    for (const prefix of SIGNED_IN_SHELL_PREFIXES) expect(isGuestCachePath(prefix)).toBe(true);
  });

  it("keys a signed-in request on the signed-out page, and refuses unknown cookies, client navigations and other paths", () => {
    const signedOut = guestCacheKey(page("/guide", { cookie: "MahadiLabs_theme=light" }));
    expect(signedInShellKey(page("/guide", { cookie: `${SESSION}; pylabs_session_renewed=1; ${SHELL_COOKIE}=1; MahadiLabs_theme=light` }))).toBe(signedOut);
    expect(signedInShellKey(page("/guide"))).toBeNull();
    expect(signedInShellKey(page("/guide", { cookie: `${SESSION}; tracker=1` }))).toBeNull();
    // The browser's way out of a run of failing refreshes: one full render.
    expect(signedInShellKey(page("/guide", { cookie: `${SESSION}; pylabs_noshell=1` }))).toBeNull();
    expect(signedInShellKey(page("/guide", { cookie: SESSION, headers: { rsc: "1" } }))).toBeNull();
    expect(signedInShellKey(page("/guide", { cookie: SESSION, method: "POST" }))).toBeNull();
    expect(signedInShellKey(page("/labs", { cookie: SESSION }))).toBeNull();
    expect(signedInShellKey(page("/guide", { cookie: "__Host-MahadiLabs_session=" }))).toBeNull();
    expect(guestCacheKey(page("/guide", { cookie: SESSION }))).toBeNull();
  });

  it("serves a signed-in learner the built signed-out copy with a fresh nonce and the shell cookie, without rendering", async () => {
    const render = vi.fn(async () => rendered());
    const built = builtFrom({ "/guide": file() });
    const response = await serveGuestPage(page("/guide", { cookie: SESSION }), new GuestPageStore(), render, () => undefined, 5000, undefined, built);
    expect(render).not.toHaveBeenCalled();
    expect(response.headers.get("x-guest-cache")).toBe("shell");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("set-cookie")).toMatch(new RegExp(`^${SHELL_COOKIE}=1; Path=/; Max-Age=60; Secure; SameSite=Lax$`));
    const nonce = nonceFromPolicy(response.headers.get("content-security-policy"));
    expect(nonce).not.toBe(NONCE);
    expect(await response.text()).toContain(`nonce="${nonce}"`);
  });

  it("uses a page a signed-out visitor already stored, and renders in full (storing nothing) when there is none", async () => {
    const store = new GuestPageStore();
    const render = vi.fn(async () => rendered());
    await serveGuestPage(page("/courses"), store, render, () => undefined, 1000);
    await new Promise(resolve => setTimeout(resolve, 0));
    const shell = await serveGuestPage(page("/courses", { cookie: SESSION }), store, render, () => undefined, 2000);
    expect(shell.headers.get("x-guest-cache")).toBe("shell");
    expect(render).toHaveBeenCalledTimes(1);
    const fresh = new GuestPageStore();
    const full = await serveGuestPage(page("/reference", { cookie: SESSION }), fresh, render, () => undefined, 2000, undefined, builtFrom({}));
    expect(full.headers.get("x-guest-cache")).toBeNull();
    expect(full.headers.get("set-cookie")).toBeNull();
    expect(render).toHaveBeenCalledTimes(2);
    expect(fresh.size).toBe(0);
  });

  it("marks a stored page as a shell without changing the stored copy", () => {
    const stored = toStoredPage(`<html><script nonce="${NONCE}"></script></html>`, rendered().headers, 0)!;
    const response = shellResponse(stored, "RlJFU0hOT05DRUZSRVNITk9OQ0U=", "req");
    expect(response.headers.get("x-request-id")).toBe("req");
    expect(stored.body).toContain(NONCE);
  });
});
