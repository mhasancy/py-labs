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
 * tools, account/admin surfaces, learner names (leaderboard) and unlisted
 * code. Public learning content (course, lessons, reference, guide) and the
 * blank Playground stay indexable. Quizzes are indexable (a lesson quiz answers
 * "<topic> quiz"; its answer key never reaches the page); exams are not.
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
  // Learner display names and XP; a page of names is no answer to a search.
  "/leaderboard",
] as const;

/**
 * Pages that are indexable only as a bare path. The blank Playground answers
 * "online Python compiler"; the same page opened with a saved file, a cheat
 * sheet snippet or a public code link (?fileId, ?snippet, ?link) shows one
 * learner's code and must stay out of results.
 */
export const NOINDEX_WITH_QUERY = ["/playground"] as const;

/**
 * Graded exams under /quizzes: a module exam, a course final and the placement
 * exam. They count toward certificates, so they stay out of results; the
 * course, module and lesson quiz pages beside them are indexable.
 */
const QUIZZES_HUB = "/quizzes";
const NOINDEX_EXAM_SEGMENTS = new Set(["exam", "final-exam", "placement-exam"]);

/** True when the path itself or anything beneath it is non-indexable. */
export function isNoIndexPath(pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0] || "/";
  if (path.startsWith(`${QUIZZES_HUB}/`)) {
    const segments = path.slice(QUIZZES_HUB.length + 1).split("/");
    if (segments.some((segment) => NOINDEX_EXAM_SEGMENTS.has(segment))) return true;
  }
  return NOINDEX_PATH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

/**
 * The full check for a request: the path rules above, plus a querystring on a
 * page that is indexable only bare. The middleware's X-Robots-Tag and a page's
 * own robots metadata both use this, so the two signals never disagree.
 */
export function isNoIndexUrl(pathname: string, search = ""): boolean {
  if (isNoIndexPath(pathname)) return true;
  const path = pathname.split(/[?#]/)[0] || "/";
  const query = search || (pathname.includes("?") ? pathname.slice(pathname.indexOf("?")) : "");
  const hasQuery = query.replace(/^\?/, "").length > 0;
  return hasQuery && (NOINDEX_WITH_QUERY as readonly string[]).includes(path);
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
