/**
 * The sign-in cookie's names and lifetimes. No imports, so the Edge middleware
 * can use it as well as the server.
 *
 * A learner session lasts 30 days from its last use (owner decision D6 in
 * docs/NAVIGATION_AND_CLEANUP_PLAN.md): the database row slides its expiry when
 * the session is used (src/db/queries/sessions.ts), and the middleware sends
 * the cookie again with a fresh 30-day lifetime at most once a day. An active
 * learner never signs in again; one away for more than 30 days signs in once.
 * Operator sessions keep their 8-hour absolute and 30-minute idle limits.
 */

export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-MahadiLabs_session" : "MahadiLabs_session";

/** Days a learner session lives after its last use. */
export const SESSION_DAYS = 30;
export const SESSION_MAX_AGE_SECONDS = SESSION_DAYS * 86_400;

/** Marks a browser whose sign-in cookie was sent again today, so it is renewed at most daily. */
export const SESSION_RENEWED_COOKIE = "pylabs_session_renewed";
export const SESSION_RENEW_SECONDS = 86_400;

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export type CookieToSet = {
  name: string;
  value: string;
  options: { httpOnly: true; secure: boolean; sameSite: "lax"; path: "/"; maxAge: number };
};

/**
 * The cookies the middleware sets to renew a sign-in, or none. Only a page GET
 * or HEAD outside /api/ renews, so a sign-in, sign-out or erasure response
 * (server actions are POSTs, OAuth callbacks are under /api/) never carries an
 * old token beside the new one. No database access: a dead token renewed for
 * a day is harmless, because the server still refuses it.
 */
export function sessionRenewalCookies(request: {
  method: string;
  pathname: string;
  token: string | undefined;
  renewed: boolean;
  production: boolean;
}): CookieToSet[] {
  if (request.renewed || !request.token || !TOKEN.test(request.token)) return [];
  if (request.method !== "GET" && request.method !== "HEAD") return [];
  if (request.pathname === "/api" || request.pathname.startsWith("/api/")) return [];
  const options = { httpOnly: true, secure: request.production, sameSite: "lax", path: "/" } as const;
  return [
    { name: SESSION_COOKIE, value: request.token, options: { ...options, maxAge: SESSION_MAX_AGE_SECONDS } },
    { name: SESSION_RENEWED_COOKIE, value: "1", options: { ...options, maxAge: SESSION_RENEW_SECONDS } },
  ];
}
