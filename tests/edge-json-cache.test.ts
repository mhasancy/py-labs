import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vite-plus/test";
import { EDGE_JSON_PATHS, EDGE_JSON_TTL_SECONDS, EdgeJsonStore, edgeJsonCacheRequest, edgeJsonKey, serveEdgeJson } from "@/lib/edge-json-cache";
import type { SharedPageCache } from "@/lib/guest-html-cache";

const ORIGIN = "https://pylabs.mahadi.net";
const BODY = JSON.stringify({ items: [{ id: "A".repeat(22), title: "Spiral" }] });
const TTL_MS = EDGE_JSON_TTL_SECONDS * 1000;

const get = (path = "/api/gallery", init: RequestInit = {}) => new Request(`${ORIGIN}${path}`, init);
const fromNext = (body = BODY, init: ResponseInit = {}) => new Response(body, {
  status: 200,
  headers: { "content-type": "application/json", "x-request-id": "next-1", "content-security-policy": "default-src 'self'" },
  ...init,
});

/** A Cache API stand-in that keeps what it is given. */
function memoryCache(): SharedPageCache & { kept: Map<string, Response> } {
  const kept = new Map<string, Response>();
  return {
    kept,
    async match(request) { return kept.get(request.url)?.clone(); },
    async put(request, response) { kept.set(request.url, response.clone()); },
  };
}

describe("public JSON kept by the Worker", () => {
  it("keeps only the gallery list, for a signed-out GET with no query", () => {
    expect([...EDGE_JSON_PATHS]).toEqual(["/api/gallery"]);
    expect(edgeJsonKey(get())).toBe(`${ORIGIN}/api/gallery`);
    expect(edgeJsonKey(get("/api/gallery", { headers: { cookie: "MahadiLabs_theme=light; __cf_bm=x" } }))).toBe(`${ORIGIN}/api/gallery`);
    expect(edgeJsonKey(get("/api/gallery", { headers: { cookie: "__Host-MahadiLabs_session=abc" } }))).toBeNull();
    expect(edgeJsonKey(get("/api/gallery?x=1"))).toBeNull();
    expect(edgeJsonKey(get("/api/gallery", { method: "POST" }))).toBeNull();
    expect(edgeJsonKey(get("/api/health"))).toBeNull();
  });
  it("lets Next answer once, then answers from memory, never for the browser to keep", async () => {
    const store = new EdgeJsonStore();
    const render = vi.fn(async () => fromNext());
    const first = await serveEdgeJson(get(), store, render, () => undefined, 1_000);
    expect(first.headers.get("x-guest-cache")).toBe("miss");
    expect(first.headers.get("x-request-id")).toBeNull();
    expect(await first.text()).toBe(BODY);
    const second = await serveEdgeJson(get(), store, render, () => undefined, 1_000 + TTL_MS - 1);
    expect(second.headers.get("x-guest-cache")).toBe("hit");
    expect(second.headers.get("cache-control")).toBe("private, no-store");
    expect(second.headers.get("content-type")).toBe("application/json");
    expect(await second.text()).toBe(BODY);
    expect(render).toHaveBeenCalledTimes(1);
    await serveEdgeJson(get(), store, render, () => undefined, 1_000 + TTL_MS);
    expect(render).toHaveBeenCalledTimes(2);
  });
  it("shares a copy across isolates in a location, never older than the time to live in all", async () => {
    const cache = memoryCache();
    const pending: Promise<unknown>[] = [];
    await serveEdgeJson(get(), new EdgeJsonStore(), async () => fromNext(), promise => pending.push(promise), 10_000, { cache, version: "v1" });
    await Promise.all(pending);
    const stored = cache.kept.get(edgeJsonCacheRequest(`${ORIGIN}/api/gallery`, "v1").url);
    expect(stored?.headers.get("cache-control")).toBe(`public, max-age=${EDGE_JSON_TTL_SECONDS}`);
    const render = vi.fn(async () => fromNext());
    const other = new EdgeJsonStore();
    const fromEdge = await serveEdgeJson(get(), other, render, () => undefined, 10_000 + TTL_MS / 2, { cache, version: "v1" });
    expect(fromEdge.headers.get("x-guest-cache")).toBe("edge");
    expect(render).not.toHaveBeenCalled();
    // The memory copy keeps the shared copy's age, so it lapses when the shared one would.
    await serveEdgeJson(get(), other, render, () => undefined, 10_000 + TTL_MS, { cache, version: "v1" });
    expect(render).toHaveBeenCalledTimes(1);
    // A new deploy looks under its own version.
    await serveEdgeJson(get(), new EdgeJsonStore(), render, () => undefined, 10_000 + 1, { cache, version: "v2" });
    expect(render).toHaveBeenCalledTimes(2);
  });
  it("keeps nothing but a clean 200 JSON answer, and keeps nothing for a signed-in visitor", async () => {
    for (const response of [
      fromNext(JSON.stringify({ error: "unavailable" }), { status: 503 }),
      new Response("<html></html>", { status: 200, headers: { "content-type": "text/html" } }),
      new Response(BODY, { status: 200, headers: { "content-type": "application/json", "set-cookie": "a=b" } }),
    ]) {
      const store = new EdgeJsonStore();
      const render = vi.fn(async () => response.clone());
      const answered = await serveEdgeJson(get(), store, render, () => undefined, 1_000);
      expect(answered.headers.get("x-guest-cache")).toBeNull();
      await serveEdgeJson(get(), store, render, () => undefined, 2_000);
      expect(render).toHaveBeenCalledTimes(2);
    }
    const store = new EdgeJsonStore();
    const render = vi.fn(async () => fromNext());
    const signedIn = get("/api/gallery", { headers: { cookie: "__Host-MahadiLabs_session=abc" } });
    await serveEdgeJson(signedIn, store, render, () => undefined, 1_000);
    await serveEdgeJson(signedIn, store, render, () => undefined, 1_001);
    expect(render).toHaveBeenCalledTimes(2);
    await serveEdgeJson(get(), store, render, () => undefined, 1_002);
    expect(render).toHaveBeenCalledTimes(3);
  });
  it("renders as before when the shared cache fails", async () => {
    const broken: SharedPageCache = { match: async () => { throw new Error("cache down"); }, put: async () => { throw new Error("cache down"); } };
    const render = vi.fn(async () => fromNext());
    const answered = await serveEdgeJson(get(), new EdgeJsonStore(), render, promise => { void promise; }, 1_000, { cache: broken, version: "v1" });
    expect(answered.status).toBe(200);
    expect(render).toHaveBeenCalledTimes(1);
  });
  it("is answered in the Worker behind the guest store's switch, with the same version-keyed shared tier", () => {
    const worker = readFileSync("custom-worker.mjs", "utf8");
    const call = "if (EDGE_JSON_PATHS.has(pathname)) return await serveEdgeJson(request, edgeJson, () => renderApp(request, env, ctx), promise => ctx.waitUntil(promise), Date.now(), shared);";
    expect(worker).toContain(call);
    expect(worker.indexOf(call)).toBeGreaterThan(worker.indexOf("if (guestCacheEnabled(env.NEXT_PUBLIC_APP_URL)) {"));
    expect(worker.indexOf(call)).toBeLessThan(worker.indexOf("return await serveGuestPage("));
  });
});
