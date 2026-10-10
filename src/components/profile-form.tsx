"use client";

/**
 * Learner-editable profile details. The username remains the permanent login
 * handle, and email addresses are managed through verified Google linking.
 *
 * The stored name is a single field, so the two visible name inputs feed one
 * hidden `name` value rather than changing the persistence contract.
 */
import { useEffect, useActionState, useState } from "react";
import { AlertCircle, AlertTriangle, Loader2, Sparkles } from "lucide-react";
import { Button, Field, Input } from "@/components/ui";
import { UserHandle } from "@/components/user-handle";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import type { FormResult } from "@/lib/scoring";
import { updateMyProfile } from "@/app/actions/auth";
import { validateNameMeaningfulness } from "@/lib/xp/contracts";
import { emitXpToast } from "@/components/xp-toast";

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
  const [confirmedPenalty, setConfirmedPenalty] = useState(false);
  const fullName = `${firstName} ${lastName}`.trim();
  const nameValidation = validateNameMeaningfulness(fullName);
  const isMeaningful = nameValidation.valid;

  // Success clears itself after three seconds; a refusal stays until edited.
  const showSuccess = useAutoDismiss(state?.ok ? state : null);

  const [prevCurrentName, setPrevCurrentName] = useState(currentName);
  if (currentName !== prevCurrentName) {
    setPrevCurrentName(currentName);
    const p = currentName.trim().split(/\s+/);
    setFirstName(p[0] ?? "");
    setLastName(p.slice(1).join(" "));
  }

  useEffect(() => {
    if (state?.ok && (state as { xpDelta?: number }).xpDelta) {
      const delta = (state as { xpDelta?: number }).xpDelta;
      if (delta && delta > 0) {
        emitXpToast(delta, "Profile name updated");
      } else if (delta && delta < 0) {
        emitXpToast(delta, "Profile name changed");
      }
    }
  }, [state]);

  return (
    <form action={submit} className="space-y-4">
      <Field
        label="Your Login ID/Username"
        hint="Usernames are permanent and cannot be changed."
      >
        <p
          className="flex h-10 items-center rounded-lg border border-border bg-muted px-3"
          data-testid="text-profile-username"
        >
          <UserHandle username={username} size="sm" />
        </p>
      </Field>

      <input type="hidden" name="name" value={fullName} readOnly />
      <Field
        label="Display name"
        hint="4–30 characters. Real personal first and last name (English dictionary words, cartoon characters, animals, places, and programming terms are strictly forbidden)."
      >
        <div className="grid gap-3 sm:grid-cols-2">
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
        {nameValidation.isForbidden ? (
          <div
            className="mt-2 rounded-lg border border-danger-border bg-danger-subtle p-3 text-xs text-danger-text space-y-2"
            data-testid="alert-forbidden-name"
          >
            <div className="flex items-start gap-2 font-semibold text-danger-text">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>Not a valid personal name</span>
            </div>
            <p className="text-danger-text leading-relaxed font-medium">
              {nameValidation.reason}
            </p>
            <p className="text-muted-foreground leading-relaxed">
              Names cannot be English dictionary words, Japanese cartoon/anime characters, animals, birds, places, programming keywords, numbers, or keyboard patterns. Words with prepended or appended letters (e.g. FrustratedFI) are also forbidden. Please enter your real personal first and last name.
            </p>
          </div>
        ) : isMeaningful ? (
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-success-text font-medium">
            <Sparkles size={13} /> Meaningful first &amp; last name (+20 XP award on first set)
          </p>
        ) : fullName.length >= 4 ? (
          <div className="mt-2 rounded-lg border border-warning-border bg-warning-subtle p-3 text-xs text-foreground space-y-2">
            <div className="flex items-start gap-2 font-semibold text-warning-text">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>Non-meaningful name penalty warning</span>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              Meaningful names require a realistic first and last name (e.g. &quot;Ada Lovelace&quot;).
              Saving a non-meaningful or single-word handle will deduct <strong>20 XP immediately</strong>,
              plus an ongoing <strong>-5 XP per day</strong> penalty until a meaningful name is set.
            </p>
            <label className="flex items-center gap-2 font-medium cursor-pointer pt-1 text-foreground">
              <input
                type="checkbox"
                checked={confirmedPenalty}
                onChange={(e) => setConfirmedPenalty(e.target.checked)}
                className="rounded border-border text-primary-text focus:ring-primary-border"
                data-testid="checkbox-confirm-penalty"
              />
              <span>I understand and accept the 20 XP deduction and -5 XP/day penalty</span>
            </label>
          </div>
        ) : null}
      </Field>

      <input type="hidden" name="forceProceed" value={confirmedPenalty ? "1" : "0"} />

      <Field
        label="School name (optional)"
        hint="Up to 60 characters. This stays on your profile and is not used to sign in."
      >
        <Input
          name="school"
          defaultValue={currentSchool ?? ""}
          maxLength={60}
          autoComplete="organization"
          placeholder="Your school or learning group"
          data-testid="input-school"
        />
      </Field>

      {state && (state.ok ? showSuccess : true) ? (
        <p
          role={state.ok ? "status" : "alert"}
          className={
            state.ok
              ? "rounded-lg border border-success-border bg-success-subtle px-3 py-2 text-sm font-medium text-success-text"
              : "rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-sm font-medium text-danger-text"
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
