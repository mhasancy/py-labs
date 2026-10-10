"use client";

import { useEffect, useActionState } from "react";
import { Loader2, ShieldQuestion } from "lucide-react";
import { updateMySecurityQuestions } from "@/app/actions/auth";
import { Button, Field, Input, Select } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import { SECURITY_QUESTIONS } from "@/lib/security-questions";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { emitXpToast } from "@/components/xp-toast";
import type { FormResult } from "@/lib/scoring";

export function SecurityQuestionsForm({
  configuredKeys,
  passwordEnabled,
}: {
  configuredKeys: string[];
  passwordEnabled: boolean;
}) {
  const [state, submit, pending] = useActionState<FormResult | null, FormData>(
    updateMySecurityQuestions,
    null,
  );
  const first = configuredKeys[0] ?? SECURITY_QUESTIONS[0].key;
  const second = configuredKeys[1] ?? SECURITY_QUESTIONS[1].key;
  const showSuccess = useAutoDismiss(state?.ok ? state : null);

  useEffect(() => {
    if (state?.ok && (state as { xpAwarded?: number }).xpAwarded) {
      const xp = (state as { xpAwarded?: number }).xpAwarded;
      if (xp && xp > 0) {
        emitXpToast(xp, "Security questions added");
      }
    }
  }, [state]);

  return (
    <form action={submit} className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-primary-border bg-accent px-3 py-2 text-sm text-muted-foreground">
        <ShieldQuestion size={16} className="mt-0.5 shrink-0 text-primary-text" />
        Answers are stored as one-way hashes. Choose facts you will remember but
        other people are unlikely to know.
      </p>
      <QuestionField index={1} defaultKey={first} />
      <QuestionField index={2} defaultKey={second} />
      {passwordEnabled ? (
        <Field
          label="Current password"
          hint="Required before recovery answers can be replaced or removed."
        >
          <PasswordInput
            name="current"
            autoComplete="current-password"
            required
            data-testid="input-security-current-password"
          />
        </Field>
      ) : null}

      {state && (state.ok ? showSuccess : true) ? (
        <p
          role={state.ok ? "status" : "alert"}
          className={
            state.ok
              ? "rounded-lg border border-success-border bg-success-subtle px-3 py-2 text-sm font-medium text-success-text"
              : "rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-sm font-medium text-danger-text"
          }
          data-testid="text-security-question-status"
        >
          {state.message}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          size="sm"
          disabled={pending}
          data-testid="button-save-security-questions"
        >
          {pending ? <Loader2 size={14} className="animate-spin" /> : null}
          {configuredKeys.length ? "Replace questions" : "Save questions"}
        </Button>
        {configuredKeys.length ? (
          <Button
            type="submit"
            size="sm"
            variant="ghost"
            name="remove"
            value="1"
            formNoValidate
            disabled={pending}
            data-testid="button-remove-security-questions"
          >
            Remove
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function QuestionField({ index, defaultKey }: { index: 1 | 2; defaultKey: string }) {
  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <Field label={`Question ${index}`}>
        <Select
          name={`question${index}`}
          defaultValue={defaultKey}
          required
          aria-label={`Security question ${index}`}
          data-testid={`select-security-question-${index}`}
          options={SECURITY_QUESTIONS.map((question) => ({
            value: question.key,
            label: question.prompt,
          }))}
        />
      </Field>
      <Field label={`Private answer ${index}`} hint="2–80 characters; capitalisation does not matter.">
        <Input
          name={`answer${index}`}
          autoComplete="off"
          minLength={2}
          maxLength={80}
          required
          data-testid={`input-security-answer-${index}`}
        />
      </Field>
    </div>
  );
}
