"use client";

/**
 * One lesson's Lab: every task in order, each with its kind. Code tasks run in
 * the shared exercise editor (predict mode for "Predict, then run"); trace
 * tasks use the table. Saves go through `submitExercise` / `checkLabTrace`
 * under the task's `lab:<lessonId>:<taskId>` id. Practice only, no XP.
 */
import { useEffect, useRef, useState } from "react";
import { submitExercise } from "@/app/actions/learn";
import { ExerciseCard, type ServerVerdict } from "@/components/code";
import { Badge } from "@/components/ui";
import { markLearningDirty } from "@/lib/learning-refresh";
import type { ClientLabTask } from "@/lib/exercise-projection";
import { LAB_KIND_INFO, type LabTaskKind } from "@/lib/lab-tasks";
import { TraceTask } from "./trace-task";

export function LabKindBadge({ kind }: { kind: LabTaskKind }) {
  return (
    <Badge tone="primary" data-testid={`lab-kind-${kind}`}>
      {LAB_KIND_INFO[kind].label}
    </Badge>
  );
}

export function LessonLab({
  tasks,
  signedIn,
  initialPassed,
  initialStatuses,
}: {
  tasks: ClientLabTask[];
  signedIn: boolean;
  initialPassed: Record<string, boolean>;
  initialStatuses: Record<string, string>;
}) {
  const [localPassed, setLocalPassed] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // Fresh server progress from a navigation refresh is applied without remounting editors.
  const isPassed = (task: ClientLabTask) => Boolean(initialPassed[task.progressId] || localPassed[task.progressId]);
  const markPassed = (task: ClientLabTask) => {
    setLocalPassed((current) => ({ ...current, [task.progressId]: true }));
    markLearningDirty();
  };
  const passedCount = tasks.filter(isPassed).length;

  return (
    <section className="space-y-2" aria-labelledby="lesson-lab-tasks" data-testid="lesson-lab">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="lesson-lab-tasks" className="text-xl font-semibold tracking-tight">
          Tasks
        </h2>
        <p className="text-sm tabular-nums text-muted-foreground">
          {signedIn ? `${passedCount}/${tasks.length} done` : `${tasks.length} tasks`}
        </p>
      </div>
      {note ? (
        <p className="rounded-lg border border-warning-border bg-warning-subtle px-3 py-2 text-sm" role="status">
          {note}
        </p>
      ) : null}
      <ol className="space-y-2">
        {tasks.map((task, index) => (
          <li key={task.progressId} aria-label={`Task ${index + 1}: ${task.title}`}>
            <p className="m-0 mt-6 text-sm text-muted-foreground">
              Task {index + 1}. {LAB_KIND_INFO[task.kind].instruction}
              {task.rule ? (
                <>
                  {" "}
                  <strong className="text-foreground">Rule:</strong> {task.rule}
                </>
              ) : null}
            </p>
            {task.kind === "trace" && task.trace ? (
              <TraceTask
                task={{ ...task, trace: task.trace }}
                passed={isPassed(task)}
                initialStatus={initialStatuses[task.progressId]}
                signedIn={signedIn}
                badge={<LabKindBadge kind={task.kind} />}
                onPassed={() => markPassed(task)}
              />
            ) : (
              <ExerciseCard
                exercise={task}
                exerciseId={task.progressId}
                title={task.title}
                passed={isPassed(task)}
                initialStatus={initialStatuses[task.progressId]}
                signedIn={signedIn}
                predict={task.kind === "predict"}
                badge={<LabKindBadge kind={task.kind} />}
                onResult={async (result): Promise<ServerVerdict | void> => {
                  if (!signedIn) return;
                  const response = await submitExercise({
                    lessonId: task.progressId,
                    code: result.code,
                    hintsUsed: result.hintsUsed,
                    reportedOutput: result.reportedOutput,
                    solutionViewed: Boolean(result.solutionViewed),
                    ...(result.prediction !== undefined ? { prediction: result.prediction } : {}),
                  });
                  if (!mounted.current) return;
                  if (!response.ok) {
                    setNote(response.message ?? "Practice could not be saved. Please retry.");
                    return;
                  }
                  setNote(null);
                  if (response.data.passed && !result.solutionViewed) markPassed(task);
                  return response.data.verdict;
                }}
              />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
