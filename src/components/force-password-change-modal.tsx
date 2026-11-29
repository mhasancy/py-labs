"use client";

import { useActionState, useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-upgrade-title"
    >
      <div className="max-h-full w-full max-w-lg space-y-5 overflow-y-auto rounded-lg border border-border bg-popover p-6 shadow-card">
        <div className="space-y-2">
          <h2 id="password-upgrade-title" className="text-title">
            Choose a stronger password
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground">
            Your account currently has a 6- or 7-character password. PyLabs now requires passwords to be at least 8
            characters with a mix of uppercase, lowercase, numbers, and symbols. Upgrade it to continue.
          </p>
        </div>

        {state.ok ? (
          <div role="status" className="flex items-center gap-3 rounded-md border border-success-border bg-success-subtle p-4 text-success-text">
            <CheckCircle2 size={20} className="shrink-0" />
            <div>
              <p className="text-base font-semibold">Password upgraded.</p>
              <p className="text-sm">Taking you back to what you were doing.</p>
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
              <Field label="New password">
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
                className="rounded-md border border-danger-border bg-danger-subtle px-3 py-2 text-sm text-danger-text"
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
              {pending ? "Upgrading password" : "Upgrade password and continue"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
