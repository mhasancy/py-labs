"use client";

/**
 * One lesson's Lab: every task in order, each with its kind. Code tasks run in
 * the shared exercise editor (predict mode for "Predict, then run"); trace
 * tasks use the table. Saves go through `submitExercise` / `checkLabTrace`
 * under the task's `lab:<lessonId>:<taskId>` id. Practice only, no XP.
 */
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { CheckDraw } from "@/components/motion";
import { motionPaused } from "@/components/motion/preferences";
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
    <section
      className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10"
      aria-labelledby="lesson-lab-tasks"
      data-testid="lesson-lab"
    >
      <TaskRail tasks={tasks} isPassed={isPassed} signedIn={signedIn} />
      <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="lesson-lab-tasks" className="text-2xl font-bold tracking-tight">
          Tasks
        </h2>
        <p className="font-mono text-sm tabular-nums text-muted-foreground">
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
          <li
            key={task.progressId}
            id={`lab-task-${index + 1}`}
            className="scroll-mt-28"
            aria-label={`Task ${index + 1}: ${task.title}`}
          >
            <p className="m-0 mt-8 text-sm text-muted-foreground">
              <span className="font-mono text-xs font-medium text-primary-text">Task {String(index + 1).padStart(2, "0")}</span>{" "}
              <span className="sr-only">.</span>
              {LAB_KIND_INFO[task.kind].instruction}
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
      </div>
    </section>
  );
}

/**
 * The Lab's task list (the left column of the Run it Lab): every task with
 * its kind and a tick that draws when it passes; the task being worked on is
 * lit. Sticky from `lg`, a compact list above the tasks below it. Links are
 * in-page anchors, so they work before hydration.
 */
function TaskRail({
  tasks,
  isPassed,
  signedIn,
}: {
  tasks: ClientLabTask[];
  isPassed: (task: ClientLabTask) => boolean;
  signedIn: boolean;
}) {
  const [active, setActive] = useState(1);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number(entry.target.id.replace("lab-task-", "")));
        }
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    tasks.forEach((_, index) => {
      const node = document.getElementById(`lab-task-${index + 1}`);
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, [tasks]);

  const go = (event: MouseEvent<HTMLAnchorElement>, number: number) => {
    const node = document.getElementById(`lab-task-${number}`);
    if (!node) return;
    event.preventDefault();
    setActive(number);
    node.scrollIntoView({ behavior: motionPaused() ? "auto" : "smooth", block: "start" });
  };

  return (
    <nav aria-label="Lab tasks" className="lg:sticky lg:top-[calc(var(--nav-h)+1.5rem)] lg:self-start" data-testid="lab-task-rail">
      <div className="overflow-hidden rounded-xl border border-border bg-popover shadow-card">
        <p className="border-b border-border-subtle px-4 py-2.5 font-mono text-xs text-muted-foreground">tasks</p>
        <ol className="divide-y divide-border-subtle">
          {tasks.map((task, index) => {
            const number = index + 1;
            const passed = signedIn && isPassed(task);
            return (
              <li key={task.progressId}>
                <a
                  href={`#lab-task-${number}`}
                  onClick={(event) => go(event, number)}
                  aria-current={active === number ? "step" : undefined}
                  className={
                    active === number
                      ? "flex items-center gap-3 bg-primary-subtle px-4 py-2.5 text-sm"
                      : "flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-(--motion-quick) ease-crisp hover:bg-muted"
                  }
                >
                  <span
                    className={
                      passed
                        ? "relative flex size-5 shrink-0 items-center justify-center rounded-full border border-success-border bg-success-subtle text-success-text"
                        : "relative flex size-5 shrink-0 items-center justify-center rounded-full border border-border font-mono text-3xs text-muted-foreground"
                    }
                  >
                    {/* Always mounted, so a pass draws the tick. */}
                    <CheckDraw checked={passed} className="absolute size-3.5" />
                    {passed ? null : number}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{task.title}</span>
                    <span className="block text-xs text-muted-foreground">{LAB_KIND_INFO[task.kind].label}</span>
                  </span>
                  <span className="sr-only">{passed ? ", passed" : ""}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
