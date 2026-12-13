import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

/**
 * Runs public/sw.js (WI-13 step 2, docs/OFFLINE_READING.md) in a sandbox with
 * an in-memory Cache Storage and a mocked fetch, then drives its handlers.
 */
const SOURCE = readFileSync(resolve(process.cwd(), "public/sw.js"), "utf8");
const ORIGIN = "https://pylabs.example";
const LESSON = "/courses/python-foundations/basics/input-output";
const DAY = 24 * 60 * 60 * 1000;

class FakeCache {
  entries = new Map<string, Response>();
  private key(request: string | Request | { url: string }) {
    return typeof request === "string" ? request : request.url;
  }
  async match(request: string | Request | { url: string }) {
    const hit = this.entries.get(this.key(request));
    return hit ? hit.clone() : undefined;
  }
  async put(request: string | Request, response: Response) {
    const key = this.key(request);
    this.entries.delete(key);
    this.entries.set(key, response);
  }
  async delete(request: string | Request | { url: string }) {
    return this.entries.delete(this.key(request));
  }
  async keys() {
    return [...this.entries.keys()].map((url) => ({ url }));
  }
}

class FakeCacheStorage {
  stores = new Map<string, FakeCache>();
  async open(name: string) {
    if (!this.stores.has(name)) this.stores.set(name, new FakeCache());
    return this.stores.get(name)!;
  }
  async keys() {
    return [...this.stores.keys()];
  }
  async delete(name: string) {
    return this.stores.delete(name);
  }
}

type Handler = (event: Record<string, unknown>) => void;

function html(title: string, extra = "") {
  return `<!doctype html><html><head><title>${title}</title><script src="/_next/static/chunks/main-abc.js" nonce="n"></script><link rel="stylesheet" href="/_next/static/css/app-1.css"></head><body>${extra}</body></html>`;
}

function page(body: string, init: { status?: number; type?: string; redirected?: boolean; contentType?: string } = {}) {
  const response = new Response(body, {
    status: init.status ?? 200,
    headers: { "content-type": init.contentType ?? "text/html; charset=utf-8", "content-security-policy": "script-src 'nonce-n'" },
  });
  Object.defineProperty(response, "type", { value: init.type ?? "basic" });
  Object.defineProperty(response, "redirected", { value: init.redirected ?? false });
  return response;
}

function asset(body = "x") {
  const response = new Response(body, { status: 200, headers: { "content-type": "application/javascript" } });
  Object.defineProperty(response, "type", { value: "basic" });
  return response;
}

function load(fetchImpl: (input: string | Request, init?: RequestInit) => Promise<Response>) {
  const handlers = new Map<string, Handler>();
  const caches = new FakeCacheStorage();
  const fetch = vi.fn(fetchImpl);
  const self = {
    location: new URL(`${ORIGIN}/sw.js`),
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
    skipWaiting: vi.fn(),
    registration: { navigationPreload: { enable: vi.fn(async () => undefined) } },
    clients: { claim: vi.fn(async () => undefined) },
  };
  const context = vm.createContext({ self, caches, fetch, Response, Headers, Request, URL, Blob, Set, Map, Number, String, Math, Date, encodeURIComponent, decodeURIComponent, console });
  vm.runInContext(SOURCE, context, { filename: "sw.js" });
  const api = context as unknown as {
    isLessonPath(path: unknown): boolean;
    isAssetPath(path: unknown): boolean;
    assetRefs(html: string): string[];
    pageTitle(html: string): string;
    saveLesson(path: string, now?: number): Promise<string>;
    offlinePage(lessons: { path: string; title: string }[]): Response;
    PAGES: string;
    ASSETS: string;
  };
  // const declarations are not context properties; read them through the script scope.
  const constants = vm.runInContext("({ PAGES, ASSETS, MAX_PAGES })", context) as { PAGES: string; ASSETS: string; MAX_PAGES: number };
  return { api, constants, handlers, caches, fetch, self };
}

function fetchEvent(url: string, init: { method?: string; mode?: string; preload?: Promise<Response | undefined> } = {}) {
  const request = { url, method: init.method ?? "GET", mode: init.mode ?? "navigate" };
  let responded: Promise<Response> | undefined;
  const waits: Promise<unknown>[] = [];
  return {
    event: {
      request,
      preloadResponse: init.preload ?? Promise.resolve(undefined),
      respondWith: (value: Promise<Response>) => { responded = value; },
      waitUntil: (value: Promise<unknown>) => { waits.push(value); },
    },
    responded: () => responded,
    waits,
  };
}

describe("offline reading service worker", () => {
  it("accepts only lesson Read page addresses and hashed static files", () => {
    const { api } = load(async () => page(""));
    expect(api.isLessonPath(LESSON)).toBe(true);
    for (const path of ["/courses/a/b", "/courses/a/b/c/d", "/api/files/1", "/courses/a/b/c?x=1", "/courses/A/b/c", "/labs/a/b/c", "/courses/a/b/..", 7]) {
      expect(api.isLessonPath(path)).toBe(false);
    }
    expect(api.isAssetPath("/_next/static/chunks/main-abc.js")).toBe(true);
    expect(api.isAssetPath("/_next/data/x.json")).toBe(false);
    expect(api.isAssetPath("/_next/static/../sw.js")).toBe(false);
  });

  it("finds the static files and title of a saved page", () => {
    const { api } = load(async () => page(""));
    const refs = api.assetRefs(html("Input &amp; output | PyLabs", '<script>self.__next_f.push([1,"\\"/_next/static/chunks/lazy-9.js\\""])</script>'));
    expect(refs).toEqual(["/_next/static/chunks/main-abc.js", "/_next/static/css/app-1.css", "/_next/static/chunks/lazy-9.js"]);
    expect(api.pageTitle(html("Input &amp; output | PyLabs"))).toBe("Input & output | PyLabs");
  });

  it("saves a guest copy fetched without cookies, with its static files, and refreshes it after a day", async () => {
    const { api, constants, caches, fetch } = load(async (input) => String(input).includes("/_next/static/") ? asset() : page(html("Input and output | PyLabs")));
    const now = 1_000_000_000_000;
    expect(await api.saveLesson(LESSON, now)).toBe("saved");
    const first = fetch.mock.calls[0];
    expect(first[0]).toBe(`${ORIGIN}${LESSON}`);
    expect(first[1]).toMatchObject({ credentials: "omit", cache: "no-store", redirect: "error" });
    expect(first[1]).toMatchObject({ headers: { Accept: "text/html" } });
    for (const call of fetch.mock.calls.slice(1)) expect(call[1]).toMatchObject({ credentials: "omit" });
    const pages = await caches.open(constants.PAGES);
    const saved = (await pages.match(`${ORIGIN}${LESSON}`))!;
    expect(saved.headers.get("x-pylabs-saved-at")).toBe(String(now));
    expect(saved.headers.get("content-security-policy")).toBe("script-src 'nonce-n'");
    expect(decodeURIComponent(saved.headers.get("x-pylabs-title")!)).toBe("Input and output | PyLabs");
    expect([...(await caches.open(constants.ASSETS)).entries.keys()]).toEqual([
      `${ORIGIN}/_next/static/chunks/main-abc.js`, `${ORIGIN}/_next/static/css/app-1.css`,
    ]);
    fetch.mockClear();
    expect(await api.saveLesson(LESSON, now + DAY - 1)).toBe("fresh");
    expect(fetch).not.toHaveBeenCalled();
    expect(await api.saveLesson(LESSON, now + DAY)).toBe("saved");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("never saves a redirect, an error, a non-HTML answer or a page from another kind of response", async () => {
    for (const response of [
      page(html("x"), { redirected: true }), page(html("x"), { status: 404 }),
      page("{}", { contentType: "application/json" }), page(html("x"), { type: "opaque" }),
    ]) {
      const { api, constants, caches } = load(async () => response);
      expect(await api.saveLesson(LESSON, 1)).toBe("skipped");
      expect((await caches.open(constants.PAGES)).entries.size).toBe(0);
    }
    const { api, fetch } = load(async () => page(html("x")));
    expect(await api.saveLesson("/api/files/1")).toBe("rejected");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps at most 40 lessons and runs at most 10 saves a minute", async () => {
    const { api, constants, caches } = load(async () => page("<title>t</title>"));
    let now = 5_000_000;
    for (let index = 0; index < 45; index += 1) {
      now += 61_000;
      expect(await api.saveLesson(`/courses/c/m/lesson-${index}`, now)).toBe("saved");
    }
    const keys = [...(await caches.open(constants.PAGES)).entries.keys()];
    expect(keys).toHaveLength(constants.MAX_PAGES);
    expect(keys[0]).toBe(`${ORIGIN}/courses/c/m/lesson-5`);
    now += 61_000;
    const results: string[] = [];
    for (let index = 0; index < 11; index += 1) results.push(await api.saveLesson(`/courses/c/n/l-${index}`, now));
    expect(results.filter((value) => value === "saved")).toHaveLength(10);
    expect(results[10]).toBe("busy");
  });

  it("serves the network page online without storing it, and the saved guest copy offline", async () => {
    let online = true;
    const { api, constants, caches, handlers } = load(async (input, init) => {
      if (!online) throw new TypeError("offline");
      if (String(input).includes("/_next/")) return asset();
      // The guest copy is fetched without cookies; the navigation carries the learner's session.
      return init?.credentials === "omit" ? page(html("Input and output | PyLabs")) : page("<title>Signed in as Rahim</title>");
    });
    const visit = fetchEvent(`${ORIGIN}${LESSON}`);
    handlers.get("fetch")!(visit.event);
    expect(await (await visit.responded()!).text()).toContain("Signed in as Rahim");
    expect((await caches.open(constants.PAGES)).entries.size).toBe(0);

    expect(await api.saveLesson(LESSON, 10)).toBe("saved");
    online = false;
    const offline = fetchEvent(`${ORIGIN}${LESSON}`);
    handlers.get("fetch")!(offline.event);
    const served = await offline.responded()!;
    expect(served.status).toBe(200);
    const body = await served.text();
    expect(body).toContain("<title>Input and output | PyLabs</title>");
    expect(body).not.toContain("Rahim");
  });

  it("shows an offline page listing saved lessons, escaped, under a closed policy", async () => {
    const { api, handlers, fetch } = load(async () => page(html("Lists &lt;b&gt; | PyLabs")));
    await api.saveLesson(LESSON, 10);
    fetch.mockImplementation(async () => { throw new TypeError("offline"); });
    const missing = fetchEvent(`${ORIGIN}/courses/python-foundations/basics/never-opened`);
    handlers.get("fetch")!(missing.event);
    const response = await missing.responded()!;
    expect(response.status).toBe(503);
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
    const body = await response.text();
    expect(body).toContain(`<a href="${LESSON}">Lists &lt;b&gt; | PyLabs</a>`);
    expect(api.offlinePage([]).status).toBe(503);
  });

  it("does not intercept API calls, writes, RSC requests or other origins", () => {
    const { handlers } = load(async () => page(""));
    for (const [url, init] of [
      [`${ORIGIN}/api/files/1`, { mode: "cors" }],
      [`${ORIGIN}${LESSON}`, { method: "POST" }],
      [`${ORIGIN}${LESSON}?_rsc=abc`, { mode: "cors" }],
      ["https://runner.example/pyodide/v314.0.5/pyodide.asm.wasm", { mode: "cors" }],
      [`${ORIGIN}/_next/static/chunks/a.js?dpl=1`, { mode: "no-cors" }],
    ] as const) {
      const event = fetchEvent(url, init);
      handlers.get("fetch")!(event.event);
      expect(event.responded()).toBeUndefined();
    }
  });

  it("serves static files cache-first and stores what lesson pages load", async () => {
    const { handlers, caches, constants, fetch } = load(async () => asset("chunk"));
    const first = fetchEvent(`${ORIGIN}/_next/static/chunks/a.js`, { mode: "no-cors" });
    handlers.get("fetch")!(first.event);
    expect(await (await first.responded()!).text()).toBe("chunk");
    await Promise.all(first.waits);
    expect((await caches.open(constants.ASSETS)).entries.has(`${ORIGIN}/_next/static/chunks/a.js`)).toBe(true);
    fetch.mockImplementation(async () => { throw new TypeError("offline"); });
    const second = fetchEvent(`${ORIGIN}/_next/static/chunks/a.js`, { mode: "no-cors" });
    handlers.get("fetch")!(second.event);
    expect(await (await second.responded()!).text()).toBe("chunk");
  });

  it("saves only on a valid save-lesson message", async () => {
    const { handlers, fetch } = load(async () => page(html("x")));
    for (const data of [null, { type: "other", path: LESSON }, { type: "save-lesson", path: "https://evil.example/x" }, { type: "save-lesson", path: "/api/x" }]) {
      const waits: Promise<unknown>[] = [];
      handlers.get("message")!({ data, waitUntil: (value: Promise<unknown>) => waits.push(value) });
      expect(waits).toHaveLength(0);
    }
    const waits: Promise<unknown>[] = [];
    handlers.get("message")!({ data: { type: "save-lesson", path: LESSON }, waitUntil: (value: Promise<unknown>) => waits.push(value) });
    expect(await waits[0]).toBe("saved");
    expect(fetch.mock.calls[0][0]).toBe(`${ORIGIN}${LESSON}`);
  });

  it("deletes caches from older versions on activate, enables preload and takes control", async () => {
    const { handlers, caches, constants, self } = load(async () => page(""));
    await caches.open("pylabs-offline-pages-v0");
    await caches.open("someone-else");
    await caches.open(constants.PAGES);
    const waits: Promise<unknown>[] = [];
    handlers.get("activate")!({ waitUntil: (value: Promise<unknown>) => waits.push(value) });
    await Promise.all(waits);
    expect(await caches.keys()).toEqual(["someone-else", constants.PAGES]);
    expect(self.registration.navigationPreload.enable).toHaveBeenCalled();
    expect(self.clients.claim).toHaveBeenCalled();
  });
});
