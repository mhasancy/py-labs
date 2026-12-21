/**
 * Public JSON the Worker answers without starting Next. Today that is the
 * Playground's "Made by learners" list (src/app/api/gallery/route.ts), which
 * the deploy-time copies of the Playground load in the browser.
 *
 * A signed-out answer is kept for EDGE_JSON_TTL_SECONDS: first in the isolate's
 * memory, then in the location's shared cache (the Workers Cache API, keyed on
 * the Worker version like the guest page store in guest-html-cache.ts). So most
 * loads cost well under a millisecond of CPU instead of a Next start, which on a
 * fresh isolate is 100 to 450 ms against the free plan's 10 ms (CPU limit work,
 * 2026-12-21). The age travels with the shared copy, so no answer is older than
 * the TTL in all: a revoked, erased or quarantined program leaves the guests'
 * list within 5 minutes. A signed-in request always reaches Next, so an
 * administrator who has just approved a program sees it at once.
 *
 * Import-safe from custom-worker.mjs: no "server-only", no Next imports.
 */
import { hasSessionCookie, type SharedTier } from "./guest-html-cache";

/** The JSON routes the Worker may keep: the same answer for every signed-out visitor. */
export const EDGE_JSON_PATHS: ReadonlySet<string> = new Set(["/api/gallery"]);
export const EDGE_JSON_TTL_SECONDS = 300;
const AT_HEADER = "x-edge-json-at";

export type EdgeJsonEntry = { body: string; contentType: string; at: number };

/** The isolate's own copies, one per path. */
export class EdgeJsonStore {
  private readonly entries = new Map<string, EdgeJsonEntry>();
  get(key: string, now: number): EdgeJsonEntry | undefined {
    const entry = this.entries.get(key);
    if (entry && now - entry.at < EDGE_JSON_TTL_SECONDS * 1000) return entry;
    this.entries.delete(key);
    return undefined;
  }
  set(key: string, entry: EdgeJsonEntry): void {
    this.entries.set(key, entry);
  }
}

/** The key for a request the store may answer, or null: GET, a kept path, no query and no sign-in cookie. */
export function edgeJsonKey(request: Request): string | null {
  if (request.method !== "GET") return null;
  const url = new URL(request.url);
  if (!EDGE_JSON_PATHS.has(url.pathname) || url.search) return null;
  if (hasSessionCookie(request)) return null;
  return `${url.origin}${url.pathname}`;
}

/** The shared cache's own address for a key: a path the app never serves, with the Worker version in it. */
export function edgeJsonCacheRequest(key: string, version: string): Request {
  return new Request(`${new URL(key).origin}/__edge-json-cache/${encodeURIComponent(version)}?k=${encodeURIComponent(key)}`);
}

/** What a visitor gets: the kept body, never cached by the browser. */
function answer(entry: EdgeJsonEntry, tier: "hit" | "edge" | "miss"): Response {
  return new Response(entry.body, {
    status: 200,
    headers: {
      "content-type": entry.contentType,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex, nofollow",
      "x-guest-cache": tier,
    },
  });
}

async function readShared(shared: SharedTier, key: string, now: number): Promise<EdgeJsonEntry | null> {
  try {
    const found = await shared.cache.match(edgeJsonCacheRequest(key, shared.version));
    if (!found || found.status !== 200) return null;
    const at = Number(found.headers.get(AT_HEADER));
    if (!Number.isFinite(at) || at > now || now - at >= EDGE_JSON_TTL_SECONDS * 1000) {
      // Not awaited: the copy is dropped either way, and a tee'd body's cancel waits on its twin.
      void found.body?.cancel().catch(() => undefined);
      return null;
    }
    return { body: await found.text(), contentType: found.headers.get("content-type") ?? "application/json", at };
  } catch {
    return null;
  }
}

/**
 * Serve from memory, then the shared cache, or let Next answer and keep a clean
 * 200 JSON answer (no cookie set) in both. Anything else passes straight through.
 */
export async function serveEdgeJson(
  request: Request,
  store: EdgeJsonStore,
  render: () => Promise<Response>,
  waitUntil: (promise: Promise<unknown>) => void,
  now = Date.now(),
  shared?: SharedTier,
): Promise<Response> {
  const key = edgeJsonKey(request);
  if (!key) return await render();
  const kept = store.get(key, now);
  if (kept) return answer(kept, "hit");
  if (shared) {
    const fromEdge = await readShared(shared, key, now);
    if (fromEdge) {
      store.set(key, fromEdge);
      return answer(fromEdge, "edge");
    }
  }
  const response = await render();
  const contentType = response.headers.get("content-type") ?? "";
  if (response.status !== 200 || !contentType.startsWith("application/json") || response.headers.has("set-cookie")) return response;
  const entry: EdgeJsonEntry = { body: await response.text(), contentType, at: now };
  store.set(key, entry);
  if (shared) {
    const copy = new Response(entry.body, {
      headers: { "content-type": contentType, "cache-control": `public, max-age=${EDGE_JSON_TTL_SECONDS}`, [AT_HEADER]: String(now) },
    });
    waitUntil(shared.cache.put(edgeJsonCacheRequest(key, shared.version), copy).catch(() => undefined));
  }
  return answer(entry, "miss");
}
