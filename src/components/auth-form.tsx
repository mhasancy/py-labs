"use client";

/**
 * Sign in / sign up form.
 *
 * Accounts are created with a unique username and a password; sign-in accepts
 * that username or a linked email. `useActionState` owns the pending flag and
 * returned result. Once the server has written the httpOnly session cookie,
 * the form performs a full navigation to the returned internal destination.
 * A fresh document request guarantees the signed-in server layout is rendered
 * instead of leaving a stale anonymous shell after a hydrated action response.
 */
import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button, buttonClass, Card, Field, Input } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import {
  PasswordChecklist,
  PASSWORD_HINT,
} from "@/components/password-rules";
import type { AuthActionResult } from "@/lib/scoring";

type Action = (prev: unknown, formData: FormData) => Promise<AuthActionResult>;

const ERRORS: Record<string, string> = {
  "google-unconfigured":
    "Google sign-in is not configured on this server. Use your username and password.",
  "google-expired": "That Google sign-in took too long. Try again.",
  "google-cancelled": "Google sign-in was cancelled.",
  "google-state":
    "That sign-in link did not match this browser session. Try again.",
  "google-invalid": "Google sent an incomplete response. Try again.",
  "google-unverified":
    "That Google account has an unverified email address, so it cannot be used here.",
  "google-failed":
    "Google sign-in failed. Try again, or use your username and password.",
  "account-disabled": "That account has been banned. Contact an administrator.",
};

export function AuthForm({
  mode,
  action,
  next,
  googleEnabled = false,
  error,
}: {
  mode: "signin" | "signup";
  action: Action;
  next?: string;
  googleEnabled?: boolean;
  error?: string;
}) {
  const [state, submit, pending] = useActionState<
    AuthActionResult | null,
    FormData
  >(action, null);
  const isSignup = mode === "signup";
  const navigating = state?.ok === true;
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  // React resets the form after a server action returns, which empties any
  // uncontrolled input. That is the wrong behaviour for a refusal: being told
  // "that username is taken" and finding the box blank looks like a crash, and
  // because the input is `required` the next click is then swallowed by HTML
  // validation with nothing shown. Holding the identity fields in state keeps
  // what was typed so it can be edited rather than retyped.
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [identity, setIdentity] = useState("");
  // The checklist only shows once typing starts, so the empty form stays calm.
  const showRules = isSignup && password.length > 0;
  const confirmState =
    confirm.length === 0
      ? "idle"
      : confirm === password
        ? "match"
        : "mismatch";

  useEffect(() => {
    if (!state?.ok) return;

    // Do not use a soft router transition here. Authentication changes the
    // server-rendered header, account controls and protected-page access; a
    // document navigation makes the just-set httpOnly cookie authoritative
    // for all of them in one request.
    window.location.replace(state.data.redirectTo);
  }, [state]);

  return (
    <Card className="mx-auto w-full max-w-md space-y-5 p-6 sm:p-8 glass-card border border-primary/20">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold">
          {isSignup ? "Create your ID" : "Welcome back"}
        </h1>
        <p className="text-sm text-muted-fg">
          {isSignup
            ? "All you need is a unique username and a password. You can add Google or a phone number later, from Account, if you ever want an easier way back in."
            : "Sign in with your username or linked email to pick up where you left off."}
        </p>
      </div>

      {error && ERRORS[error] ? (
        <p
          role="alert"
          className="rounded-lg border border-bad/35 bg-bad/10 px-3 py-2 text-sm text-bad"
          data-testid="text-oauth-error"
        >
          {ERRORS[error]}
        </p>
      ) : null}

      {googleEnabled ? (
        <>
          <a
            href={`/api/auth/google${next ? `?next=${encodeURIComponent(next)}` : ""}`}
            className={
              buttonClass({ variant: "outline", size: "lg" }) + " w-full"
            }
            data-testid="button-google"
          >
            <GoogleMark />
            Continue with Google
          </a>

          <div className="flex items-center gap-3 text-xs text-muted-fg">
            <span className="h-px flex-1 bg-border" />
            {isSignup ? "or create an ID" : "or use your ID"}
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : null}

      <form action={submit} className="space-y-4">
        {next ? <input type="hidden" name="next" value={next} /> : null}

        {isSignup ? (
          <>
            <Field
              label="Username"
              hint="3–15 characters: letters, digits and underscores, starting with a letter. This is your login."
            >
              <Input
                name="username"
                autoComplete="username"
                pattern="[A-Za-z][A-Za-z0-9_]{2,14}"
                minLength={3}
                maxLength={15}
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                data-testid="input-username"
              />
            </Field>
            <Field label="Display name">
              <Input
                name="name"
                autoComplete="name"
                required
                minLength={2}
                value={name}
                onChange={(event) => setName(event.target.value)}
                data-testid="input-name"
              />
            </Field>
          </>
        ) : (
          <Field label="Username or email">
            <Input
              name="identity"
              autoComplete="username"
              required
              value={identity}
              onChange={(event) => setIdentity(event.target.value)}
              data-testid="input-identity"
            />
          </Field>
        )}

        <Field label="Password">
          <PasswordInput
            name="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            required
            minLength={isSignup ? 6 : 1}
            maxLength={isSignup ? 64 : undefined}
            value={isSignup ? password : undefined}
            onChange={
              isSignup
                ? (event) => setPassword(event.target.value)
                : undefined
            }
            data-testid="input-password"
          />
        </Field>

        {showRules ? <PasswordChecklist password={password} /> : null}

        {isSignup ? (
          <Field
            label="Confirm password"
            hint={
              confirmState === "match"
                ? "Passwords match."
                : PASSWORD_HINT
            }
          >
            <PasswordInput
              name="confirm"
              autoComplete="new-password"
              required
              minLength={6}
              maxLength={64}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              data-testid="input-confirm"
            />
          </Field>
        ) : null}

        {isSignup && confirmState !== "idle" ? (
          <p
            role="status"
            className={
              confirmState === "match"
                ? "-mt-2 text-xs font-medium text-good"
                : "-mt-2 text-xs font-medium text-bad"
            }
            data-testid="text-confirm-status"
          >
            {confirmState === "match"
              ? "✓ Passwords match"
              : "✗ Passwords do not match yet"}
          </p>
        ) : null}

        {state && !state.ok ? (
          <p
            role="alert"
            className="rounded-lg border border-bad/35 bg-bad/10 px-3 py-2 text-sm text-bad"
            data-testid="text-auth-error"
          >
            {state.message}
          </p>
        ) : null}

        {navigating ? (
          <p
            role="status"
            aria-live="polite"
            className="rounded-lg border border-good/35 bg-good/10 px-3 py-2 text-sm text-good"
            data-testid="text-auth-success"
          >
            {isSignup
              ? "Your ID was created. Opening your account…"
              : "Signed in. Opening your dashboard…"}
          </p>
        ) : null}

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={pending || navigating}
          data-testid="button-submit-auth"
        >
          {pending || navigating ? (
            <Loader2 size={16} className="animate-spin" />
          ) : null}
          {navigating
            ? isSignup
              ? "ID created! Signing you in…"
              : "Signed in! Opening dashboard…"
            : isSignup
              ? "Create my ID"
              : "Sign in"}
        </Button>
      </form>

      {!isSignup ? (
        <p className="text-center text-sm text-muted-fg">
          Forgot your password?{" "}
          <Link
            href="/forgot"
            className="font-medium text-primary hover:underline"
            data-testid="link-forgot"
          >
            Recover your ID
          </Link>
        </p>
      ) : null}

      <p className="text-center text-sm text-muted-fg">
        {isSignup ? "Already have an ID? " : "New here? "}
        <Link
          href={isSignup ? "/signin" : "/signup"}
          className="font-medium text-primary hover:underline"
        >
          {isSignup ? "Sign in" : "Create one free"}
        </Link>
      </p>
    </Card>
  );
}

/**
 * The password policy checklist lives in `password-rules.tsx` so the change
 * password and reset forms can show the identical list.
 */

/** Google's four-colour mark, inlined so the button needs no network request. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.71-1.57 2.68-3.89 2.68-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.85.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.34A8.99 8.99 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.94H.96a9 9 0 0 0 0 8.12l3.01-2.34Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59C13.46.9 11.43 0 9 0A8.99 8.99 0 0 0 .96 4.94l3.01 2.34C4.68 5.16 6.66 3.58 9 3.58Z"
      />
    </svg>
  );
}
