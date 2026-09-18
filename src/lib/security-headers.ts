/** Pure policy construction, shared by the request proxy and regression tests. */
export function exactOrigin(value: string | undefined, allowLocal = false): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.username || url.password) return undefined;
    if (url.protocol !== "https:" && !(allowLocal && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) return undefined;
    return url.origin;
  } catch { return undefined; }
}

export function contentSecurityPolicy(nonce: string, options: {
  development: boolean;
  localRunnerAllowed?: boolean;
  runnerUrl?: string;
  appOrigin: string;
  embedOrigins?: string;
}): string {
  if (!/^[A-Za-z0-9+/=_-]{20,128}$/.test(nonce)) throw new Error("Invalid CSP nonce");
  const runner = exactOrigin(options.runnerUrl, options.development || options.localRunnerAllowed);
  const frames = runner && runner !== options.appOrigin ? runner : "'none'";
  const parents = (options.embedOrigins ?? "").split(",").map(value => exactOrigin(value.trim(), options.development)).filter((value): value is string => Boolean(value));
  return [
    "default-src 'self'",
    // Cloudflare Web Analytics (cookieless performance beacon) is injected at
    // the edge when enabled in the dashboard; without this host the beacon is
    // killed by the policy and the console fills with CSP violations.
    `script-src 'self' https://static.cloudflareinsights.com 'nonce-${nonce}' 'strict-dynamic'${options.development ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${options.development ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    // React/Radix use bounded dynamic style attributes for sizes and positioning.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob: https://lh3.googleusercontent.com",
    "font-src 'self'",
    `connect-src 'self'${options.development ? " ws://localhost:* ws://127.0.0.1:*" : ""}`,
    `frame-src ${frames}`,
    `frame-ancestors 'self'${parents.length ? ` ${parents.join(" ")}` : ""}`,
    "worker-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(options.development || options.localRunnerAllowed ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
