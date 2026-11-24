/**
 * The footer's "Pause motion" choice. A cookie, like the theme, so the server
 * renders `<html data-motion="off">` in the first byte: nothing moves before
 * hydration and there is no inline script. Not personal data; it holds only
 * "off". Absent means motion plays (still subject to prefers-reduced-motion).
 */
export const MOTION_COOKIE = "pylabs_motion";

/** One year, the same lifetime as the theme cookie. */
export const MOTION_COOKIE_MAX_AGE = 31_536_000;

export function motionPausedFromCookie(value: string | undefined): boolean {
  return value === "off";
}

/** The `document.cookie` string that stores or clears the choice. */
export function motionCookieString(paused: boolean, secure: boolean): string {
  const base = `${MOTION_COOKIE}=${paused ? "off" : ""}; Path=/; SameSite=Lax; Max-Age=${paused ? MOTION_COOKIE_MAX_AGE : 0}`;
  return secure ? `${base}; Secure` : base;
}
