/**
 * Google's redirect target. Verifies the round trip, then either signs the
 * member in (or creates their account) or — in `link` mode — attaches the
 * verified Google identity to the account already signed in on this browser.
 *
 * Every failure ends at a page with a readable reason rather than a stack
 * trace, because this endpoint is reachable by anyone with a browser.
 */
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { GOOGLE_STATE_COOKIE, exchangeCode, googleEnabled } from "@/lib/google";
import { linkOauthToUser, logActivity, upsertOauthUser } from "@/lib/queries";
import { currentUser, startSession } from "@/lib/session";
import { safeInternalDestination } from "@/lib/auth-navigation";

type Pending = {
  state: string;
  nonce: string;
  verifier: string;
  next: string;
  mode?: "signin" | "link";
};

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const fail = (path: string, reason: string) =>
    NextResponse.redirect(new URL(`${path}?error=${reason}`, origin));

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
      const me = await currentUser();
      if (!me) return fail("/signin", "google-expired");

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
      return NextResponse.redirect(new URL("/account?link=ok", origin));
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
    const safeNext = safeInternalDestination(pending.next, "/dashboard");
    return NextResponse.redirect(new URL(safeNext, origin));
  } catch {
    return fail("/signin", "google-failed");
  }
}
