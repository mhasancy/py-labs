"use client";

import { useActionState, useEffect, useState } from "react";
import { ShieldAlert, KeyRound, CheckCircle2 } from "lucide-react";
import { changePassword } from "@/app/actions/auth";
import { Button, Field } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import { PasswordChecklist } from "@/components/password-rules";
import type { ActionResult } from "@/lib/scoring";
import { readCookie, writeCookie } from "@/lib/browser-cookie";

const initialState: ActionResult = { ok: false, message: "" };

export function ForcePasswordChangeModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    changePassword,
    initialState,
  );
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      const hasCookie = readCookie("pylabs_require_password_upgrade") === "1";
      const hasParam = typeof window !== "undefined" && window.location.search.includes("upgrade_password=1");
      if (hasCookie || hasParam) {
        setIsOpen(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const matchState =
    confirm.length === 0 ? "idle" : confirm === next ? "match" : "mismatch";

  useEffect(() => {
    if (state.ok) {
      // Clear cookie
      writeCookie("pylabs_require_password_upgrade=; path=/; max-age=0; SameSite=Lax");
      const timer = setTimeout(() => {
        setIsOpen(false);
        // Remove query param if present without full reload
        if (typeof window !== "undefined" && window.location.search.includes("upgrade_password=1")) {
          const url = new URL(window.location.href);
          url.searchParams.delete("upgrade_password");
          window.history.replaceState({}, "", url.toString());
        }
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [state.ok]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/70 p-4 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-upgrade-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-5">
        <div className="flex items-start gap-3.5">
          <span className="rounded-xl bg-warning-subtle p-2.5 text-warning-text shrink-0">
            <ShieldAlert size={22} />
          </span>
          <div className="space-y-1">
            <h2 id="password-upgrade-title" className="text-lg font-bold text-foreground">
              Password Security Upgrade Required
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Your account currently has a 6- or 7-character password. PyLabs now requires passwords to be at least 8 characters with a mix of uppercase, lowercase, numbers, and symbols. Please upgrade your password to continue.
            </p>
          </div>
        </div>

        {state.ok ? (
          <div className="flex items-center gap-3 rounded-xl border border-success-border bg-success-subtle p-4 text-success-text">
            <CheckCircle2 size={20} className="shrink-0" />
            <div>
              <p className="text-sm font-semibold">Password upgraded successfully!</p>
              <p className="text-xs text-success-text">Redirecting to your account…</p>
            </div>
          </div>
        ) : (
          <form action={formAction} className="space-y-4">
            <Field label="Current password">
              <PasswordInput
                name="current"
                autoComplete="current-password"
                required
                data-testid="input-upgrade-current-password"
              />
            </Field>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="New password (8+ chars)">
                <PasswordInput
                  name="next"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={64}
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                  data-testid="input-upgrade-new-password"
                />
              </Field>
              <Field label="Confirm new password">
                <PasswordInput
                  name="confirm"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={64}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  data-testid="input-upgrade-confirm-password"
                />
              </Field>
            </div>

            {next.length > 0 || confirm.length > 0 ? (
              <PasswordChecklist
                password={next}
                matchState={matchState === "idle" ? undefined : matchState}
                testId="upgrade-password-rules"
              />
            ) : null}

            {state.message && (
              <p
                className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-xs text-danger-text"
                role="alert"
              >
                {state.message}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={pending || matchState === "mismatch"}
              data-testid="button-upgrade-password"
            >
              <KeyRound size={14} />
              {pending ? "Upgrading password…" : "Upgrade Password & Continue"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
