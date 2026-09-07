/**
 * Keep post-authentication destinations on this application.
 *
 * `next` comes from the URL and is therefore untrusted. A single leading
 * slash is necessary but not sufficient: browsers treat values such as
 * `//example.com` and `/\\example.com` as cross-origin URLs. Parsing against a
 * fixed origin gives both the server action and client form one small,
 * testable open-redirect guard.
 */
const APP_ORIGIN = "https://pyquest.local";

export function safeInternalDestination(
  raw: FormDataEntryValue | string | null | undefined,
  fallback: string,
): string {
  const candidate = typeof raw === "string" ? raw.trim() : "";

  if (
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\") ||
    /[\x00-\x1f\x7f]/.test(candidate)
  ) {
    return fallback;
  }

  try {
    const destination = new URL(candidate, APP_ORIGIN);
    if (destination.origin !== APP_ORIGIN) return fallback;

    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return fallback;
  }
}
