"use client";

import { useActionState, useState } from "react";
import { changePassword } from "@/app/actions/auth";
import { Button, Field } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import { PasswordChecklist } from "@/components/password-rules";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import type { ActionResult } from "@/lib/scoring";

const initialState: ActionResult = { ok: false, message: "" };

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(
    changePassword,
    initialState,
  );
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const matchState =
    confirm.length === 0 ? "idle" : confirm === next ? "match" : "mismatch";
  // A successful change clears its confirmation after three seconds.
  const showSuccess = useAutoDismiss(state.ok ? state : null);

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid items-start gap-x-column gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
      <Field label="Current password">
        <PasswordInput
          name="current"
          autoComplete="current-password"
          required
          data-testid="input-current-password"
        />
      </Field>

        <Field label="New password">
          <PasswordInput
            name="next"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={64}
            value={next}
            onChange={(event) => setNext(event.target.value)}
            data-testid="input-new-password"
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
            onChange={(event) => setConfirm(event.target.value)}
            data-testid="input-confirm-new-password"
          />
        </Field>
      </div>

      {next.length > 0 || confirm.length > 0 ? (
        <PasswordChecklist
          password={next}
          matchState={matchState === "idle" ? undefined : matchState}
          testId="change-password-rules"
        />
      ) : null}

      {state.ok && showSuccess ? (
        <p
          className="rounded-md border border-success-border bg-success-subtle px-3 py-2 text-sm text-success-text"
          role="status"
          data-testid="text-change-password-ok"
        >
          Your password has been updated.
        </p>
      ) : null}
      {!state.ok && state.message ? (
        <p
          className="rounded-md border border-danger-border bg-danger-subtle px-3 py-2 text-sm text-danger-text"
          role="alert"
          data-testid="text-change-password-error"
        >
          {state.message}
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={pending || matchState === "mismatch"}
        data-testid="button-change-password"
      >
        {pending ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}
