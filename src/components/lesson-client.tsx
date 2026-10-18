"use client";

/**
 * The only interactive island on a lesson page.
 *
 * Everything above it, prose, tables, syntax boxes, key points, is server
 * rendered and ships no JavaScript. This component exists because three things
 * genuinely need the client: the CodeMirror editor, the Pyodide runtime, and the
 * quiz state machine. Results go straight to server actions; there is no fetch
 * wrapper, no API client and no token handling anywhere in the browser.
 */
import { withTimeout } from "@/lib/with-timeout";
import { lessonHref } from "@/lib/lesson-url";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Circle, CircleCheck, Code2, ScrollText } from "lucide-react";
import { ExerciseCard } from "@/components/code";
import { QuizRunner } from "@/components/quiz-runner";
import { Badge, Button, ButtonLink, Progress } from "@/components/ui";
import { prewarmPython } from "@/lib/python";
import { markLearningDirty } from "@/lib/learning-refresh";
import { touchLesson, submitExercise } from "@/app/actions/learn";
import { useXpTimer } from "@/hooks/use-xp-timer";
import { XpTimerBanner } from "@/components/xp-timer-banner";
import { emitXpToast } from "@/components/xp-toast";
import type { ClientExercise } from "@/lib/exercise-projection";
import type { PublicQuestion } from "@/lib/assessment-contract";
import { lessonCompletionXp, lessonRequiredSeconds } from "@/lib/xp/study-time";

type Props = {
  lessonId: string;
  lessonTitle: string;
  moduleId: string;
  signedIn: boolean;
  exercise?: ClientExercise;
  exercisePassed: boolean;
  exerciseEarnedXp?: number;
  exerciseInitialStatus?: string;
  requiredMinutes?: number;
  questions: PublicQuestion[];
  quizBest: { best: number; total: number } | null;
  completed: boolean;
  hasCheatSheet: boolean;
  moduleLessonIds: string[];
  initialModuleCompleted: number;
  /** An admin turned this learner's study timer off for this lesson: no wait, no lesson XP. */
  timerOff?: boolean;
};

export function LessonClient({
  lessonId,
  lessonTitle,
  moduleId,
  signedIn,
  timerOff = false,
  exercise,
  exercisePassed,
  exerciseEarnedXp,
  exerciseInitialStatus,
  questions,
  quizBest,
  completed,
  hasCheatSheet,
  moduleLessonIds,
  initialModuleCompleted,
}: Props) {
  const [note, setNote] = useState<string | null>(null);
  const [locallyCompleted, setDone] = useState(completed);
  const done = completed || locallyCompleted;
  const [saving, setSaving] = useState(false);
  const [locallyCompletedCount, setModuleCompleted] = useState(
    initialModuleCompleted,
  );
  const moduleCompleted = Math.max(initialModuleCompleted, locallyCompletedCount);
  const doneRef = useRef(done);
  useEffect(() => {
    doneRef.current = done;
  }, [done]);

  const markComplete = useCallback(async () => {
    if (!signedIn) {
      setNote("Sign in to keep track of finished lessons.");
      return;
    }
    setSaving(true);
    try {
      const res = await withTimeout(touchLesson(lessonId, true));
      if (res?.ok) {
        setDone(true);
        const awarded = res.data?.xpAwarded ?? 0;
        if (awarded > 0) {
          emitXpToast(awarded, "Lesson completed");
          setNote(null);
        } else if (timerOff) {
          setNote(null);
        } else {
          // The transition was already recorded (e.g. a retried click after a
          // slow response): sync the UI without claiming fresh XP.
          setNote("Already recorded as complete, no additional XP.");
        }
        setModuleCompleted(
          moduleLessonIds.filter((id) => res.data.lessons[id]?.completed).length,
        );
      } else
        setNote(
          res?.message ??
            "The lesson could not be marked complete. Try again in a moment.",
        );
    } catch {
      setNote("Could not reach the server. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }, [signedIn, lessonId, moduleLessonIds, timerOff]);

  const exerciseSave = useRef({ sequence: 0 });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const saves = exerciseSave.current;
    return () => {
      mounted.current = false;
      saves.sequence++;
    };
  }, [lessonId]);

  const lessonXp = timerOff ? 0 : lessonCompletionXp(lessonId);
  const requiredSeconds = lessonRequiredSeconds();
  const {
    progressPercent,
    isCompleted: timerCompleted,
    isPaused,
    pauseReason,
    formattedActive,
    formattedRequired,
  } = useXpTimer({
    feature: "lesson",
    requiredSeconds,
    resetOnReload: true,
    // A completed lesson must not tick or publish the global study timer.
    // Reopening a finished lesson previously kept "Lesson active study" on the
    // active-timer bar and fought with the quiz's own active-timer entry.
    enabled: signedIn && !done && !timerOff,
    // Reaching the study target completes the lesson by itself: learners asked
    // why waiting out the timer did nothing until they found the button.
    onComplete: () => {
      if (!doneRef.current) {
        setTimeout(() => {
          if (!doneRef.current) void markComplete();
        }, 0);
      }
    },
  });

  // Prepare one unused isolated interpreter while reading; release it on navigation.
  useEffect(() => prewarmPython(), []);

  // Viewing a lesson while signed in is what feeds the daily streak.
  useEffect(() => {
    if (!signedIn) return;
    void touchLesson(lessonId);
  }, [signedIn, lessonId]);

  const onExerciseResult = useCallback(
    async (result: {
      passed: boolean;
      hintsUsed: number;
      code: string;
      solutionViewed?: boolean;
      reportedOutput: string;
    }) => {
      const save = ++exerciseSave.current.sequence;
      if (!signedIn) {
        setNote("Sign in to save coding practice.");
        return;
      }
      try {
        const res = await submitExercise({
          lessonId,
          code: result.code,
          hintsUsed: result.hintsUsed,
          reportedOutput: result.reportedOutput,
          solutionViewed: result.solutionViewed,
        });
        // A completed write remains relevant to other views even after this
        // editor unmounts. Only the latest save may change this editor's status.
        if (res.ok) {
          markLearningDirty();
          if (res.data?.earnedXp && res.data.earnedXp > 0) {
            emitXpToast(res.data.earnedXp, "Practice exercise solved");
          }
        }
        if (!mounted.current || save !== exerciseSave.current.sequence) return;
        // The card already explains practice and zero assessment XP. Inserting
        // a success banner above its editor would move the next run on screen.
        setNote(res.ok ? null : res.message);
      } catch {
        if (!mounted.current || save !== exerciseSave.current.sequence) return;
        setNote(
          "Your checks ran, but the result could not be saved. Try again when your connection returns.",
        );
      }
    },
    [signedIn, lessonId],
  );

  return (
    <>
      {note ? (
        <p className="mt-4 rounded-lg border border-warning-border bg-warning-subtle px-3 py-2 text-sm">
          {note}
          {!signedIn ? (
            <>
              {" "}
              <Link href="/signin" className="font-medium underline">
                Sign in
              </Link>
            </>
          ) : null}
        </p>
      ) : null}

      {exercise ? (
        <section className="my-8 scroll-mt-20" id="exercise" aria-label="Practice exercise">
          <ExerciseCard
            exercise={exercise}
            exerciseId={lessonId}
            title={`${lessonTitle} practice`}
            passed={exercisePassed}
            earnedXp={exerciseEarnedXp}
            initialStatus={exerciseInitialStatus}
            signedIn={signedIn}
            onResult={onExerciseResult}
          />
          <div className="mt-3 flex justify-end">
            <ButtonLink
              href={`/practice/${moduleId}`}
              variant="outline"
              size="sm"
              className="border-primary-border bg-primary-subtle text-primary-text hover:bg-primary-subtle"
            >
              <Code2 size={15} /> More coding practice
            </ButtonLink>
          </div>
        </section>
      ) : null}

      <section className="my-8 scroll-mt-20" id="quiz" aria-label="Lesson practice quiz">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-text">
          Practice quiz
        </p>
        <h2 className="mt-2 text-xl font-semibold">Check yourself</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {questions.length} questions with explanations after submission, so you can
          correct course as you go.
        </p>
        <div className="mt-4">
          <QuizRunner
            questions={questions}
            title={`${lessonTitle} quiz`}
            best={quizBest}
            mode="practice"
            scope="lesson"
            targetId={lessonId}
            signedIn={signedIn}
            lessonCompleted={done || timerOff}
            lessonUrl={lessonHref(lessonId)}
          />
        </div>
      </section>

      <div
        className={`mt-8 rounded-xl border p-4 transition-colors sm:p-5 ${
          done
            ? "border-success-border bg-success-subtle"
            : "border-border bg-muted"
        }`}
        data-testid="lesson-completion-panel"
        aria-live="polite"
      >
        {!done && signedIn && !timerOff && (
          <div className="mb-4">
            <XpTimerBanner isPaused={isPaused} reason={pauseReason} />
            <div className="mt-3 rounded-lg border border-border bg-muted p-3 text-xs">
              <div className="flex items-center justify-between font-medium">
                <span>Active study timer (required to complete)</span>
                <span className="tabular-nums font-semibold text-primary-text">
                  {formattedActive} / {formattedRequired}
                </span>
              </div>
              <Progress value={progressPercent} label="Lesson study timer" className="mt-2" />
              <p className="mt-1.5 text-2xs text-muted-foreground">
                Timer pauses if inactive, multiple tabs are open, or 2+ devices are active. Resets on reload.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              {done ? (
                <CircleCheck size={18} className="text-success-text" />
              ) : (
                <Circle size={18} className="text-muted-foreground" />
              )}
              <h2 className="text-base font-semibold">
                {done ? "Lesson complete" : "Lesson incomplete"}
              </h2>
              <Badge tone={done ? "good" : "neutral"}>
                {done ? "Completed" : "Not completed"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {done
                ? `Saved to your progress.${timerOff ? "" : ` You earned ${lessonXp} XP for this lesson.`}`
                : signedIn
                  ? !timerCompleted && !timerOff
                    ? `Study for ${formattedRequired} active time to unlock completion.`
                    : timerOff
                    ? "No study timer for this lesson. Completing it earns no lesson XP."
                    : "Required study time reached! You can now mark this lesson complete."
                  : "Create an ID or sign in to save lesson completion across devices."}
            </p>
          </div>
          {done ? null : signedIn ? (
            <Button
              type="button"
              onClick={markComplete}
              disabled={saving || (!timerCompleted && !timerOff)}
              data-testid="button-complete"
            >
              <CircleCheck size={16} />
              {saving
                ? "Saving…"
                : !timerCompleted && !timerOff
                ? `Study ${formattedRequired} (${formattedActive})`
                : timerOff
                  ? "Mark lesson complete"
                  : `Mark lesson complete (+${lessonXp} XP)`}
            </Button>
          ) : (
            <ButtonLink
              href={`/signup?next=${lessonHref(lessonId)}`}
              data-testid="button-create-id-completion"
            >
              Create ID to save
            </ButtonLink>
          )}
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
            <span>Module lesson progress</span>
            <span className="tabular-nums">
              {moduleCompleted}/{moduleLessonIds.length} complete
            </span>
          </div>
          <Progress
            value={(moduleCompleted / moduleLessonIds.length) * 100}
            label="Module lesson progress"
          />
        </div>

        {hasCheatSheet ? (
          <ButtonLink
            href={`/cheatsheet/${moduleId}`}
            variant="outline"
            size="sm"
            className="mt-3 border-primary-border bg-primary-subtle text-primary-text hover:bg-primary-subtle"
          >
            <ScrollText size={16} /> Module cheat sheet
          </ButtonLink>
        ) : null}
      </div>
    </>
  );
}
