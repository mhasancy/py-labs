/**
 * Small SEO helpers shared by the middleware and the canonical-URL island.
 *
 * Dependency-free on purpose: this module runs in Edge middleware as well as
 * in the browser, so it must not import Node APIs or server-only code.
 */

/** Fallback origin when the configured app URL is unavailable (tests). */
export const FALLBACK_APP_URL = "https://pylabs.mahadi.net";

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
 * content (course, lessons, reference, guide, leaderboard) stays indexable.
 * The /quizzes hub is indexable; every quiz and exam beneath it is not.
 */
export const NOINDEX_PATH_PREFIXES = [
  "/admin",
  "/dashboard",
  "/account",
  "/files",
  "/notes",
  "/search",
  "/certificate",
  "/certificates",
  "/signin",
  "/signup",
  "/forgot",
  "/review",
  // Public code links (WI-19): unlisted student code, never in search results.
  "/p",
  "/playground",
] as const;

/** A hub that stays indexable while every page beneath it does not. */
const NOINDEX_BELOW_HUB = "/quizzes";

/** True when the path itself or anything beneath it is non-indexable. */
export function isNoIndexPath(pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0] || "/";
  if (path.startsWith(`${NOINDEX_BELOW_HUB}/`)) return true;
  return NOINDEX_PATH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

/**
 * Serializes structured data for an inline `<script type="application/ld+json">`.
 *
 * A script element ends at the first `</script>`, and breadcrumb labels can be
 * learner-controlled (admin learner pages use display names). Escaping `<`, `>`
 * and `&` as Unicode escapes keeps the JSON value identical while making any
 * markup inside it inert.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(
    /[<>&]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}
