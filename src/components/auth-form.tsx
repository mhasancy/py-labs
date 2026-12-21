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
import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "@/components/link";
import { Button, buttonClass, Field, Input, Spinner } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import { GoogleMark } from "@/components/google-mark";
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

/**
 * Where to go after signing in: the `next` in the address, read in the browser.
 * The server renders the form without it, so every /signin?next=... link shares
 * one stored page (src/lib/guest-html-cache.ts, CPU limit work 2026-12-21), and
 * the field appears once the page has hydrated. The server action validates the
 * value (safeInternalDestination), so a forged one still lands on the dashboard.
 */
const noSubscription = () => () => {};
const nextFromAddress = () => new URLSearchParams(window.location.search).get("next") ?? "";
const noNextOnServer = () => "";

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
  googleEnabled = false,
  turnstileSiteKey,
  error,
}: {
  mode: "signin" | "signup";
  action: Action;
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
  const next = useSyncExternalStore(noSubscription, nextFromAddress, noNextOnServer);
  const navigating = state?.ok === true;
  const widgetBox = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | undefined>(undefined);
  const [verified, setVerified] = useState(!turnstileSiteKey);
  // Why the check is not usable (script blocked, timeout, widget error). Without this the form shows an empty box and a dead button.
  const [checkError, setCheckError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The check shows itself only when Cloudflare needs a press; until then it takes no room.
  const [interactive, setInteractive] = useState(false);
  // Explicit render: the script is added once, then one widget lives inside the form so its token is posted with it.
  useEffect(() => {
    if (!turnstileSiteKey) return;
    let cancelled = false;
    const mount = () => {
      if (cancelled || !widgetBox.current || !window.turnstile || widgetId.current) return;
      widgetId.current = window.turnstile.render(widgetBox.current, {
        sitekey: turnstileSiteKey,
        // Full form width when it has to be seen, nothing at all when it does not.
        size: "flexible",
        appearance: "interaction-only",
        "before-interactive-callback": () => setInteractive(true),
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
  const checking = Boolean(turnstileSiteKey) && !verified && !checkError;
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
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-page">{isSignup ? "Create your ID" : "Welcome back"}</h1>
        <p className="text-base text-muted-foreground">
          {isSignup ? "Already have an ID? " : "New here? "}
          <Link href={isSignup ? "/signin" : "/signup"} className="text-link">
            {isSignup ? "Sign in" : "Create a free ID"}
          </Link>
        </p>
      </div>

      {error && ERRORS[error] ? (
        <p
          role="alert"
          className="rounded-md border border-danger-border bg-danger-subtle px-3 py-2 text-sm text-danger-text"
          data-testid="text-oauth-error"
        >
          {ERRORS[error]}
        </p>
      ) : null}

      <form action={submit} className="space-y-4">
        {next ? <input type="hidden" name="next" value={next} /> : null}

        {isSignup ? (
          <>
            <Field label="Username" note="4 to 15: a-z, 0-9, . _ - (letter first)" noteId="signup-username-rule">
              <Input
                name="username"
                autoComplete="username"
                pattern={"[A-Za-z][A-Za-z0-9._\\-]{3,14}"}
                minLength={4}
                maxLength={15}
                required
                title="Start with a letter. Use 4 to 15 letters, digits, dots, hyphens or underscores."
                aria-describedby="signup-username-rule"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                data-testid="input-username"
              />
            </Field>
            <Field label="Full name" note="Shown on certificates and boards" noteId="signup-name-use">
              <input type="hidden" name="name" value={fullName} readOnly />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  autoComplete="given-name"
                  aria-label="First name"
                  aria-describedby="signup-name-use"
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

        <div className={isSignup ? "grid gap-4 sm:grid-cols-2 sm:gap-3" : "relative"}>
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
          {/* After the field, so Tab goes from the username to the password; beside its label from sm. */}
          {isSignup ? null : (
            <div className="pointer-events-none mt-1.5 flex text-sm sm:absolute sm:-top-3 sm:right-0 sm:mt-0 sm:h-11 sm:items-center">
              <Link href="/forgot" className="text-link pointer-events-auto inline-flex min-h-6 items-center" data-testid="link-forgot">
                Forgot your password?
              </Link>
            </div>
          )}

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
            className="rounded-md border border-danger-border bg-danger-subtle px-3 py-2 text-sm text-danger-text"
            data-testid="text-auth-error"
          >
            {state.message}
          </p>
        ) : null}

        {navigating ? (
          <p
            role="status"
            aria-live="polite"
            className="rounded-md border border-success-border bg-success-subtle px-3 py-2 text-sm text-success-text"
            data-testid="text-auth-success"
          >
            {isSignup
              ? "Your ID was created. Opening your account…"
              : "Signed in. Opening your dashboard…"}
          </p>
        ) : null}

        {turnstileSiteKey && checkError && !verified ? (
          <div
            role="alert"
            className="space-y-2 rounded-md border border-warning-border bg-warning-subtle px-3 py-2 text-sm"
            data-testid="turnstile-error"
          >
            <p>
              The security check could not load, so sign-in is paused. Turn off any ad or tracking blocker for this site, or try
              another browser{googleEnabled ? ", or continue with Google below" : ""}. (Code: {checkError})
            </p>
            <button
              type="button"
              className="text-link font-semibold"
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

        <div>
          {turnstileSiteKey ? (
            <div ref={widgetBox} data-testid="turnstile-widget" className={interactive ? "mb-4 min-h-[65px] w-full" : "w-full"} />
          ) : null}
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={pending || navigating || !verified}
            data-testid="button-submit-auth"
          >
            {pending || navigating || (checking && !interactive) ? (
              <Spinner />
            ) : null}
            {navigating
              ? isSignup
                ? "ID created. Signing you in…"
                : "Signed in. Opening dashboard…"
              : checking
                ? interactive
                  ? "Confirm the check above"
                  : "Checking your browser…"
                : isSignup
                  ? "Create my ID"
                  : "Sign in"}
          </Button>
        </div>
      </form>

      {googleEnabled ? (
        <>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or
            <span className="h-px flex-1 bg-border" />
          </div>

          {/* A form, not a link: crawlers follow links, and each start pays a D1 rate-limit write. */}
          <form method="post" action="/api/auth/google">
            {next ? <input type="hidden" name="next" value={next} /> : null}
            <button
              type="submit"
              className={
                buttonClass({ variant: "outline", size: "lg" }) + " w-full"
              }
              data-testid="button-google"
            >
              <GoogleMark />
              Continue with Google
            </button>
          </form>
        </>
      ) : null}

    </div>
  );
}

/**
 * The password policy checklist lives in `password-rules.tsx` so the change
 * password and reset forms can show the identical list.
 */

