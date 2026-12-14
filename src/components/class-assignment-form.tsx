"use client";

/**
 * The teacher's "Set work" form on a class page (plan T8). The server page
 * passes plain option lists, so no curriculum reaches the browser bundle.
 */
import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button, Field, Input } from "@/components/ui";
import { Select, type SelectOption } from "@/components/ui-select";
import { addClassAssignmentAction, type ClassFormState } from "@/app/actions/classes";

export function ClassAssignmentForm({
  classId,
  kinds,
  targets,
  noteMax,
}: {
  classId: number;
  kinds: SelectOption[];
  targets: Record<string, SelectOption[]>;
  noteMax: number;
}) {
  const [state, submit, pending] = useActionState<ClassFormState | null, FormData>(addClassAssignmentAction, null);
  const [kind, setKind] = useState(kinds[0]?.value ?? "lesson");
  return (
    <form action={submit} className="space-y-3" data-testid="form-class-assignment">
      <input type="hidden" name="classId" value={classId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type of work">
          <Select name="kind" options={kinds} value={kind} onValueChange={setKind} data-testid="select-assignment-kind" />
        </Field>
        <Field label="Which one">
          <Select
            key={kind}
            name="targetId"
            options={targets[kind] ?? []}
            required
            placeholder="Choose"
            data-testid="select-assignment-target"
          />
        </Field>
        <Field label="Due date" hint="Optional. Learners see it on their dashboard from two weeks before.">
          <Input type="date" name="dueOn" data-testid="input-assignment-due" />
        </Field>
        <Field label="Note for learners" hint={`Optional, up to ${noteMax} characters.`}>
          <Input name="note" maxLength={noteMax} autoComplete="off" data-testid="input-assignment-note" />
        </Field>
      </div>
      <Button type="submit" size="sm" disabled={pending} data-testid="button-add-assignment">
        {pending ? <Loader2 size={14} className="animate-spin" /> : null}
        Set work
      </Button>
      {state ? (
        <p
          role={state.ok ? "status" : "alert"}
          className={state.ok ? "text-sm font-medium text-success-text" : "text-sm font-medium text-danger-text"}
          data-testid="text-assignment-status"
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
