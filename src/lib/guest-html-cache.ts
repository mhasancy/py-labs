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
 * Why memory: the Workers Cache API does nothing on *.workers.dev, where staging
 * runs, and memory is what the staging numbers measured, so production uses it too. The store lives in the isolate, is lost on every deploy (so a page never
 * points at an older build's scripts) and is capped in entries and size.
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
] as const;

/** Cookies that change the render; they become part of the key. */
const RENDER_COOKIES = new Set(["MahadiLabs_theme", "pylabs_motion", "pylabs_font_scale"]);
/** Cloudflare's own bot cookies: never read by the app. */
const IGNORED_COOKIES = new Set(["__cf_bm", "cf_clearance", "_cfuvid"]);
/** Next client-navigation and action headers: those responses are not documents. */
const NEXT_REQUEST_HEADERS = ["rsc", "next-router-state-tree", "next-router-prefetch", "next-router-segment-prefetch", "next-action", "next-url"];

export const GUEST_CACHE_TTL_MS = 300_000;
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
 * normally: anything but a plain GET for a public HTML page, any query string,
 * any Next client request and any cookie the cache does not know (a session
 * cookie above all) all return null.
 */
export function guestCacheKey(request: Request): string | null {
  if (request.method !== "GET") return null;
  const url = new URL(request.url);
  if (url.search || !isGuestCachePath(url.pathname)) return null;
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
  return `${url.origin}${url.pathname}|t=${theme}|m=${motion}|s=${scale.toFixed(2)}`;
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
export function responseFromStored(page: StoredPage, nonce = freshNonce(), requestId = crypto.randomUUID()): Response {
  const headers = new Headers();
  for (const [name, value] of page.headers) headers.set(name, value.split(page.nonce).join(nonce));
  headers.set("cache-control", "private, no-store");
  headers.set("x-request-id", requestId);
  headers.set("x-guest-cache", "hit");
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

/**
 * Serve from the store, or render and keep the result in the background. The
 * visitor on a miss gets the render as it streams; a second branch of the body
 * is read for the store, so the miss is not slowed.
 */
export async function serveGuestPage(
  request: Request,
  store: GuestPageStore,
  render: () => Promise<Response>,
  waitUntil: (promise: Promise<unknown>) => void,
  now = Date.now(),
): Promise<Response> {
  const key = guestCacheKey(request);
  if (!key) return await render();
  const stored = store.get(key, now);
  if (stored) return responseFromStored(stored);
  const response = await render();
  if (!isStorableResponse(response) || !response.body) return response;
  const [forVisitor, forStore] = response.body.tee();
  const headers = new Headers(response.headers);
  waitUntil((async () => {
    const page = toStoredPage(await new Response(forStore).text(), headers, now);
    if (page) store.set(key, page);
  })().catch(() => undefined));
  const out = new Response(forVisitor, { status: response.status, statusText: response.statusText, headers });
  out.headers.set("x-guest-cache", "miss");
  return out;
}
