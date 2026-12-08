import { withApiContext } from "@/lib/api-context";
/**
 * Starts the Google sign-in flow.
 *
 * The start is a POST from the "Continue with Google" and "Link Google
 * account" forms. Crawlers follow links but do not submit forms, and each
 * start pays a D1 rate-limit write: as a GET link it drew 1,428 crawler hits a
 * week on production (docs/SERVER_CALL_INVENTORY.md). The POST mutates nothing
 * but a short-lived cookie, then answers 303 so the browser GETs Google. The
 * PKCE verifier, state and nonce are stashed in one httpOnly cookie with a
 * ten-minute life, because they only need to survive the round trip to Google.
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

const SEE_OTHER = 303;

const formValue = (form: FormData | null, name: string): string | null => {
  const value = form?.get(name);
  return typeof value === "string" ? value : null;
};

const handlePOST = async function POST(request: NextRequest) {
  const origin = request.nextUrl.origin;
  if (!await enforceRateLimit("oauth", undefined, request.headers)) return new NextResponse("Please try again later.", { status: 429, headers: { "Retry-After": "900" } });

  if (!googleEnabled()) {
    return NextResponse.redirect(
      new URL("/signin?error=google-unconfigured", origin),
      SEE_OTHER,
    );
  }

  const form = await request.formData().catch(() => null);
  // Only allow same-site destinations, so `next` cannot be used as an open redirect.
  const next = safeInternalDestination(formValue(form, "next") ?? "/dashboard", "/dashboard");

  // `mode=link` attaches the Google identity to the signed-in account instead
  // of signing in / creating one. It is only offered on /account. The session
  // cookie is SameSite=Lax, so a cross-site POST arrives signed out here.
  const mode = formValue(form, "mode") === "link" ? "link" : "signin";

  let linkUserId: number | undefined;
  let linkBinding: string | undefined;
  if (mode === "link") {
    // Signed-out visitors get the sign-in page, not an UNAUTHENTICATED 500.
    const me = await currentUser();
    if (!me) return NextResponse.redirect(new URL(await signInPath("/account"), origin), SEE_OTHER);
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

  return NextResponse.redirect(auth.url, SEE_OTHER);
};

/**
 * An old GET link (a crawler, a bookmark) lands on the page that holds the
 * Google button. No rate limit, cookie or D1 read: nothing starts here.
 */
const handleGET = function GET(request: NextRequest): Promise<Response> {
  const params = request.nextUrl.searchParams;
  if (params.get("mode") === "link") return Promise.resolve(NextResponse.redirect(new URL("/account", request.nextUrl.origin), SEE_OTHER));
  const next = safeInternalDestination(params.get("next") ?? "/dashboard", "/dashboard");
  const target = next === "/dashboard" ? "/signin" : `/signin?${new URLSearchParams({ next }).toString()}`;
  return Promise.resolve(NextResponse.redirect(new URL(target, request.nextUrl.origin), SEE_OTHER));
};

export const POST = withApiContext("/api/auth/google", handlePOST);
export const GET = withApiContext("/api/auth/google", handleGET);
