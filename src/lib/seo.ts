/**
 * Small SEO helpers shared by the middleware and the canonical-URL island.
 *
 * Dependency-free on purpose: this module runs in Edge middleware as well as
 * in the browser, so it must not import Node APIs or server-only code.
 */

/** Fallback origin when the configured app URL is unavailable (tests). */
export const FALLBACK_APP_URL = "https://mahadi.net";

/**
 * Builds the canonical URL for an in-app path: strips querystrings/hashes and
 * trailing slashes so crawlers see one stable address per page.
 */
export function canonicalUrl(
  pathname: string,
  base: string = process.env.NEXT_PUBLIC_APP_URL || FALLBACK_APP_URL,
): string {
  const path = pathname.split(/[?#]/)[0] || "/";
  const withLeading = path.startsWith("/") ? path : `/${path}`;
  const clean = withLeading.length > 1 ? withLeading.replace(/\/+$/, "") : withLeading;
  return `${base.replace(/\/+$/, "")}${clean}`;
}

/**
 * First path segments that must never appear in search results: signed-in
 * tools, account/admin surfaces and thin interactive runners. Public learning
 * content (course, lessons, reference, docs, leaderboard) stays indexable.
 */
export const NOINDEX_PATH_PREFIXES = [
  "/admin",
  "/dashboard",
  "/account",
  "/files",
  "/notifications",
  "/notes",
  "/bookmarks",
  "/saved",
  "/search",
  "/certificate",
  "/signin",
  "/signup",
  "/forgot",
  "/quiz",
  "/exam",
  "/review",
  "/playground",
] as const;

/** True when the path itself or anything beneath it is non-indexable. */
export function isNoIndexPath(pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0] || "/";
  return NOINDEX_PATH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}
