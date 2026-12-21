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
 * A third tier, built pages (added 2026-12-13): the deploy renders every
 * public page in the sitemap once on the deploying computer and ships each
 * one as a static asset under /__guest-prerender/. A signed-out visitor with
 * default settings then gets that copy with a fresh nonce, so even the first
 * visit after a deploy, in any data centre, skips the Next render. The copy
 * belongs to the same deploy as the code, so it never points at another
 * build's scripts. Visitors cannot fetch the files themselves.
 *
 * Import-safe from custom-worker.mjs: no "server-only", no Next imports.
 */
import { clampFontScale, DEFAULT_FONT_SCALE } from "./font-size";

/** Exact paths, and every path under them, that render the same for any signed-out visitor. */
export const GUEST_CACHE_PREFIXES = [
  "/about",
  "/contact",
  "/teachers",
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
  // The Playground opened on a cheat sheet row or a starter template (one page per id, built at deploy).
  "/playground": ["snippet", "template"],
};

/**
 * Query keys a path accepts but does not render from: the stored page is the
 * same with or without them, so they are left out of the key. Sign-in pages
 * carry `next` (where to go after signing in); the form reads it from the
 * address in the browser (src/components/auth-form.tsx), so crawlers following
 * every "Sign in to save" link share one built page (CPU limit work, 2026-12-21).
 */
export const GUEST_CACHE_IGNORED_QUERY_KEYS: Readonly<Record<string, readonly string[]>> = {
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

function keysFor(table: Readonly<Record<string, readonly string[]>>, pathname: string): readonly string[] {
  const prefix = Object.keys(table).find(item => pathname === item || pathname.startsWith(`${item}/`));
  return prefix ? table[prefix] : [];
}

/**
 * The query part of the key: "" for none (or only ignored keys), the allowed
 * keys sorted for an allowed query, or null when the query must render normally.
 */
export function guestCacheQuery(url: URL): string | null {
  if (!url.search) return "";
  const allowed = keysFor(GUEST_CACHE_QUERY_KEYS, url.pathname);
  const ignored = keysFor(GUEST_CACHE_IGNORED_QUERY_KEYS, url.pathname);
  const seen = new Set<string>();
  const pairs: Array<[string, string]> = [];
  for (const [name, value] of url.searchParams) {
    if ((!allowed.includes(name) && !ignored.includes(name)) || seen.has(name) || value.length > GUEST_CACHE_MAX_QUERY_VALUE) return null;
    seen.add(name);
    if (allowed.includes(name)) pairs.push([name, value]);
  }
  if (!pairs.length) return "";
  pairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `?${new URLSearchParams(pairs).toString()}`;
}

/**
 * Whether a request takes an HTML page. Browsers ask for text/html; crawlers,
 * link previews and scripts mostly accept any type or send no Accept at all,
 * and Next answers every one of them with the same HTML. Turning those away sent each
 * crawler hit through a full render (55% of the over-limit CPU in the week to
 * 2026-12-21, docs/PUBLIC_PAGE_CACHING.md). An Accept that names other types only
 * (application/json, text/css) still renders normally.
 */
export function acceptsHtml(accept: string | null): boolean {
  if (accept === null || accept.trim() === "") return true;
  return accept.includes("text/html") || accept.includes("*/*");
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
  const found = cacheKeyFor(request, false);
  return found && !found.signedIn ? found.key : null;
}

/**
 * Signed-in shell (added 2026-12-13 after the CPU limit errors, see
 * docs/PUBLIC_PAGE_CACHING.md): reading pages whose text is the same for
 * everyone. A signed-in learner gets the stored signed-out copy of the page
 * at once, with a short-lived pylabs_shell cookie, and the browser then asks
 * Next for the page's signed-in data with one client refresh (src/components/
 * signed-in-shell.tsx). That refresh renders no HTML, so the CPU of a signed-in
 * visit drops to the cheap client-navigation cost. Only these paths: their
 * signed-in parts are the header, progress ticks and the completion button.
 * Home, labs, quizzes, the playground and every account page keep rendering
 * in full, because their signed-in content differs more.
 */
export const SIGNED_IN_SHELL_PREFIXES = [
  "/about",
  "/teachers",
  "/courses",
  "/cheatsheets",
  "/reference",
  "/guide",
  "/privacy",
  "/terms",
  "/interview-questions",
] as const;

/** The production and development names of the sign-in cookie (src/lib/session-cookie.ts). */
const SESSION_COOKIES = new Set(["__Host-MahadiLabs_session", "MahadiLabs_session"]);

/** Whether a request carries a sign-in cookie, under either of its names. */
export function hasSessionCookie(request: Request): boolean {
  return parseCookieHeader(request.headers.get("cookie")).some(([name, value]) => SESSION_COOKIES.has(name) && value !== "");
}
/** Set by the Worker on a shell response; the browser deletes it when it starts the refresh. */
export const SHELL_COOKIE = "pylabs_shell";
/** Cookies that ride along with a session and say nothing about the page. */
const SESSION_SIDE_COOKIES = new Set(["pylabs_session_renewed", SHELL_COOKIE]);
/** How long the shell cookie lives: long enough for a slow page to start its scripts. */
export const SHELL_COOKIE_MAX_AGE_SECONDS = 60;

export function isSignedInShellPath(pathname: string): boolean {
  return SIGNED_IN_SHELL_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** The signed-out page's key for a signed-in request to a shell path, or null. */
export function signedInShellKey(request: Request): string | null {
  const found = cacheKeyFor(request, true);
  if (!found?.signedIn) return null;
  return isSignedInShellPath(new URL(request.url).pathname) ? found.key : null;
}

function cacheKeyFor(request: Request, allowSession: boolean): { key: string; signedIn: boolean } | null {
  // HEAD (crawlers checking a link) gets a stored page's headers; the shell stays GET only.
  if (request.method !== "GET" && (allowSession || request.method !== "HEAD")) return null;
  const url = new URL(request.url);
  if (!isGuestCachePath(url.pathname)) return null;
  const query = guestCacheQuery(url);
  if (query === null) return null;
  if (NEXT_REQUEST_HEADERS.some(name => request.headers.has(name))) return null;
  if (request.headers.has("authorization")) return null;
  if (!acceptsHtml(request.headers.get("accept"))) return null;
  let theme = "dark";
  let motion = "on";
  let scale = DEFAULT_FONT_SCALE;
  let signedIn = false;
  for (const [name, value] of parseCookieHeader(request.headers.get("cookie"))) {
    if (IGNORED_COOKIES.has(name)) continue;
    if (allowSession && SESSION_COOKIES.has(name) && value) {
      signedIn = true;
      continue;
    }
    if (allowSession && SESSION_SIDE_COOKIES.has(name)) continue;
    if (!RENDER_COOKIES.has(name)) return null;
    if (name === "MahadiLabs_theme") theme = value === "light" ? "light" : "dark";
    else if (name === "pylabs_motion") motion = value === "off" ? "off" : "on";
    else scale = clampFontScale(Number.parseFloat(value));
  }
  return { key: `${url.origin}${url.pathname}${query}|t=${theme}|m=${motion}|s=${scale.toFixed(2)}`, signedIn };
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
export function responseFromStored(page: StoredPage, nonce = freshNonce(), requestId = crypto.randomUUID(), tier: "hit" | "edge" | "build" | "shell" = "hit"): Response {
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

/** Where the built pages live among the static assets. The Worker runs first on this path and answers 404 to visitors. */
export const GUEST_PRERENDER_PREFIX = "/__guest-prerender/";
/** Format of a built page file: gzip of one JSON line of metadata, then the HTML. */
export const GUEST_PRERENDER_FORMAT = 1;

/** The asset path of a page's built copy: a hash of the path, so no path can reach outside the folder. Same as script/prerender-guest-pages.mjs. */
export async function prerenderAssetPath(pathname: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pathname)));
  const hex = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
  return `${GUEST_PRERENDER_PREFIX}${hex.slice(0, 40)}.page.gz`;
}

/**
 * The path (with its allowed query, as the key holds it) whose built copy may
 * answer this key, or null. Only the app's own origin and the default theme,
 * motion and text size: a built page is rendered once, with no cookies. Since
 * 2026-12-21 the deploy also builds the allowed query views its pages link to
 * (Playground snippets and templates, `?kind=`, `?deck=`), named by path and query.
 */
export function prerenderPathForKey(key: string, appOrigin: string): string | null {
  const suffix = `|t=dark|m=on|s=${DEFAULT_FONT_SCALE.toFixed(2)}`;
  if (!key.startsWith(appOrigin) || !key.endsWith(suffix)) return null;
  const path = key.slice(appOrigin.length, key.length - suffix.length);
  if (!path.startsWith("/") || path.includes("|") || path.includes("#")) return null;
  return path;
}

/**
 * The name a built page is filed under for a URL, or null when the guest store
 * would never answer it: the path and its allowed query, exactly as
 * prerenderPathForKey reads it back from a key. Used by the deploy script, so
 * the two sides cannot disagree.
 */
export function prerenderPathForUrl(url: URL): string | null {
  if (!isGuestCachePath(url.pathname)) return null;
  const query = guestCacheQuery(url);
  return query === null ? null : `${url.pathname}${query}`;
}

/**
 * A built page file read back, or null unless it is in this format, from this
 * UTC year (the footer prints the year), and carries its nonce in the body and
 * in its own policy.
 */
export function parsePrerendered(text: string, now: number, ttlMs = GUEST_CACHE_TTL_MS): StoredPage | null {
  const end = text.indexOf("\n");
  if (end < 1) return null;
  let meta: { format?: unknown; nonce?: unknown; year?: unknown; headers?: unknown };
  try {
    meta = JSON.parse(text.slice(0, end));
  } catch {
    return null;
  }
  if (meta.format !== GUEST_PRERENDER_FORMAT || typeof meta.nonce !== "string" || meta.nonce.length < 16) return null;
  if (meta.year !== new Date(now).getUTCFullYear() || !Array.isArray(meta.headers)) return null;
  const headers = new Headers();
  for (const pair of meta.headers) {
    if (!Array.isArray(pair) || typeof pair[0] !== "string" || typeof pair[1] !== "string") return null;
    if (KEPT_HEADERS.has(pair[0].toLowerCase())) headers.append(pair[0], pair[1]);
  }
  if (nonceFromPolicy(headers.get("content-security-policy")) !== meta.nonce) return null;
  const body = text.slice(end + 1);
  if (!body.includes(meta.nonce)) return null;
  const kept: Array<[string, string]> = [];
  headers.forEach((value, name) => kept.push([name, value]));
  return { body, headers: kept, nonce: meta.nonce, expires: now + ttlMs };
}

/** The part of the static assets binding this module uses (env.ASSETS in the Worker). */
export interface AssetFetcher {
  fetch(request: Request): Promise<Response>;
}

/** The built-pages tier: the app's own origin and a way to read a built page's file. */
export interface BuiltTier {
  appOrigin: string;
  load(pathname: string): Promise<string | null>;
}

/** Reads and unzips a built page's file from the static assets, or null when the deploy has none for it. */
export function assetBuiltTier(assets: AssetFetcher, appUrl: string): BuiltTier {
  const appOrigin = new URL(appUrl).origin;
  return {
    appOrigin,
    async load(pathname) {
      const response = await assets.fetch(new Request(new URL(await prerenderAssetPath(pathname), appOrigin)));
      if (!response.ok || !response.body) {
        await response.body?.cancel();
        return null;
      }
      return await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).text();
    },
  };
}

async function readBuilt(built: BuiltTier, key: string, now: number): Promise<StoredPage | null> {
  const pathname = prerenderPathForKey(key, built.appOrigin);
  if (!pathname) return null;
  try {
    const text = await built.load(pathname);
    return text ? parsePrerendered(text, now) : null;
  } catch {
    return null;
  }
}

/**
 * Serve from memory, then from the built pages, then from the shared cache, or render and keep the result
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
  built?: BuiltTier,
): Promise<Response> {
  const key = guestCacheKey(request);
  if (!key) {
    const shellKey = signedInShellKey(request);
    if (!shellKey) return await render();
    // Only an already stored signed-out copy: a miss renders the signed-in page in full and keeps nothing.
    const page = await storedPage(store, shellKey, now, shared, built);
    return page ? shellResponse(page) : await render();
  }
  // A HEAD answer is the stored page's headers alone, as Next sends for HEAD.
  const answer = (response: Response) => request.method === "HEAD" ? new Response(null, { status: response.status, headers: response.headers }) : response;
  const stored = store.get(key, now);
  if (stored) return answer(responseFromStored(stored));
  if (built) {
    const fromBuild = await readBuilt(built, key, now);
    if (fromBuild) {
      if (fromBuild.body.length <= GUEST_CACHE_MAX_BYTES) store.set(key, fromBuild);
      return answer(responseFromStored(fromBuild, undefined, undefined, "build"));
    }
  }
  if (shared) {
    const fromEdge = await readShared(shared, key, now);
    if (fromEdge) {
      store.set(key, fromEdge);
      return answer(responseFromStored(fromEdge, undefined, undefined, "edge"));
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

/** The stored signed-out copy of a page from memory, the build or the shared cache, without rendering. */
async function storedPage(store: GuestPageStore, key: string, now: number, shared?: SharedTier, built?: BuiltTier): Promise<StoredPage | null> {
  const stored = store.get(key, now);
  if (stored) return stored;
  if (built) {
    const fromBuild = await readBuilt(built, key, now);
    if (fromBuild) {
      if (fromBuild.body.length <= GUEST_CACHE_MAX_BYTES) store.set(key, fromBuild);
      return fromBuild;
    }
  }
  if (shared) {
    const fromEdge = await readShared(shared, key, now);
    if (fromEdge) {
      store.set(key, fromEdge);
      return fromEdge;
    }
  }
  return null;
}

/** A signed-out copy for a signed-in learner, marked so the browser fetches the signed-in parts once. */
export function shellResponse(page: StoredPage, nonce?: string, requestId?: string): Response {
  const response = responseFromStored(page, nonce, requestId, "shell");
  response.headers.append("set-cookie", `${SHELL_COOKIE}=1; Path=/; Max-Age=${SHELL_COOKIE_MAX_AGE_SECONDS}; Secure; SameSite=Lax`);
  return response;
}
