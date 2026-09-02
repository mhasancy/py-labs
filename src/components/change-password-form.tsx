"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { changePassword } from "@/app/actions/auth";
import { Button, Field } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import {
  PasswordChecklist,
  PASSWORD_HINT,
} from "@/components/password-rules";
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

  return (
    <form action={formAction} className="space-y-4">
      <Field label="Current password">
        <PasswordInput
          name="current"
          autoComplete="current-password"
          required
          data-testid="input-current-password"
        />
      </Field>

      <Field label="New password" hint={PASSWORD_HINT}>
        <PasswordInput
          name="next"
          autoComplete="new-password"
          required
          minLength={6}
          maxLength={12}
          value={next}
          onChange={(event) => setNext(event.target.value)}
          data-testid="input-new-password"
        />
      </Field>
      {next.length > 0 ? (
        <PasswordChecklist
          password={next}
          testId="change-password-rules"
        />
      ) : null}

      <Field
        label="Confirm new password"
        hint={
          matchState === "match"
            ? "Passwords match."
            : matchState === "mismatch"
              ? "Does not match the new password yet."
              : undefined
        }
      >
        <PasswordInput
          name="confirm"
          autoComplete="new-password"
          required
          minLength={6}
          maxLength={12}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          data-testid="input-confirm-new-password"
        />
      </Field>
      {matchState !== "idle" ? (
        <p
          role="status"
          className={`flex items-center gap-1.5 text-xs font-medium ${
            matchState === "match" ? "text-good" : "text-bad"
          }`}
          data-testid="text-confirm-status"
        >
          {matchState === "match" ? (
            <>
              <CheckCircle2 size={13} /> Passwords match
            </>
          ) : (
            <>
              <XCircle size={13} /> Passwords do not match yet
            </>
          )}
        </p>
      ) : null}

      {state.ok ? (
        <p
          className="rounded-lg border border-good/30 bg-good/10 px-3 py-2 text-sm text-good"
          role="status"
          data-testid="text-change-password-ok"
        >
          Your password has been updated.
        </p>
      ) : null}
      {!state.ok && state.message ? (
        <p
          className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad"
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
