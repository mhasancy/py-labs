import { withApiContext } from "@/lib/api-context";
import { createLogger } from "@/lib/logging";
/**
 * Google's redirect target. Verifies the round trip, then either signs the
 * member in (or creates their account) or — in `link` mode — attaches the
 * verified Google identity to the account already signed in on this browser.
 *
 * Every failure ends at a page with a readable reason rather than a stack
 * trace, because this endpoint is reachable by anyone with a browser.
 */
import { safeInternalDestination } from "@/lib/auth-navigation";
import { enforceRateLimit } from "@/lib/rate-limit";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { GOOGLE_STATE_COOKIE, exchangeCode, googleEnabled, oauthLinkBinding } from "@/lib/google";
import { linkOauthToUser, upsertOauthUser } from "@/db/queries/auth";
import { logActivity } from "@/db/queries/learning";
import { currentSessionToken, currentUser, startSession } from "@/lib/session";
import { awardOneTimeReward } from "@/lib/xp/service";
import { ONE_TIME_REWARDS } from "@/lib/xp/contracts";

type Pending = {
  state: string;
  nonce: string;
  verifier: string;
  next: string;
  mode?: "signin" | "link";
  linkUserId?: number;
  linkBinding?: string;
};

const handleGET = async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  if (!await enforceRateLimit("oauth", undefined, request.headers)) return new NextResponse("Please try again later.", { status: 429, headers: { "Retry-After": "900" } });
  const fail = (path: string, reason: string) => {
    createLogger().warn("auth.oauth_failed", { code: reason, component: "google" });
    return NextResponse.redirect(new URL(`${path}?error=${reason}`, origin));
  };

  if (!googleEnabled()) return fail("/signin", "google-unconfigured");

  const store = await cookies();
  const raw = store.get(GOOGLE_STATE_COOKIE)?.value;
  store.delete(GOOGLE_STATE_COOKIE);

  if (!raw) return fail("/signin", "google-expired");

  let pending: Pending;
  try {
    pending = JSON.parse(raw) as Pending;
  } catch {
    return fail("/signin", "google-expired");
  }

  const params = request.nextUrl.searchParams;

  // The user pressed "cancel" on Google's consent screen.
  if (params.get("error")) {
    return fail(pending.mode === "link" ? "/account" : "/signin", "google-cancelled");
  }

  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) return fail("/signin", "google-invalid");
  if (state !== pending.state) return fail("/signin", "google-state");

  try {
    const profile = await exchangeCode({
      code,
      verifier: pending.verifier,
      nonce: pending.nonce,
      origin,
    });

    // Without a verified address, linking by email would let anyone who can
    // set an unverified Google profile take over a password account.
    if (!profile.emailVerified) {
      return fail(
        pending.mode === "link" ? "/account" : "/signin",
        "google-unverified",
      );
    }

    if (pending.mode === "link") {
      // Link only into the session that started this round trip.
      const [me, token] = await Promise.all([
        currentUser(),
        currentSessionToken(),
      ]);
      if (!me || !token || me.id !== pending.linkUserId || pending.linkBinding !== oauthLinkBinding(token)) {
        return fail("/signin", "google-expired");
      }

      const result = await linkOauthToUser(me.id, {
        provider: "google",
        providerAccountId: profile.sub,
        email: profile.email,
        name: profile.name,
        image: profile.picture ?? null,
      });
      if (!result.ok) {
        return NextResponse.redirect(
          new URL(`/account?link=${result.reason}`, origin),
        );
      }
      await logActivity(me.id, "google-link", profile.email);
      const linkReward = await awardOneTimeReward(me.id, ONE_TIME_REWARDS.ACTION_GOOGLE_LOGIN, 10, "Google account linked");
      const redirectRes = NextResponse.redirect(new URL("/account?link=ok", origin));
      if (linkReward.awarded) {
        redirectRes.cookies.set("pylabs_xp_toast", JSON.stringify({ amount: 10, reason: "Google account linked" }), {
          path: "/",
          maxAge: 30,
          sameSite: "lax",
        });
      }
      return redirectRes;
    }

    const user = await upsertOauthUser({
      provider: "google",
      providerAccountId: profile.sub,
      email: profile.email,
      name: profile.name,
      image: profile.picture ?? null,
    });

    if (!user.active) return fail("/signin", "account-disabled");

    await startSession(user.id);
    await logActivity(user.id, "login", "google");
    const signinReward = await awardOneTimeReward(user.id, ONE_TIME_REWARDS.ACTION_GOOGLE_LOGIN, 10, "Signed in with Google");

    const redirectRes = NextResponse.redirect(new URL(safeInternalDestination(pending.next, "/dashboard"), origin));
    if (signinReward.awarded) {
      redirectRes.cookies.set("pylabs_xp_toast", JSON.stringify({ amount: 10, reason: "Signed in with Google" }), {
        path: "/",
        maxAge: 30,
        sameSite: "lax",
      });
    }
    return redirectRes;
  } catch {
    return fail("/signin", "google-failed");
  }
};

export const GET = withApiContext("/api/auth/google/callback", handleGET);
