"use client";

/**
 * Learner-editable profile details. The username remains the permanent login
 * handle, and email addresses are managed through verified Google linking.
 */
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button, Field, Input } from "@/components/ui";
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

  return (
    <form action={submit} className="space-y-4">
      <Field label="Your ID" hint="Usernames are permanent and cannot be changed.">
        <Input value={`@${username}`} readOnly disabled className="font-mono" />
      </Field>
      <Field label="Display name" hint="2–60 characters. Shown on the leaderboard, certificates and your profile.">
        <Input
          name="name"
          defaultValue={currentName}
          required
          minLength={2}
          maxLength={60}
          autoComplete="name"
          data-testid="input-display-name"
        />
      </Field>
      <Field
        label="School name (optional)"
        hint="Up to 100 characters. This stays on your profile and is not used to sign in."
      >
        <Input
          name="school"
          defaultValue={currentSchool ?? ""}
          maxLength={100}
          autoComplete="organization"
          placeholder="Your school or learning group"
          data-testid="input-school"
        />
      </Field>

      {state ? (
        <p
          role={state.ok ? "status" : "alert"}
          className={
            state.ok
              ? "rounded-lg border border-good/30 bg-good/10 px-3 py-2 text-sm font-medium text-good"
              : "rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-sm font-medium text-bad"
          }
          data-testid="text-profile-status"
        >
          {state.message}
        </p>
      ) : null}

      <Button type="submit" size="sm" disabled={pending} data-testid="button-save-profile">
        {pending ? <Loader2 size={14} className="animate-spin" /> : null}
        Save profile
      </Button>
    </form>
  );
}
