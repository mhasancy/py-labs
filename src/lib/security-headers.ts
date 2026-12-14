/** Pure policy construction, shared by the request proxy and regression tests. */
import { TURNSTILE_ORIGIN } from "@/lib/turnstile";

export function exactOrigin(value: string | undefined, allowLocal = false): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.username || url.password) return undefined;
    if (url.protocol !== "https:" && !(allowLocal && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) return undefined;
    return url.origin;
  } catch { return undefined; }
}

/** Cloudflare Web Analytics site token, or undefined when unset or malformed. */
export function webAnalyticsToken(value: string | undefined): string | undefined {
  return value && /^[A-Za-z0-9]{16,64}$/.test(value) ? value : undefined;
}

export const WEB_ANALYTICS_BEACON = "https://static.cloudflareinsights.com/beacon.min.js";

export function contentSecurityPolicy(nonce: string, options: {
  development: boolean;
  localRunnerAllowed?: boolean;
  runnerUrl?: string;
  appOrigin: string;
  embedOrigins?: string;
  /** Any website may frame this response. Only the public code embed route (/p/<id>/embed) sets it. */
  frameAnyone?: boolean;
  webAnalytics?: boolean;
  /** True on every page while a Turnstile site key is configured: client-side navigation keeps the first document's policy. */
  turnstile?: boolean;
}): string {
  if (!/^[A-Za-z0-9+/=_-]{20,128}$/.test(nonce)) throw new Error("Invalid CSP nonce");
  const runner = exactOrigin(options.runnerUrl, options.development || options.localRunnerAllowed);
  const frameSources = [runner && runner !== options.appOrigin ? runner : "", options.turnstile ? TURNSTILE_ORIGIN : ""].filter(Boolean);
  const frames = frameSources.length ? frameSources.join(" ") : "'none'";
  const parents = (options.embedOrigins ?? "").split(",").map(value => exactOrigin(value.trim(), options.development)).filter((value): value is string => Boolean(value));
  return [
    "default-src 'self'",
    // Cloudflare Web Analytics loads only as the nonce-bearing tag in the root
    // layout. An edge-injected beacon has no nonce, and 'strict-dynamic' makes
    // browsers ignore host allowlists, so the host alone never let it run. The
    // host stays only for browsers without 'strict-dynamic' support.
    `script-src 'self'${options.webAnalytics ? " https://static.cloudflareinsights.com" : ""}${options.turnstile ? ` ${TURNSTILE_ORIGIN}` : ""} 'nonce-${nonce}' 'strict-dynamic'${options.development ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${options.development ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    // React/Radix use bounded dynamic style attributes for sizes and positioning.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob: https://lh3.googleusercontent.com",
    "font-src 'self'",
    `connect-src 'self'${options.webAnalytics ? " https://cloudflareinsights.com" : ""}${options.turnstile ? ` ${TURNSTILE_ORIGIN}` : ""}${options.development ? " ws://localhost:* ws://127.0.0.1:*" : ""}`,
    `frame-src ${frames}`,
    options.frameAnyone ? "frame-ancestors *" : `frame-ancestors 'self'${parents.length ? ` ${parents.join(" ")}` : ""}`,
    // Only the offline-reading service worker (WI-13 step 2, docs/OFFLINE_READING.md).
    // Learner Python never runs in this origin: no other Worker script is allowed.
    `worker-src ${options.appOrigin}/sw.js`,
    "object-src 'none'",
    "base-uri 'self'",
    // The Google start form posts to this origin, which answers 303 to Google;
    // browsers check form-action against that redirect too.
    "form-action 'self' https://accounts.google.com",
    ...(options.development || options.localRunnerAllowed ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/**
 * The origin the browser loaded the page from. NextURL rewrites a loopback host such as
 * 127.0.0.1 to localhost, and worker-src must name the exact origin that registers /sw.js, so
 * the Host header is used when it is a plain host[:port]. Anything else keeps nextUrl's origin.
 */
export function pageOrigin(protocol: string, host: string | null, fallback: string): string {
  return host && /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(host) ? `${protocol}//${host.toLowerCase()}` : fallback;
}
