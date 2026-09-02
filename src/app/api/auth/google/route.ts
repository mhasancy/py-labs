/**
 * Starts the Google sign-in flow.
 *
 * A GET that mutates nothing but a short-lived cookie, then redirects. The PKCE
 * verifier, state and nonce are stashed in one httpOnly cookie with a ten-minute
 * life, because they only need to survive the round trip to Google.
 */
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  GOOGLE_STATE_COOKIE,
  createAuthRequest,
  googleEnabled,
} from "@/lib/google";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;

  if (!googleEnabled()) {
    return NextResponse.redirect(
      new URL("/signin?error=google-unconfigured", origin),
    );
  }

  const rawNext = request.nextUrl.searchParams.get("next") ?? "/dashboard";
  // Only allow same-site destinations, so `?next=` cannot be used as an open redirect.
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/dashboard";

  // `mode=link` attaches the Google identity to the signed-in account instead
  // of signing in / creating one. It is only reachable from /account.
  const mode =
    request.nextUrl.searchParams.get("mode") === "link" ? "link" : "signin";

  const auth = createAuthRequest(origin, next);

  const store = await cookies();
  store.set(
    GOOGLE_STATE_COOKIE,
    JSON.stringify({ ...auth, mode }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    },
  );

  return NextResponse.redirect(auth.url);
}
