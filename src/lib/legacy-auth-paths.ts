// Old sign-in addresses people still have bookmarked. The Worker answers them
// before OpenNext loads (custom-worker.mjs), so this is the one copy of the map.
const LEGACY_AUTH_PATHS: Readonly<Record<string, string>> = {
  "/login": "/signin",
  "/sign-in": "/signin",
  "/register": "/signup",
  "/forgot-password": "/forgot",
  "/reset-password": "/forgot",
};

/** The current page for a legacy auth address, keeping its query, or null. */
export function legacyAuthRedirect(url: URL): URL | null {
  const target = Object.hasOwn(LEGACY_AUTH_PATHS, url.pathname) ? LEGACY_AUTH_PATHS[url.pathname] : undefined;
  if (!target) return null;
  const dest = new URL(target, url);
  dest.search = url.search;
  return dest;
}
