/**
 * Keep the HTML of public pages that a signed-out visitor gets, so a repeat
 * visit skips the Next render. Tried on staging first, then turned on for
 * production with the owner's yes (2026-12-12). See docs/PUBLIC_PAGE_CACHING.md.
 *
 * Why a nonce rewrite: every page carries a per-request CSP nonce. A stored page
 * keeps the nonce it was rendered with, and every hit swaps it for a fresh one in
 * both the body and the Content-Security-Policy header, so no two visitors ever
 * share a nonce. Only a page whose stored nonce is found in the body is kept.
 *
 * Two tiers. Memory first: it lives in the isolate, is lost on every deploy and
 * is capped in entries and size. Then Cloudflare's shared cache (the Workers
 * Cache API, caches.default), so a page rendered once in a data centre serves
 * every isolate there, not only the one that rendered it (added 2026-12-13
 * after the CPU limit errors, see docs/PUBLIC_PAGE_CACHING.md). The shared
 * key carries the Worker version id, so a deploy never serves a page that
 * points at an older build's scripts. The Cache API does nothing on
 * *.workers.dev, so staging there still runs on memory alone.
 *
 * Import-safe from custom-worker.mjs: no "server-only", no Next imports.
 */
import { clampFontScale, DEFAULT_FONT_SCALE } from "./font-size";

/** Exact paths, and every path under them, that render the same for any signed-out visitor. */
export const GUEST_CACHE_PREFIXES = [
  "/about",
  "/courses",
  "/cheatsheets",
  "/reference",
  "/guide",
  "/privacy",
  "/terms",
  "/interview-questions",
  "/labs",
  "/playground",
  "/projects",
  "/quizzes",
  "/flashcards",
  "/search",
  "/signin",
  "/signup",
] as const;

/**
 * The only query keys a stored page may vary on, per path and every path under
 * it. Any other key, a repeated key or a long value means a normal render.
 * /leaderboard stays out: a board must never outlive a rename or an erasure.
 */
export const GUEST_CACHE_QUERY_KEYS: Readonly<Record<string, readonly string[]>> = {
  "/labs": ["kind"],
  "/quizzes": ["kind"],
  "/flashcards": ["deck"],
  "/search": ["q"],
  "/signin": ["next"],
  "/signup": ["next"],
};
export const GUEST_CACHE_MAX_QUERY_VALUE = 120;

/** Cookies that change the render; they become part of the key. */
const RENDER_COOKIES = new Set(["MahadiLabs_theme", "pylabs_motion", "pylabs_font_scale"]);
/** Cloudflare's own bot cookies: never read by the app. */
const IGNORED_COOKIES = new Set(["__cf_bm", "cf_clearance", "_cfuvid"]);
/** Next client-navigation and action headers: those responses are not documents. */
const NEXT_REQUEST_HEADERS = ["rsc", "next-router-state-tree", "next-router-prefetch", "next-router-segment-prefetch", "next-action", "next-url"];

export const GUEST_CACHE_TTL_MS = 300_000;
/** How long the shared cache keeps a page. A deploy changes the key, so this only bounds data-driven text such as the weekly count. */
export const GUEST_EDGE_TTL_SECONDS = 1_800;
export const GUEST_CACHE_MAX_ENTRIES = 48;
export const GUEST_CACHE_MAX_BYTES = 600_000;
const NONCE_PATTERN = /'nonce-([A-Za-z0-9+/=]{16,})'/;

/** Production's own host, where the owner said yes after the staging numbers (2026-12-12). */
const PRODUCTION_HOSTS = new Set(["pylabs.mahadi.net"]);

/** On for the staging host and for production. Local development (http) stays off. */
export function guestCacheEnabled(appUrl: string | undefined): boolean {
  if (!appUrl) return false;
  try {
    const url = new URL(appUrl);
    return url.protocol === "https:" && (url.hostname.endsWith(".workers.dev") || PRODUCTION_HOSTS.has(url.hostname));
  } catch {
    return false;
  }
}

export function isGuestCachePath(pathname: string): boolean {
  if (pathname === "/") return true;
  return GUEST_CACHE_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * The query part of the key: "" for none, the allowed keys sorted for an
 * allowed query, or null when the query must render normally.
 */
export function guestCacheQuery(url: URL): string | null {
  if (!url.search) return "";
  const prefix = Object.keys(GUEST_CACHE_QUERY_KEYS).find(item => url.pathname === item || url.pathname.startsWith(`${item}/`));
  const allowed = prefix ? GUEST_CACHE_QUERY_KEYS[prefix] : [];
  const pairs: Array<[string, string]> = [];
  for (const [name, value] of url.searchParams) {
    if (!allowed.includes(name) || pairs.some(([seen]) => seen === name) || value.length > GUEST_CACHE_MAX_QUERY_VALUE) return null;
    pairs.push([name, value]);
  }
  pairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `?${new URLSearchParams(pairs).toString()}`;
}

/** Cookie pairs in order; malformed pairs come back with an empty name so they block the cache. */
export function parseCookieHeader(header: string | null): Array<[string, string]> {
  if (!header) return [];
  return header.split(";").map(part => part.trim()).filter(Boolean).map(part => {
    const at = part.indexOf("=");
    return at < 1 ? ["", part] : [part.slice(0, at).trim(), part.slice(at + 1).trim()];
  });
}

/**
 * The key for a request that may use the store, or null when it must render
 * normally: anything but a plain GET for a public HTML page, a query string
 * with any key the path does not allow, any Next client request and any cookie the cache does not know (a session
 * cookie above all) all return null.
 */
export function guestCacheKey(request: Request): string | null {
  if (request.method !== "GET") return null;
  const url = new URL(request.url);
  if (!isGuestCachePath(url.pathname)) return null;
  const query = guestCacheQuery(url);
  if (query === null) return null;
  if (NEXT_REQUEST_HEADERS.some(name => request.headers.has(name))) return null;
  if (request.headers.has("authorization")) return null;
  const accept = request.headers.get("accept") ?? "";
  if (!accept.includes("text/html")) return null;
  let theme = "dark";
  let motion = "on";
  let scale = DEFAULT_FONT_SCALE;
  for (const [name, value] of parseCookieHeader(request.headers.get("cookie"))) {
    if (IGNORED_COOKIES.has(name)) continue;
    if (!RENDER_COOKIES.has(name)) return null;
    if (name === "MahadiLabs_theme") theme = value === "light" ? "light" : "dark";
    else if (name === "pylabs_motion") motion = value === "off" ? "off" : "on";
    else scale = clampFontScale(Number.parseFloat(value));
  }
  return `${url.origin}${url.pathname}${query}|t=${theme}|m=${motion}|s=${scale.toFixed(2)}`;
}

export interface StoredPage {
  body: string;
  headers: Array<[string, string]>;
  nonce: string;
  expires: number;
}

export function nonceFromPolicy(policy: string | null): string | null {
  return policy?.match(NONCE_PATTERN)?.[1] ?? null;
}

/** Headers a stored copy may keep; everything else (cookies, request id, lengths) is dropped. */
const KEPT_HEADERS = new Set(["content-type", "content-security-policy", "x-robots-tag", "link", "x-content-type-options", "referrer-policy", "permissions-policy", "strict-transport-security", "x-frame-options", "cross-origin-opener-policy", "cross-origin-resource-policy"]);

/** Whether a freshly rendered response may be kept at all. */
export function isStorableResponse(response: Response): boolean {
  if (response.status !== 200) return false;
  if (!(response.headers.get("content-type") ?? "").startsWith("text/html")) return false;
  if (response.headers.has("set-cookie")) return false;
  return nonceFromPolicy(response.headers.get("content-security-policy")) !== null;
}

/** The copy to keep, or null when the body does not carry the policy's nonce. */
export function toStoredPage(body: string, headers: Headers, now: number, ttlMs = GUEST_CACHE_TTL_MS): StoredPage | null {
  const nonce = nonceFromPolicy(headers.get("content-security-policy"));
  if (!nonce || !body.includes(nonce) || body.length > GUEST_CACHE_MAX_BYTES) return null;
  const kept: Array<[string, string]> = [];
  headers.forEach((value, name) => { if (KEPT_HEADERS.has(name.toLowerCase())) kept.push([name, value]); });
  return { body, headers: kept, nonce, expires: now + ttlMs };
}

/** Same shape as the middleware's nonce: 24 random bytes in base64. */
export function freshNonce(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))));
}

/** A response built from a stored copy, with a new nonce everywhere the old one stood. */
export function responseFromStored(page: StoredPage, nonce = freshNonce(), requestId = crypto.randomUUID(), tier: "hit" | "edge" = "hit"): Response {
  const headers = new Headers();
  for (const [name, value] of page.headers) headers.set(name, value.split(page.nonce).join(nonce));
  headers.set("cache-control", "private, no-store");
  headers.set("x-request-id", requestId);
  headers.set("x-guest-cache", tier);
  return new Response(page.body.split(page.nonce).join(nonce), { status: 200, headers });
}

/** A small isolate-local store with expiry and oldest-first eviction. */
export class GuestPageStore {
  private readonly pages = new Map<string, StoredPage>();
  private readonly maxEntries: number;
  constructor(maxEntries = GUEST_CACHE_MAX_ENTRIES) {
    this.maxEntries = maxEntries;
  }
  get(key: string, now: number): StoredPage | undefined {
    const page = this.pages.get(key);
    if (!page) return undefined;
    if (page.expires <= now) { this.pages.delete(key); return undefined; }
    return page;
  }
  set(key: string, page: StoredPage): void {
    this.pages.delete(key);
    this.pages.set(key, page);
    while (this.pages.size > this.maxEntries) {
      const oldest = this.pages.keys().next().value;
      if (oldest === undefined) break;
      this.pages.delete(oldest);
    }
  }
  get size(): number { return this.pages.size; }
}

/** The part of the Workers Cache API this module uses (caches.default in the Worker). */
export interface SharedPageCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

/** The shared tier and the Worker version that keys it. */
export interface SharedTier {
  cache: SharedPageCache;
  version: string;
}

const STORED_NONCE_HEADER = "x-guest-nonce";

/**
 * The shared cache's own request for a key: on the page's own origin, under a
 * path the app never serves, with the Worker version in it. Visitors never
 * reach this address: the Worker runs before the cache on this route.
 */
export function sharedCacheRequest(key: string, version: string): Request {
  const origin = new URL(key.slice(0, key.indexOf("|"))).origin;
  return new Request(`${origin}/__guest-page-cache/${encodeURIComponent(version)}?k=${encodeURIComponent(key)}`);
}

/** A stored page as the shared cache keeps it: the old nonce in a header of its own, public for the cache only. */
export function toSharedResponse(page: StoredPage, ttlSeconds = GUEST_EDGE_TTL_SECONDS): Response {
  const headers = new Headers(page.headers);
  headers.set(STORED_NONCE_HEADER, page.nonce);
  headers.set("cache-control", `public, max-age=${ttlSeconds}`);
  return new Response(page.body, { status: 200, headers });
}

/** Back from the shared cache: null unless it is a page this module stored, with its nonce in the body. */
export async function fromSharedResponse(response: Response, now: number, ttlMs = GUEST_CACHE_TTL_MS): Promise<StoredPage | null> {
  const nonce = response.headers.get(STORED_NONCE_HEADER);
  if (response.status !== 200 || !nonce) return null;
  const body = await response.text();
  if (!body.includes(nonce) || nonceFromPolicy(response.headers.get("content-security-policy")) !== nonce) return null;
  const kept: Array<[string, string]> = [];
  response.headers.forEach((value, name) => { if (KEPT_HEADERS.has(name.toLowerCase())) kept.push([name, value]); });
  return { body, headers: kept, nonce, expires: now + ttlMs };
}

async function readShared(shared: SharedTier, key: string, now: number): Promise<StoredPage | null> {
  try {
    const found = await shared.cache.match(sharedCacheRequest(key, shared.version));
    return found ? await fromSharedResponse(found, now) : null;
  } catch {
    return null;
  }
}

/**
 * Serve from memory, then from the shared cache, or render and keep the result
 * in both in the background. The visitor on a miss gets the render as it
 * streams; a second branch of the body is read for the stores, so the miss is
 * not slowed. Without a shared tier (local runs, a missing version id) this is
 * the memory store alone.
 */
export async function serveGuestPage(
  request: Request,
  store: GuestPageStore,
  render: () => Promise<Response>,
  waitUntil: (promise: Promise<unknown>) => void,
  now = Date.now(),
  shared?: SharedTier,
): Promise<Response> {
  const key = guestCacheKey(request);
  if (!key) return await render();
  const stored = store.get(key, now);
  if (stored) return responseFromStored(stored);
  if (shared) {
    const fromEdge = await readShared(shared, key, now);
    if (fromEdge) {
      store.set(key, fromEdge);
      return responseFromStored(fromEdge, undefined, undefined, "edge");
    }
  }
  const response = await render();
  if (!isStorableResponse(response) || !response.body) return response;
  const [forVisitor, forStore] = response.body.tee();
  const headers = new Headers(response.headers);
  waitUntil((async () => {
    const page = toStoredPage(await new Response(forStore).text(), headers, now);
    if (!page) return;
    store.set(key, page);
    if (shared) await shared.cache.put(sharedCacheRequest(key, shared.version), toSharedResponse(page));
  })().catch(() => undefined));
  const out = new Response(forVisitor, { status: response.status, statusText: response.statusText, headers });
  out.headers.set("x-guest-cache", "miss");
  return out;
}
