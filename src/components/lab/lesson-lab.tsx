"use client";

/**
 * One lesson's Lab: every task in order, each with its kind. Code tasks run in
 * the shared exercise editor (predict mode for "Predict, then run"); trace
 * tasks use the table. Saves go through `submitExercise` / `checkLabTrace`
 * under the task's `lab:<lessonId>:<taskId>` id. Practice only, no XP.
 * A visitor without an account can write and check every task too: the
 * server checks without saving (`checkLabTaskAsGuest`) and this browser
 * keeps the ticks (`src/lib/guest-practice.ts`).
 */
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ChevronDown } from "lucide-react";
import { CheckDraw } from "@/components/motion";
import { motionPaused } from "@/components/motion/preferences";
import { checkLabTaskAsGuest, submitExercise } from "@/app/actions/learn";
import { emitBadgeEarned } from "@/components/xp-toast";
import { ExerciseCard, type ServerVerdict } from "@/components/code";
import { offersArrange } from "@/lib/lab-tasks";
import { Badge, Callout } from "@/components/ui";
import { markLearningDirty } from "@/lib/learning-refresh";
import { readGuestPractice, rememberGuestPass } from "@/lib/guest-practice";
import type { ClientLabTask } from "@/lib/exercise-projection";
import { LAB_KIND_INFO, type LabTaskKind } from "@/lib/lab-tasks";
import { LAB_KIND_META } from "@/lib/lab-kind-meta";
import { TraceTask } from "./trace-task";

export function LabKindBadge({ kind }: { kind: LabTaskKind }) {
  const { icon: Icon, tone } = LAB_KIND_META[kind];
  return (
    <Badge tone={tone} className="gap-1" data-testid={`lab-kind-${kind}`}>
      <Icon aria-hidden="true" className="size-3.5" />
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
  // A visitor's earlier passes live only in this browser.
  useEffect(() => {
    if (signedIn) return;
    const stored = readGuestPractice();
    if (stored.length) setLocalPassed((current) => ({ ...Object.fromEntries(stored.map((id) => [id, true])), ...current }));
  }, [signedIn]);
  // Fresh server progress from a navigation refresh is applied without remounting editors.
  const isPassed = (task: ClientLabTask) => Boolean(initialPassed[task.progressId] || localPassed[task.progressId]);
  const markPassed = (task: ClientLabTask) => {
    setLocalPassed((current) => ({ ...current, [task.progressId]: true }));
    if (signedIn) markLearningDirty();
    else rememberGuestPass(task.progressId);
  };
  const passedCount = tasks.filter(isPassed).length;

  return (
    <section
      className="frame gap-y-block"
      aria-labelledby="lesson-lab-tasks"
      data-testid="lesson-lab"
    >
      <TaskRail tasks={tasks} isPassed={isPassed} />
      <div className="min-w-0 lg:col-span-9">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="lesson-lab-tasks" className="text-title">
          Tasks
        </h2>
        <p className="text-base tabular-nums text-muted-foreground">
          {passedCount}/{tasks.length} done
        </p>
      </div>
      {note ? (
        <Callout role="status" tone="warning">
          {note}
        </Callout>
      ) : null}
      <ol className="space-y-group pt-block">
        {tasks.map((task, index) => (
          <li
            key={task.progressId}
            id={`lab-task-${index + 1}`}
            className="scroll-mt-28"
            aria-label={`Task ${index + 1}: ${task.title}`}
          >
            <p className="measure m-0 text-base text-muted-foreground">
              <span className="font-semibold text-foreground">Task {index + 1}.</span>{" "}
              {/* How a kind of task works is said at the first one of it. */}
              {tasks.findIndex((item) => item.kind === task.kind) === index ? LAB_KIND_INFO[task.kind].instruction : LAB_KIND_INFO[task.kind].label}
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
                guestRuns
                predict={task.kind === "predict"}
                stuckHelp={offersArrange(task.kind)}
                badge={<LabKindBadge kind={task.kind} />}
                onResult={async (result): Promise<ServerVerdict | void> => {
                  if (!signedIn) {
                    // A run the browser failed is not a pass anywhere; only a
                    // browser pass needs the server's word (rules, predictions).
                    if (!result.passed) return;
                    const guest = await checkLabTaskAsGuest({
                      lessonId: task.progressId,
                      code: result.code,
                      reportedOutput: result.reportedOutput,
                      ...(result.prediction !== undefined ? { prediction: result.prediction } : {}),
                    });
                    if (!mounted.current) return;
                    if (!guest.ok) {
                      setNote(guest.message ?? "The task could not be checked. Please retry.");
                      return;
                    }
                    setNote(null);
                    if (guest.data.passed && !result.solutionViewed) markPassed(task);
                    return guest.data.verdict;
                  }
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
                  emitBadgeEarned(response.data.newAchievements);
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
 * The Lab's task list: every task with its kind and a tick that draws when it
 * passes; the task being worked on carries the pointer. Sticky from `lg`, a compact list above the tasks below it. Links are
 * in-page anchors, so they work before hydration.
 */
function TaskRail({
  tasks,
  isPassed,
}: {
  tasks: ClientLabTask[];
  isPassed: (task: ClientLabTask) => boolean;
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
    // On a phone the list is folded behind one line; fold it again once a task is picked.
    event.currentTarget.closest("details")?.removeAttribute("open");
    node.scrollIntoView({ behavior: motionPaused() ? "auto" : "smooth", block: "start" });
  };

  const passedCount = tasks.filter(isPassed).length;
  // The same list twice: behind one line on a phone, so Task 1 is near the top of the screen, and open from `sm`.
  const list = (
    <ol className="grid border-b border-border-subtle max-lg:sm:grid-cols-2 max-lg:sm:gap-x-column">
      {tasks.map((task, index) => {
        const number = index + 1;
        const passed = isPassed(task);
        return (
          <li key={task.progressId} className="border-t border-border-subtle">
            <a
              href={`#lab-task-${number}`}
              onClick={(event) => go(event, number)}
              aria-current={active === number ? "step" : undefined}
              className="rail-link min-h-12 gap-3 pl-panel"
            >
              <span
                className={
                  passed
                    ? "relative flex size-5 shrink-0 items-center justify-center text-success-text"
                    : "relative flex size-5 shrink-0 items-center justify-center text-sm tabular-nums text-muted-foreground"
                }
              >
                {/* Always mounted, so a pass draws the tick. */}
                <CheckDraw checked={passed} className="absolute size-4" />
                {passed ? null : number}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{task.title}</span>
                <span className="block text-xs font-normal text-muted-foreground">{LAB_KIND_INFO[task.kind].label}</span>
              </span>
              <span className="sr-only">{passed ? ", passed" : ""}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );

  return (
    <nav aria-label="Lab tasks" className="lg:sticky lg:top-[calc(var(--nav-h)+1.5rem)] lg:col-span-3 lg:-ml-5 lg:self-start" data-testid="lab-task-rail">
      <details className="group border-b border-border-subtle open:border-b-0 sm:hidden">
        <summary className="tap flex cursor-pointer list-none items-center justify-between gap-3 border-t border-border-subtle pl-panel pr-3 text-base [&::-webkit-details-marker]:hidden">
          <span>
            <span className="font-semibold">{`Task ${active} of ${tasks.length}`}</span>
            <span className="text-muted-foreground">{`, ${passedCount} passed`}</span>
          </span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform duration-(--motion-quick) ease-crisp group-open:rotate-180" />
        </summary>
        {list}
      </details>
      <div className="max-sm:hidden">{list}</div>
    </nav>
  );
}
