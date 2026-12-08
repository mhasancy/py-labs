import { StaleSession } from "@/components/stale-session";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { SignInAside } from "@/components/auth-aside";
import { signIn } from "@/app/actions/auth";
import { currentUser } from "@/lib/session";
import { googleEnabled } from "@/lib/google";
import { safeInternalDestination } from "@/lib/auth-navigation";
import { turnstileSiteKey } from "@/lib/turnstile";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string;
    error?: string;
    reset?: string;
    reason?: string;
  }>;
}) {
  const { next, error, reset, reason } = await searchParams;
  // Honour `next` here too: a successful sign-in action re-renders this page
  // with the new session, and this redirect must not override the destination.
  const user = await currentUser();
  if (user && reason !== "reauthenticate") {
    redirect(safeInternalDestination(next, "/dashboard"));
  }

  return (
    <div className="page-gate">
      <div className="gate-form gap-4">
        {user ? null : <StaleSession />}
        {reason === "reauthenticate" ? (
          <p role="status" className="rounded-md border border-warning-border bg-warning-subtle px-3 py-2 text-base">
            Confirm your sign-in again to continue with this security-sensitive action.
          </p>
        ) : null}
        {reset === "1" ? (
          <p
            role="status"
            className="rounded-md border border-success-border bg-success-subtle px-3 py-2 text-sm font-medium text-success-text"
            data-testid="text-reset-done"
          >
            Password updated. Sign in with your new password.
          </p>
        ) : null}
        {reason === "session-expired" ? (
          <p
            role="status"
            className="rounded-md border border-warning-border bg-warning-subtle px-3 py-2 text-sm font-medium text-warning-text"
          >
            Your session expired. Sign in again to continue where you left off.
          </p>
        ) : null}
        <AuthForm
          mode="signin"
          action={signIn}
          next={next}
          googleEnabled={googleEnabled()}
          turnstileSiteKey={turnstileSiteKey()}
          error={error}
        />
      </div>
      {/* After the form in the DOM so the form's h1 comes first; the left half from lg. */}
      <div className="gate-side field">
        <SignInAside />
      </div>
    </div>
  );
}
