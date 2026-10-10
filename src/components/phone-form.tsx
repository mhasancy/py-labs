"use client";

/**
 * Add, replace or clear the optional recovery number. A number is not written
 * to the account until its one-time verification code is confirmed.
 */
import { useEffect, useActionState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button, Field, Input } from "@/components/ui";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { emitXpToast } from "@/components/xp-toast";
import type { FormResult } from "@/lib/scoring";
import {
  confirmPhoneVerification,
  removeMyPhone,
  startPhoneVerification,
  type PhoneVerificationStart,
} from "@/app/actions/auth";

export function PhoneForm({
  currentPhone,
  unverifiedPhone = null,
}: {
  currentPhone: string | null;
  unverifiedPhone?: string | null;
}) {
  const [start, startSubmit, startPending] = useActionState<
    PhoneVerificationStart | null,
    FormData
  >(
    startPhoneVerification,
    null,
  );
  const [confirm, confirmSubmit, confirmPending] = useActionState<
    FormResult | null,
    FormData
  >(
    confirmPhoneVerification,
    null,
  );
  const [removed, removeSubmit, removePending] = useActionState<
    FormResult | null,
    FormData
  >(
    removeMyPhone,
    null,
  );

  // Transient successes clear themselves; the OTP form stays until it is used.
  const showStart = useAutoDismiss(start);
  const showConfirmSuccess = useAutoDismiss(confirm?.ok ? confirm : null);
  const showRemoved = useAutoDismiss(removed);

  useEffect(() => {
    if (confirm?.ok && (confirm as { xpAwarded?: number }).xpAwarded) {
      const xp = (confirm as { xpAwarded?: number }).xpAwarded;
      if (xp && xp > 0) {
        emitXpToast(xp, "Phone number verified");
      }
    }
  }, [confirm]);

  return (
    <div className="space-y-4">
      {currentPhone ? (
        <p className="flex items-center gap-1.5 text-sm font-medium text-success-text">
          <CheckCircle2 size={15} /> Verified recovery number
        </p>
      ) : null}
      <form action={startSubmit} className="space-y-4">
        <Field
          label={currentPhone ? "Replace phone number" : "Recovery phone number"}
          hint="Optional. Enter a number that can receive SMS. It becomes a recovery method only after you verify the code we send."
        >
          <Input
            name="phone"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+880 1712-345678"
            defaultValue={currentPhone ?? unverifiedPhone ?? ""}
            required
            data-testid="input-phone"
          />
        </Field>
        <p className="-mt-2 text-xs text-muted-foreground">
          Use an international number such as <span className="font-mono">+880 1712-345678</span>.
          Standard SMS charges from your operator may apply.
        </p>
        <Button
          type="submit"
          size="sm"
          disabled={startPending}
          data-testid="button-save-phone"
        >
          {startPending ? <Loader2 size={14} className="animate-spin" /> : null}
          Send verification code
        </Button>
      </form>

      {!currentPhone && unverifiedPhone ? (
        <p className="rounded-lg border border-warning-border bg-warning-subtle px-3 py-2 text-xs font-medium text-warning-text">
          A number from an older version is on this profile but is not trusted
          for recovery. Send and confirm a code to verify it.
        </p>
      ) : null}

      {start && showStart ? (
        <p
          role={start.ok ? "status" : "alert"}
          className={
            start.ok
              ? "rounded-lg border border-success-border bg-success-subtle px-3 py-2 text-sm font-medium text-success-text"
              : "rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-sm font-medium text-danger-text"
          }
          data-testid="text-phone-status"
        >
          {start.message}
        </p>
      ) : null}

      {confirm?.ok && showConfirmSuccess ? (
        <p
          role="status"
          className="rounded-lg border border-success-border bg-success-subtle px-3 py-2 text-sm font-medium text-success-text"
          data-testid="text-phone-verify-status"
        >
          {confirm.message}
        </p>
      ) : null}

      {confirm?.ok ? null : start?.ok && start.stage === "code" ? (
        <form action={confirmSubmit} className="space-y-3 rounded-lg border border-border bg-muted p-4">
          <Field
            label="Verification code"
            hint={`Six digits sent to ${start.maskedPhone}. The code expires in ten minutes.`}
          >
            <Input
              name="code"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              placeholder="••••••"
              className="tracking-[0.35em]"
              data-testid="input-phone-otp"
            />
          </Field>
          {confirm && !confirm.ok ? (
            <p
              role="alert"
              className="text-sm font-medium text-danger-text"
              data-testid="text-phone-verify-status"
            >
              {confirm.message}
            </p>
          ) : null}
          <Button
            type="submit"
            size="sm"
            disabled={confirmPending}
            data-testid="button-verify-phone"
          >
            {confirmPending ? <Loader2 size={14} className="animate-spin" /> : null}
            Verify number
          </Button>
        </form>
      ) : null}

      {currentPhone ? (
        <form action={removeSubmit} className="space-y-2">
          <Button
            type="submit"
            size="sm"
            variant="ghost"
            disabled={removePending}
            data-testid="button-remove-phone"
          >
            {removePending ? <Loader2 size={14} className="animate-spin" /> : null}
            Remove verified number
          </Button>
        </form>
      ) : null}
      {/* Outside the form: a successful removal revalidates the page, which
          clears currentPhone and unmounts the form before the learner could
          read the confirmation. */}
      {removed && showRemoved ? (
        <p
          role={removed.ok ? "status" : "alert"}
          className={removed.ok ? "text-sm font-medium text-success-text" : "text-sm font-medium text-danger-text"}
          data-testid="text-phone-remove-status"
        >
          {removed.message}
        </p>
      ) : null}
    </div>
  );
}
