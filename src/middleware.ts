// OpenNext currently treats Node Proxy as experimental. This Web-API-only middleware
// uses the supported Edge middleware adapter; application routes remain Node runtime.
import { NextRequest, NextResponse } from "next/server";
import { contentSecurityPolicy, pageOrigin, webAnalyticsToken } from "@/lib/security-headers";
import { isNoIndexUrl } from "@/lib/seo";
import { aliasRedirect } from "@/lib/canonical-host";
import { turnstileSiteKey } from "@/lib/turnstile";
import { SESSION_COOKIE, SESSION_RENEWED_COOKIE, sessionRenewalCookies } from "@/lib/session-cookie";

export function middleware(request: NextRequest) {
  const canonical = aliasRedirect(request.nextUrl, process.env.NEXT_PUBLIC_APP_URL, process.env.ALIAS_HOSTS);
  if (canonical) return NextResponse.redirect(canonical, 308);
  const pathname = request.nextUrl.pathname;
  if (pathname === "/login" || pathname === "/sign-in") {
    return NextResponse.redirect(new URL("/signin", request.nextUrl.origin), 308);
  }
  if (pathname === "/register") {
    return NextResponse.redirect(new URL("/signup", request.nextUrl.origin), 308);
  }
  if (pathname === "/forgot-password" || pathname === "/reset-password") {
    return NextResponse.redirect(new URL("/forgot", request.nextUrl.origin), 308);
  }
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))));
  const policy = contentSecurityPolicy(nonce, {
    development: process.env.NODE_ENV !== "production",
    localRunnerAllowed: process.env.ALLOW_LOCAL_DATABASE === "true" && !("WebSocketPair" in globalThis),
    runnerUrl: process.env.NEXT_PUBLIC_PYTHON_RUNNER_URL,
    appOrigin: pageOrigin(request.nextUrl.protocol, request.headers.get("host"), request.nextUrl.origin),
    embedOrigins: ["/playground", "/reference", "/cheatsheets"].some(path => request.nextUrl.pathname === path || request.nextUrl.pathname.startsWith(`${path}/`))
      ? process.env.PUBLIC_EMBED_ORIGINS : undefined,
    webAnalytics: Boolean(webAnalyticsToken(process.env.CF_WEB_ANALYTICS_TOKEN)),
    // A document keeps the CSP it was first loaded with, and Next navigates client-side. Opening
    // /signin from any other page therefore runs under THAT page's policy, so the challenge origin
    // must be allowed everywhere while a site key is configured (restricting it to /signin and
    // /signup left a blank widget and a dead button for anyone arriving by link).
    turnstile: Boolean(turnstileSiteKey()),
  });
  const headers = new Headers(request.headers);
  // Ignore user-supplied trace IDs/nonces; establish a fresh request boundary.
  headers.set("x-nonce", nonce);
  headers.set("x-request-id", crypto.randomUUID());
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("x-request-id", headers.get("x-request-id")!);
  response.headers.set("Cache-Control", "private, no-store");
  // robots.txt disallows these paths from crawling, but a disallow alone does
  // not remove URLs from the index; an explicit noindex does.
  if (isNoIndexUrl(request.nextUrl.pathname, request.nextUrl.search)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  // Keep an active learner signed in: send the sign-in cookie again with a
  // fresh 30-day lifetime, at most once a day per browser (session-cookie.ts).
  const renewal = sessionRenewalCookies({
    method: request.method,
    pathname,
    token: request.cookies.get(SESSION_COOKIE)?.value,
    renewed: request.cookies.has(SESSION_RENEWED_COOKIE),
    production: process.env.NODE_ENV === "production",
  });
  for (const cookie of renewal) response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}

// The upload route stays outside: Next buffers a body that passes through
// middleware and silently cuts it at 10 MB (proxyClientMaxBodySize). The route
// checks origin, session and limits itself and sets its own cache headers.
export const config = {
  matcher: ["/((?!_next/static|_next/image|api/curriculum/|api/files/upload|favicon.ico|favicon.svg|icon.svg|apple-icon.svg).*)"],
};

