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
import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, LogIn } from "lucide-react";
import { Button, buttonClass, Card, Field, Input } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import { GoogleMark } from "@/components/google-mark";
import { Eyebrow } from "@/components/run-it/section-head";
import {
  PasswordChecklist,
} from "@/components/password-rules";
import type { AuthActionResult } from "@/lib/scoring";

type Action = (prev: unknown, formData: FormData) => Promise<AuthActionResult>;

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}
const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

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
  turnstileSiteKey,
  error,
}: {
  mode: "signin" | "signup";
  action: Action;
  next?: string;
  googleEnabled?: boolean;
  /** When set, the form shows a Cloudflare Turnstile check and sends its token. */
  turnstileSiteKey?: string;
  error?: string;
}) {
  const [state, submit, pending] = useActionState<
    AuthActionResult | null,
    FormData
  >(action, null);
  const isSignup = mode === "signup";
  const navigating = state?.ok === true;
  const widgetBox = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | undefined>(undefined);
  const [verified, setVerified] = useState(!turnstileSiteKey);
  // Why the check is not usable (script blocked, timeout, widget error). Without this the form shows an empty box and a dead button.
  const [checkError, setCheckError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Explicit render: the script is added once, then one widget lives inside the form so its token is posted with it.
  useEffect(() => {
    if (!turnstileSiteKey) return;
    let cancelled = false;
    const mount = () => {
      if (cancelled || !widgetBox.current || !window.turnstile || widgetId.current) return;
      widgetId.current = window.turnstile.render(widgetBox.current, {
        sitekey: turnstileSiteKey,
        // Full form width; 65px is Cloudflare's smallest visible widget height.
        size: "flexible",
        // Follow the site's own light/dark choice (the theme toggle sets .dark on <html>), not the OS.
        theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
        callback: () => {
          setVerified(true);
          setCheckError(null);
        },
        "expired-callback": () => setVerified(false),
        "timeout-callback": () => setVerified(false),
        "error-callback": (code?: unknown) => {
          setVerified(false);
          setCheckError(String(code ?? "widget-error"));
          return true;
        },
      });
    };
    // A blocked or slow script never reaches mount(); say so instead of leaving an empty box.
    const timer = window.setTimeout(() => {
      if (!widgetId.current) setCheckError("not-loaded");
    }, 12_000);
    if (window.turnstile) mount();
    else {
      let script = document.querySelector<HTMLScriptElement>(`script[src="${TURNSTILE_SRC}"]`);
      if (!script) {
        script = document.createElement("script");
        script.src = TURNSTILE_SRC;
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", mount);
      script.addEventListener("error", () => {
        // A failed tag must not stay in the page, or Retry would wait on it forever.
        script?.remove();
        setCheckError("script-blocked");
      });
    }
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
      widgetId.current = undefined;
    };
  }, [turnstileSiteKey, attempt]);
  // A token is single use: after every answer from the server, ask for a fresh one.
  useEffect(() => {
    if (state && widgetId.current) {
      window.turnstile?.reset(widgetId.current);
      setVerified(false);
    }
  }, [state]);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  // React resets the form after a server action returns, which empties any
  // uncontrolled input. That is the wrong behaviour for a refusal: being told
  // "that username is taken" and finding the box blank looks like a crash, and
  // because the input is `required` the next click is then swallowed by HTML
  // validation with nothing shown. Holding the identity fields in state keeps
  // what was typed so it can be edited rather than retyped.
  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [identity, setIdentity] = useState("");
  // The schema stores one display name, so the two visible inputs feed a single
  // hidden field rather than changing the signup contract.
  const fullName = `${firstName} ${lastName}`.trim();
  // The checklist only shows once typing starts, so the empty form stays calm.
  const showRules = isSignup && (password.length > 0 || confirm.length > 0);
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
    <Card className="mx-auto w-full max-w-md space-y-4 rounded-2xl border-border bg-card p-6 shadow-card sm:p-8">
      <div className="space-y-2">
        <Eyebrow>{isSignup ? "New PyLabs ID" : "Sign in"}</Eyebrow>
        <h1 className="text-4xl font-semibold leading-snug tracking-tight">
          {isSignup ? "Create your ID" : "Welcome back"}
        </h1>
        {isSignup ? null : (
          <p className="text-sm text-muted-foreground">
            Sign in with your username or linked email to pick up where you left
            off.
          </p>
        )}
      </div>

      {error && ERRORS[error] ? (
        <p
          role="alert"
          className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-sm text-danger-text"
          data-testid="text-oauth-error"
        >
          {ERRORS[error]}
        </p>
      ) : null}

      <form action={submit} className="space-y-3">
        {next ? <input type="hidden" name="next" value={next} /> : null}

        {isSignup ? (
          <>
            <Field label="Username">
              <Input
                name="username"
                autoComplete="username"
                pattern={"[A-Za-z][A-Za-z0-9._\\-]{3,14}"}
                minLength={4}
                maxLength={15}
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                data-testid="input-username"
              />
              <p className="text-xs text-muted-foreground">
                Starts with a letter; 4–15 characters: a–z, 0–9, dot, hyphen,
                underscore.
              </p>
              <p className="flex items-center gap-1.5 rounded-md bg-primary-subtle px-2 py-0.5 text-xs font-medium text-primary-text">
                <LogIn size={12} className="shrink-0" aria-hidden="true" />
                This is your login name, used every time you sign in.
              </p>
            </Field>
            <Field
              label="Full name"
              hint="2–30 characters. Shown on certificates and the leaderboard."
            >
              <input type="hidden" name="name" value={fullName} readOnly />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  autoComplete="given-name"
                  aria-label="First name"
                  required
                  maxLength={30}
                  placeholder="First name"
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  data-testid="input-name"
                />
                <Input
                  autoComplete="family-name"
                  aria-label="Last name"
                  required
                  minLength={2}
                  maxLength={29}
                  placeholder="Last name"
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  data-testid="input-name-last"
                />
              </div>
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

        <div className={isSignup ? "grid gap-4 sm:grid-cols-2" : ""}>
          <Field label="Password">
            <PasswordInput
              name="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              required
              minLength={isSignup ? 8 : 1}
              maxLength={isSignup ? 64 : 1024}
              value={isSignup ? password : undefined}
              onChange={
                isSignup
                  ? (event) => setPassword(event.target.value)
                  : undefined
              }
              data-testid="input-password"
            />
          </Field>

          {isSignup ? (
            <Field label="Confirm password">
              <PasswordInput
                name="confirm"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={64}
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                data-testid="input-confirm"
              />
            </Field>
          ) : null}
        </div>

        {showRules ? (
          <PasswordChecklist
            password={password}
            matchState={confirmState === "idle" ? undefined : confirmState}
          />
        ) : null}

        {state && !state.ok ? (
          <p
            role="alert"
            className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-sm text-danger-text"
            data-testid="text-auth-error"
          >
            {state.message}
          </p>
        ) : null}

        {navigating ? (
          <p
            role="status"
            aria-live="polite"
            className="rounded-lg border border-success-border bg-success-subtle px-3 py-2 text-sm text-success-text"
            data-testid="text-auth-success"
          >
            {isSignup
              ? "Your ID was created. Opening your account…"
              : "Signed in. Opening your dashboard…"}
          </p>
        ) : null}

        {turnstileSiteKey ? <div ref={widgetBox} data-testid="turnstile-widget" className="min-h-[65px] w-full" /> : null}
        {turnstileSiteKey && checkError && !verified ? (
          <div
            role="alert"
            className="space-y-2 rounded-lg border border-warning-border bg-warning-subtle px-3 py-2 text-sm"
            data-testid="turnstile-error"
          >
            <p>
              The security check could not load, so sign-in is paused. Turn off any ad or tracking blocker for this site, or try
              another browser{googleEnabled ? ", or continue with Google below" : ""}. (Code: {checkError})
            </p>
            <button
              type="button"
              className="font-semibold text-primary-text underline underline-offset-2"
              onClick={() => {
                setCheckError(null);
                if (widgetId.current) window.turnstile?.reset(widgetId.current);
                else setAttempt((n) => n + 1);
              }}
            >
              Try the check again
            </button>
          </div>
        ) : null}

        <Button
          type="submit"
          size="lg"
          className="press w-full rounded-full"
          disabled={pending || navigating || !verified}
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

      {googleEnabled ? (
        <>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or continue with
            <span className="h-px flex-1 bg-border" />
          </div>

          <a
            href={`/api/auth/google${next ? `?next=${encodeURIComponent(next)}` : ""}`}
            className={
              buttonClass({ variant: "outline", size: "lg" }) + " press w-full rounded-full"
            }
            data-testid="button-google"
          >
            <GoogleMark />
            Continue with Google
          </a>
        </>
      ) : null}

      {!isSignup ? (
        <p className="text-center text-sm text-muted-foreground">
          Forgot your password?{" "}
          <Link
            href="/forgot"
            className="font-medium text-primary-text hover:underline"
            data-testid="link-forgot"
          >
            Recover your ID
          </Link>
        </p>
      ) : null}

      <p className="text-center text-sm text-muted-foreground">
        {isSignup ? "Already have an ID? " : "New here? "}
        <Link
          href={isSignup ? "/signin" : "/signup"}
          className="font-medium text-primary-text hover:underline"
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

