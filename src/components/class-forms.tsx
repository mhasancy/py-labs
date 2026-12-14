"use client";

/**
 * The two class forms that answer in words: make a class and join one with a
 * code. Leaving, removing and deleting are plain server forms on the pages.
 */
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button, Field, Input } from "@/components/ui";
import { createClassAction, joinClassAction, type ClassFormState } from "@/app/actions/classes";

function Status({ state, testId }: { state: ClassFormState | null; testId: string }) {
  if (!state) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={state.ok ? "text-sm font-medium text-success-text" : "text-sm font-medium text-danger-text"}
      data-testid={testId}
    >
      {state.message}
    </p>
  );
}

export function JoinClassForm() {
  const [state, submit, pending] = useActionState<ClassFormState | null, FormData>(joinClassAction, null);
  return (
    <form action={submit} className="space-y-3">
      <Field
        label="Class code"
        hint="Your teacher will see your name, username, the lessons you complete, your best quiz scores and your Lab tasks solved. If the teacher turns on the class board, classmates see your short name and season XP unless you turn off Show me on the leaderboard. You can leave a class at any time."
      >
        <Input
          name="code"
          required
          maxLength={12}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="font-mono uppercase"
          data-testid="input-class-code"
        />
      </Field>
      <Button type="submit" size="sm" disabled={pending} data-testid="button-join-class">
        {pending ? <Loader2 size={14} className="animate-spin" /> : null}
        Join class
      </Button>
      <Status state={state} testId="text-join-class-status" />
    </form>
  );
}

export function CreateClassForm({ maxLength }: { maxLength: number }) {
  const [state, submit, pending] = useActionState<ClassFormState | null, FormData>(createClassAction, null);
  return (
    <form action={submit} className="space-y-3">
      <Field label="Class name" hint="Learners see this name when they join.">
        <Input name="name" required maxLength={maxLength} autoComplete="off" data-testid="input-class-name" />
      </Field>
      <Button type="submit" size="sm" variant="outline" disabled={pending} data-testid="button-create-class">
        {pending ? <Loader2 size={14} className="animate-spin" /> : null}
        Create class
      </Button>
      <Status state={state} testId="text-create-class-status" />
    </form>
  );
}
