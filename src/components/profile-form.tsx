"use client";

/**
 * Learner-editable profile details. The username remains the permanent login
 * handle, and email addresses are managed through verified Google linking.
 *
 * The stored name is a single field, so the two visible name inputs feed one
 * hidden `name` value rather than changing the persistence contract.
 */
import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button, Field, Input } from "@/components/ui";
import { UserHandle } from "@/components/user-handle";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import type { FormResult } from "@/lib/scoring";
import { updateMyProfile } from "@/app/actions/auth";

export function ProfileNameForm({
  currentName,
  currentSchool,
  username,
}: {
  currentName: string;
  currentSchool: string | null;
  username: string;
}) {
  const [state, submit, pending] = useActionState<FormResult | null, FormData>(
    updateMyProfile,
    null,
  );

  const parts = currentName.trim().split(/\s+/);
  const [firstName, setFirstName] = useState(parts[0] ?? "");
  const [lastName, setLastName] = useState(parts.slice(1).join(" "));
  const fullName = `${firstName} ${lastName}`.trim();

  // Success clears itself after three seconds; a refusal stays until edited.
  const showSuccess = useAutoDismiss(state?.ok ? state : null);

  const [prevCurrentName, setPrevCurrentName] = useState(currentName);
  if (currentName !== prevCurrentName) {
    setPrevCurrentName(currentName);
    const p = currentName.trim().split(/\s+/);
    setFirstName(p[0] ?? "");
    setLastName(p.slice(1).join(" "));
  }

  return (
    <form action={submit} className="space-y-4">
      <div className="grid items-start gap-x-column gap-y-4 sm:grid-cols-2">
      <Field
        label="Your login ID or username"
        hint="Usernames are permanent and cannot be changed."
      >
        <p
          className="flex h-11 items-center rounded-md border border-border bg-muted px-3 pointer-fine:h-10"
          data-testid="text-profile-username"
        >
          <UserHandle username={username} size="sm" />
        </p>
      </Field>

      <input type="hidden" name="name" value={fullName} readOnly />
      <Field
        label="Institute name (optional)"
        hint="Up to 60 characters. This stays on your profile and is not used to sign in."
      >
        <Input
          name="school"
          defaultValue={currentSchool ?? ""}
          maxLength={60}
          autoComplete="organization"
          placeholder="Your institute or learning group"
          data-testid="input-school"
        />
      </Field>
      </div>

      <Field
        label="Display name"
        hint="4–30 characters. Shown on your profile and certificates. Leaderboards show your first name and last initial."
      >
        <div className="grid gap-x-column gap-y-3 sm:grid-cols-2">
          <Input
            aria-label="First name"
            placeholder="First name"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            required
            minLength={2}
            maxLength={30}
            autoComplete="given-name"
            data-testid="input-first-name"
          />
          <Input
            aria-label="Last name"
            placeholder="Last name"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            required
            minLength={2}
            maxLength={30}
            autoComplete="family-name"
            data-testid="input-last-name"
          />
        </div>
      </Field>

      {state && (state.ok ? showSuccess : true) ? (
        <p
          role={state.ok ? "status" : "alert"}
          className={
            state.ok
              ? "rounded-md border border-success-border bg-success-subtle px-3 py-2 text-sm font-medium text-success-text"
              : "rounded-md border border-danger-border bg-danger-subtle px-3 py-2 text-sm font-medium text-danger-text"
          }
          data-testid="text-profile-status"
        >
          {state.message}
        </p>
      ) : null}

      <Button
        type="submit"
        size="sm"
        disabled={pending}
        data-testid="button-save-profile"
      >
        {pending ? <Loader2 size={14} className="animate-spin" /> : null}
        Save profile
      </Button>
    </form>
  );
}
