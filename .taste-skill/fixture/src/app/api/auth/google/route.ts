import { withApiContext } from "@/lib/api-context";
/**
 * Starts the Google sign-in flow.
 *
 * A GET that mutates nothing but a short-lived cookie, then redirects. The PKCE
 * verifier, state and nonce are stashed in one httpOnly cookie with a ten-minute
 * life, because they only need to survive the round trip to Google.
 */
import { safeInternalDestination } from "@/lib/auth-navigation";
import { currentSessionToken, currentUser, signInPath, requireRecentAuthentication } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  GOOGLE_STATE_COOKIE,
  createAuthRequest,
  googleEnabled,
  oauthLinkBinding,
} from "@/lib/google";

const handleGET = async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  if (!await enforceRateLimit("oauth", undefined, request.headers)) return new NextResponse("Please try again later.", { status: 429, headers: { "Retry-After": "900" } });

  if (!googleEnabled()) {
    return NextResponse.redirect(
      new URL("/signin?error=google-unconfigured", origin),
    );
  }

  const rawNext = request.nextUrl.searchParams.get("next") ?? "/dashboard";
  // Only allow same-site destinations, so `?next=` cannot be used as an open redirect.
  const next = safeInternalDestination(rawNext, "/dashboard");

  // `mode=link` attaches the Google identity to the signed-in account instead
  // of signing in / creating one. It is only reachable from /account.
  const mode =
    request.nextUrl.searchParams.get("mode") === "link" ? "link" : "signin";

  let linkUserId: number | undefined;
  let linkBinding: string | undefined;
  if (mode === "link") {
    // Signed-out visitors get the sign-in page, not an UNAUTHENTICATED 500.
    const me = await currentUser();
    if (!me) return NextResponse.redirect(new URL(await signInPath("/account"), origin));
    await requireRecentAuthentication();
    linkUserId = me.id;
    linkBinding = oauthLinkBinding((await currentSessionToken())!);
  }
  const auth = createAuthRequest(origin, next);

  const store = await cookies();
  store.set(
    GOOGLE_STATE_COOKIE,
    JSON.stringify({ ...auth, mode, linkUserId, linkBinding }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    },
  );

  return NextResponse.redirect(auth.url);
};

export const GET = withApiContext("/api/auth/google", handleGET);
