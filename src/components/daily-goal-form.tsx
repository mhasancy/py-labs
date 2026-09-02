"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input } from "@/components/ui";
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
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedGoal = Number(goal);
    if (!Number.isInteger(parsedGoal) || parsedGoal < 1 || parsedGoal > 10) {
      setMessage("Choose a whole number from 1 to 10.");
      return;
    }

    setMessage("");
    startTransition(async () => {
      const result = await updateDailyGoal(parsedGoal);
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setGoal(String(parsedGoal));
      setMessage("Goal updated.");
      router.refresh();
    });
  };

  return (
    <form
      onSubmit={submit}
      className={compact ? "flex flex-wrap items-end gap-2" : "space-y-3"}
    >
      <div className={compact ? "w-28" : undefined}>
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
      </div>
      <Button
        type="submit"
        size="sm"
        disabled={isPending}
        data-testid="button-save-daily-goal"
      >
        {isPending ? "Saving…" : "Update"}
      </Button>
      {message ? (
        <p
          className="basis-full text-xs text-muted-fg"
          role="status"
          data-testid="text-daily-goal-status"
        >
          {message}
        </p>
      ) : null}
    </form>
  );
}
