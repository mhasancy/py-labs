/**
 * The learner's "Pause motion" choice. A cookie rather than localStorage so the
 * server writes `<html data-motion="off">` in the first byte and nothing moves
 * before the client loads (the theme works the same way). Values: "off" pauses
 * motion; anything else leaves it to the reader's reduced-motion setting.
 */
export const MOTION_COOKIE = "pylabs_motion";

export const motionCookie = (paused: boolean) =>
  `${MOTION_COOKIE}=${paused ? "off" : "on"}; path=/; max-age=31536000; SameSite=Lax`;
