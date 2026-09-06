"use client";

/**
 * The only interactive island on a lesson page.
 *
 * Everything above it — prose, tables, syntax boxes, key points — is server
 * rendered and ships no JavaScript. This component exists because three things
 * genuinely need the client: the CodeMirror editor, the Pyodide runtime, and the
 * quiz state machine. Results go straight to server actions; there is no fetch
 * wrapper, no API client and no token handling anywhere in the browser.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Circle, CircleCheck, Code2, ScrollText } from "lucide-react";
import { ExerciseCard } from "@/components/code";
import { Quiz, type QuizOutcome } from "@/components/quiz";
import { Badge, Button, ButtonLink, Progress } from "@/components/ui";
import { prewarmPython } from "@/lib/python";
import { touchLesson, submitExercise, submitQuiz } from "@/app/actions/learn";
import { XP } from "@/lib/scoring";
import type { Exercise, QuizQuestion } from "@/content";

type Props = {
  lessonId: string;
  lessonTitle: string;
  moduleId: string;
  signedIn: boolean;
  exercise?: Exercise;
  exercisePassed: boolean;
  questions: QuizQuestion[];
  quizBest: { best: number; total: number } | null;
  completed: boolean;
  hasCheatSheet: boolean;
  moduleLessonIds: string[];
  initialModuleCompleted: number;
};

export function LessonClient({
  lessonId,
  lessonTitle,
  moduleId,
  signedIn,
  exercise,
  exercisePassed,
  questions,
  quizBest,
  completed,
  hasCheatSheet,
  moduleLessonIds,
  initialModuleCompleted,
}: Props) {
  const [note, setNote] = useState<string | null>(null);
  const [done, setDone] = useState(completed);
  const [best, setBest] = useState(quizBest);
  const [saving, setSaving] = useState(false);
  const [moduleCompleted, setModuleCompleted] = useState(
    initialModuleCompleted,
  );

  // Download the Python runtime while the learner is still reading, so the
  // first click on "Run" feels instant instead of waiting ~4s for Pyodide.
  useEffect(() => {
    prewarmPython();
  }, []);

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
    }) => {
      if (!signedIn) {
        setNote("Sign in to save exercise results and earn XP.");
        return;
      }
      try {
        const res = await submitExercise({ lessonId, ...result });
        if (!res.ok) setNote(res.message);
        else if (res.message) setNote(res.message);
        else setNote(null);
      } catch {
        setNote(
          "Your checks ran, but the result could not be saved. Try again when your connection returns.",
        );
      }
    },
    [signedIn, lessonId],
  );

  const onQuizFinish = useCallback(
    async (outcome: QuizOutcome) => {
      const earnedXp =
        outcome.score * XP.quizCorrect +
        (outcome.score === outcome.total && outcome.total > 0 ? XP.perfectQuizBonus : 0);
      if (!signedIn) {
        setNote(
          `You scored ${outcome.score}/${outcome.total} (+${earnedXp} XP)! Sign in to save your marks and climb the leaderboard.`,
        );
        return;
      }
      const res = await submitQuiz({
        scope: "lesson",
        targetId: lessonId,
        ...outcome,
      });
      if (!res.ok) {
        setNote(res.message);
        return;
      }
      setNote(`Quiz completed! You earned +${earnedXp} XP.`);
      const saved = res.data.quizzes[`lesson:${lessonId}`];
      if (saved) setBest({ best: saved.best, total: saved.total });
    },
    [signedIn, lessonId],
  );

  const markComplete = async () => {
    if (!signedIn) {
      setNote("Sign in to keep track of finished lessons.");
      return;
    }
    setSaving(true);
    try {
      const res = await touchLesson(lessonId, true);
      if (res?.ok) {
        setDone(true);
        setModuleCompleted(
          moduleLessonIds.filter((id) => res.data.lessons[id]?.completed).length,
        );
        setNote(null);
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
  };

  return (
    <>
      {note ? (
        <p className="mt-4 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm">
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
        <section aria-label="Lesson coding practice">
          <ExerciseCard
            exercise={exercise}
            exerciseId={lessonId}
            passed={exercisePassed}
            signedIn={signedIn}
            onResult={onExerciseResult}
          />
          <div className="-mt-4 mb-8 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-bg-subtle/30 px-3 py-2.5 text-sm">
            <span className="text-muted-fg">
              Want another challenge on this module?
            </span>
            <ButtonLink
              href={`/practice/${moduleId}`}
              variant="outline"
              size="sm"
              className="border-primary/40 bg-primary/5 text-primary hover:bg-primary/10"
            >
              <Code2 size={15} /> More coding practice
            </ButtonLink>
          </div>
        </section>
      ) : null}

      <section className="my-8 scroll-mt-20" id="quiz">
        <h2 className="mb-3 text-xl font-semibold">Check yourself</h2>
        <Quiz
          questions={questions}
          title={`${lessonTitle} quiz`}
          best={best}
          signedIn={signedIn}
          onFinish={onQuizFinish}
        />
      </section>

      <div
        className={`mt-8 rounded-xl border p-4 transition-colors sm:p-5 ${
          done
            ? "border-good/35 bg-good/5"
            : "border-border bg-bg-subtle/30"
        }`}
        data-testid="lesson-completion-panel"
        aria-live="polite"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              {done ? (
                <CircleCheck size={18} className="text-good" />
              ) : (
                <Circle size={18} className="text-muted-fg" />
              )}
              <h2 className="text-base font-semibold">
                {done ? "Lesson complete" : "Lesson incomplete"}
              </h2>
              <Badge tone={done ? "good" : "neutral"}>
                {done ? "Completed" : "Not completed"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-fg">
              {done
                ? "Saved to your progress. You earned 10 XP for this lesson."
                : signedIn
                  ? "Finish when you are ready, then save this lesson to your progress."
                  : "Create an ID or sign in to save lesson completion across devices."}
            </p>
          </div>
          {done ? null : signedIn ? (
            <Button
              type="button"
              onClick={markComplete}
              disabled={saving}
              data-testid="button-complete"
            >
              <CircleCheck size={16} />
              {saving ? "Saving…" : "Mark lesson complete"}
            </Button>
          ) : (
            <ButtonLink
              href={`/signup?next=/lesson/${lessonId}`}
              data-testid="button-create-id-completion"
            >
              Create ID to save
            </ButtonLink>
          )}
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs text-muted-fg">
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
            className="mt-3 border-primary/40 bg-primary/5 text-primary hover:bg-primary/10"
          >
            <ScrollText size={16} /> Module cheat sheet
          </ButtonLink>
        ) : null}
      </div>
    </>
  );
}
