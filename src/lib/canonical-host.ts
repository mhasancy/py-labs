/**
 * Redirect target for a request that arrived on a configured alias host.
 * Cookie-authenticated uploads and telemetry require the canonical Origin, so
 * the app must only run on NEXT_PUBLIC_APP_URL. Web APIs only (Edge middleware).
 */
export function aliasRedirect(url: URL, appUrl: string | undefined, aliasHosts: string | undefined): URL | null {
  if (!appUrl || !aliasHosts) return null;
  const aliases = aliasHosts.split(",").map((host) => host.trim().toLowerCase()).filter(Boolean);
  if (!aliases.includes(url.hostname.toLowerCase())) return null;
  const canonical = new URL(appUrl);
  if (canonical.hostname === url.hostname.toLowerCase()) return null;
  const destination = new URL(canonical.origin);
  destination.pathname = url.pathname;
  destination.search = url.search;
  return destination;
}
