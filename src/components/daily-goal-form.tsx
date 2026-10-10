"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input } from "@/components/ui";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { emitXpToast } from "@/components/xp-toast";
import { updateDailyGoal } from "@/app/actions/learn";

type DailyGoalFormProps = {
  initialGoal: number;
  compact?: boolean;
};

export function DailyGoalForm({
  initialGoal,
  compact = false,
}: DailyGoalFormProps) {
  const [goal, setGoal] = useState(String(initialGoal));
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  // Success clears itself after three seconds, like the profile save message.
  const showSuccess = useAutoDismiss(status?.ok ? status : null);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedGoal = Number(goal);
    if (!Number.isInteger(parsedGoal) || parsedGoal < 1 || parsedGoal > 10) {
      setStatus({ ok: false, message: "Choose a whole number from 1 to 10." });
      return;
    }

    setStatus(null);
    startTransition(async () => {
      const result = await updateDailyGoal(parsedGoal);
      if (!result.ok) {
        setStatus({ ok: false, message: result.message });
        return;
      }
      if (result.data?.xpAwarded && result.data.xpAwarded > 0) {
        emitXpToast(result.data.xpAwarded, "Daily goal set");
      }
      setGoal(String(parsedGoal));
      setStatus({ ok: true, message: "Goal updated." });
      router.refresh();
    });
  };

  return (
    <form
      onSubmit={submit}
      className={compact ? "flex flex-wrap items-center gap-2" : "space-y-3"}
    >
      {compact ? (
        <>
          <label htmlFor="daily-goal" className="text-sm font-medium text-foreground">
            Daily goal
          </label>
          <Input
            id="daily-goal"
            type="number"
            min={1}
            max={10}
            step={1}
            inputMode="numeric"
            value={goal}
            onChange={(event) => setGoal(event.target.value)}
            className="h-8 w-14 text-center"
            data-testid="input-daily-goal"
          />
          <span className="whitespace-nowrap text-sm text-muted-foreground">
            activities
          </span>
          <Button
            type="submit"
            size="sm"
            disabled={isPending}
            className="ml-auto"
            data-testid="button-save-daily-goal"
          >
            {isPending ? "Saving…" : "Update"}
          </Button>
        </>
      ) : (
        <>
          <Field label="Daily goal" htmlFor="daily-goal" hint="1–10 activities">
            <Input
              id="daily-goal"
              type="number"
              min={1}
              max={10}
              step={1}
              inputMode="numeric"
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              data-testid="input-daily-goal"
            />
          </Field>
          <Button
            type="submit"
            size="sm"
            disabled={isPending}
            data-testid="button-save-daily-goal"
          >
            {isPending ? "Saving…" : "Update"}
          </Button>
        </>
      )}
      {status && (status.ok ? showSuccess : true) ? (
        <p
          className={
            status.ok
              ? "basis-full rounded-lg border border-success-border bg-success-subtle px-3 py-2 text-sm font-medium text-success-text"
              : "basis-full rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-sm font-medium text-danger-text"
          }
          role={status.ok ? "status" : "alert"}
          data-testid="text-daily-goal-status"
        >
          {status.message}
        </p>
      ) : null}
    </form>
  );
}
