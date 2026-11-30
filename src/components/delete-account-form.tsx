"use client";

import { useActionState, useState } from "react";
import { deleteAccount } from "@/app/actions/auth";
import { Button } from "@/components/ui";
import type { ActionResult } from "@/lib/scoring";

const initialState: ActionResult = { ok: false, message: "" };

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccount, initialState);
  const [confirmation, setConfirmation] = useState("");
  return (
    <form action={action} className="space-y-3" aria-describedby="account-erasure-description">
      <p id="account-erasure-description" className="text-base leading-relaxed text-muted-foreground">
        Download files you want to keep first. Deletion removes your profile, progress,
        certificates, shares and linked feedback, then signs out every device. Stored
        files enter a monitored deletion queue. This cannot be undone from this account.
        You may be asked to sign in again before continuing.
      </p>
      <label htmlFor="account-erasure-confirmation" className="block text-sm font-medium">
        Type DELETE to confirm account deletion
      </label>
      <input
        id="account-erasure-confirmation" name="confirmation" required maxLength={6}
        value={confirmation} onChange={(event) => setConfirmation(event.target.value)}
        autoComplete="off" spellCheck={false} disabled={pending}
        className="h-11 w-full max-w-56 pointer-fine:h-10 rounded-md border border-border bg-popover px-3 text-base md:text-sm"
      />
      {state.message ? <p role="alert" className="text-sm text-danger-text">{state.message}</p> : null}
      <Button type="submit" variant="danger-outline" disabled={pending || confirmation !== "DELETE"}
        data-testid="button-delete-account">
        {pending ? "Deleting account…" : "Permanently delete my account"}
      </Button>
      <p role="status" aria-live="polite" className="sr-only">{pending ? "Account deletion in progress." : ""}</p>
    </form>
  );
}
