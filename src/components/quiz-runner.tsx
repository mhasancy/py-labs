"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Clock, Lock, Play, RotateCcw, Trophy } from "lucide-react";
import { beginQuiz, submitQuiz } from "@/actions/quiz-submit";
import { withTimeout } from "@/lib/with-timeout";
import { QuizOptionButton, QuizReview, QuizXpAward } from "@/components/quiz";
import { Button, ButtonLink, Card, Progress, Badge } from "@/components/ui";
import { optionId, FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { emitXpToast } from "@/components/xp-toast";
import { lessonHref } from "@/lib/lesson-url";
import { updateActiveTimerBar, clearActiveTimerBar } from "@/components/active-timer-bar";
import type { AssessmentResult, AssessmentScope, IssuedAssessment, PublicQuestion } from "@/lib/assessment-contract";

type QuizRunnerProps = {
  questions: PublicQuestion[];
  title: string;
  mode: "practice" | "exam";
  scope: AssessmentScope;
  targetId: string;
  best?: { best: number; total: number } | null;
  signedIn: boolean;
  lessonCompleted?: boolean;
  lessonUrl?: string;
  locked?: boolean;
  lockedReason?: string;
  lockedActionHref?: string;
  lockedActionLabel?: string;
};

/** Guest quizzes are local practice. Signed-in results always come from a server-issued attempt. */
export function QuizRunner({
  questions,
  title,
  mode,
  scope,
  targetId,
  best = null,
  signedIn,
  lessonCompleted,
  lessonUrl,
  locked,
  lockedReason,
  lockedActionHref,
  lockedActionLabel,
}: QuizRunnerProps) {
  const [attempt, setAttempt] = useState<IssuedAssessment | null>(null);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const requestPending = useRef(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const finishRef = useRef<() => void>(() => {});
  const questionLabelId = useId();

  useEffect(() => {
    if (result) resultHeading.current?.focus({ preventScroll: true });
  }, [result]);

  async function start() {
    if (requestPending.current) return;
    requestPending.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const response = await withTimeout(beginQuiz(scope, targetId));
      if (response.ok) {
        setAttempt(response.data);
        setPicked({});
        setIndex(0);
        setResult(null);
        setSecondsLeft(response.data.questions.length * 15);
      } else setMessage(response.message);
    } catch {
      setMessage("Could not start the assessment. Check your connection and retry.");
    } finally {
      requestPending.current = false;
      setBusy(false);
    }
  }

  async function finish() {
    if (!attempt || requestPending.current) return;
    requestPending.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const response = await withTimeout(submitQuiz({
        attemptId: attempt.attemptId,
        selections: Object.entries(picked).map(([questionId, chosen]) => ({
          questionId,
          chosenOptionId: optionId(questionId, chosen),
        })),
      }));
      if (response.ok) {
        setResult(response.data);
        clearActiveTimerBar();
        if (response.data.xpEarned !== null && response.data.xpEarned !== 0) {
          emitXpToast(response.data.xpEarned, "Quiz completed");
        }
      } else setMessage(response.message);
    } catch {
      setMessage("Could not confirm your result in time. Press Finish again; this attempt is saved at most once.");
    } finally {
      requestPending.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    finishRef.current = finish;
  });

  useEffect(() => {
    if (!attempt || result) {
      clearActiveTimerBar();
      return;
    }
    // 15 seconds per question for assessment countdown and dev cap
    const totalSeconds = attempt.questions.length * 15;
    // The countdown anchors on this device's monotonic clock, not on
    // expiresAt − Date.now(): a device clock running ahead of the server by
    // more than the quiz budget must never display an instant-expiry countdown
    // or auto-submit a fresh attempt. The server-side expiry stays the
    // authoritative gate when the answers are submitted.
    const receivedAtMs = performance.now();
    const updateCountdown = () => {
      const elapsedSeconds = Math.floor((performance.now() - receivedAtMs) / 1000);
      const remaining = Math.max(0, totalSeconds - elapsedSeconds);
      setSecondsLeft(remaining);

      const elapsed = Math.max(0, totalSeconds - remaining);
      updateActiveTimerBar({
        elapsedSeconds: elapsed,
        totalSeconds,
        label: `Quiz: ${title}`,
        paused: false,
      });

      if (remaining <= 0) {
        finishRef.current();
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => {
      clearInterval(interval);
      clearActiveTimerBar();
    };
  }, [attempt, result, title]);

  if (!signedIn) {
    const nextPath = lessonUrl || (scope === "lesson" ? lessonHref(targetId) : scope === "module" ? `/exam/module/${targetId}` : "/quizzes");
    const signinUrl = `/signin?next=${encodeURIComponent(nextPath)}`;
    const signupUrl = `/signup?next=${encodeURIComponent(nextPath)}`;
    return (
      <Card className="space-y-4 p-6 sm:p-8 text-center border-border" data-testid="quiz-locked">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-subtle text-primary-text">
          <Lock className="h-7 w-7" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <div className="flex items-center justify-center gap-2">
            <h3 className="text-xl font-semibold text-foreground">{title}</h3>
            <Badge tone="warn" className="gap-1 text-xs">
              <Lock size={11} /> Locked
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            You must be signed in to take this {mode === "exam" ? "exam" : "quiz"}. Sign in to test your understanding, track your answers, and earn XP.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <ButtonLink href={signinUrl} variant="primary" size="sm">
            Sign in to start {mode === "exam" ? "exam" : "quiz"}
          </ButtonLink>
          <ButtonLink href={signupUrl} variant="outline" size="sm">
            Create free account
          </ButtonLink>
        </div>
      </Card>
    );
  }

  const isLocked = locked || (scope === "lesson" && lessonCompleted === false);

  if (isLocked) {
    const defaultReason = scope === "lesson"
      ? "This quiz is locked until the lesson is complete, this is not an error. Scroll to the lesson completion panel, wait out the active study timer, then press \"Mark lesson complete\" and return here."
      : scope === "module"
      ? "This module exam is locked. You must complete all lessons, lesson quizzes, and coding practice in this module before taking the exam."
      : "This final exam is locked. You must complete all modules, quizzes, coding practice, and module exams before taking the final exam.";

    const defaultHref = lockedActionHref ?? lessonUrl ?? (scope === "lesson" ? lessonHref(targetId) : scope === "module" ? `/module/${targetId}` : "/course");
    const defaultLabel = lockedActionLabel ?? (scope === "lesson" ? "Go to lesson" : scope === "module" ? "Go to module" : "Go to course");

    return (
      <Card className="space-y-3 p-6 text-center" data-testid="quiz-locked">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-warning-subtle text-warning-text">
          <Lock className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
          {lockedReason || defaultReason}
        </p>
        <div className="pt-2">
          <ButtonLink href={defaultHref}>{defaultLabel}</ButtonLink>
        </div>
      </Card>
    );
  }

  const question = attempt?.questions[index];
  const percent = result && result.total > 0 ? Math.round(result.score / result.total * 100) : 0;
  const answered = Object.keys(picked).length;

  return (
    <div className="space-y-4">
      {message ? <p role="alert" className="rounded border border-danger-border bg-danger-subtle p-3 text-sm">{message}</p> : null}
      {!attempt ? (
        <Card className="space-y-3 p-6 text-center" data-testid="quiz-start">
          <h2 className="text-xl font-semibold">{title}</h2>
          <p>{questions.length} questions. You have 15 seconds per question. Answers and explanations appear after final submission.</p>
          <p className="text-xs text-muted-foreground">
            Scoring: <span className="font-medium text-success-text">+2 XP correct</span>,{" "}
            <span className="font-medium text-danger-text">-2 XP incorrect</span>,{" "}
            <span className="font-medium text-primary-text">+10 XP perfect bonus</span>.{" "}
            XP is awarded only on your first completed attempt; retakes earn nothing.
          </p>
          {best ? (
            <div className="mt-2 space-y-1">
              <div>
                <Badge tone="good" className="text-xs">
                  Completed ({best.best}/{best.total})
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                You have already completed this quiz. Retakes are for practice without re-awarding XP.
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Earn XP on your first completed attempt.
            </p>
          )}
          <Button onClick={start} disabled={busy || questions.length === 0} data-testid="button-start-quiz">
            <Play aria-hidden="true" className="h-4 w-4" />
            {busy ? "Preparing…" : best ? "Retake quiz for practice" : "Start quiz"}
          </Button>
        </Card>
      ) : result ? (
        <Card className="space-y-4 p-6" data-testid="quiz-results">
          <div className="flex items-start gap-3">
            <Trophy aria-hidden="true" className="mt-1 h-6 w-6 shrink-0 text-primary-text" />
            <div>
              <h2 ref={resultHeading} tabIndex={-1} className="text-xl font-semibold outline-none">{result.score} / {result.total} correct ({percent}%)</h2>
              <QuizXpAward earnedXp={result.xpEarned} />
              <p className="mt-2 text-sm text-muted-foreground">Finished in {Math.floor(result.seconds / 60)}:{String(result.seconds % 60).padStart(2, "0")}. {result.xpEarned === null ? "Your result was saved." : "Your result and XP award were saved."}</p>
            </div>
          </div>
          <Progress value={percent} label="Assessment score" />
          <QuizReview questions={result.questions} answers={result.answers} />
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={start} disabled={busy} data-testid="button-retry-quiz"><RotateCcw aria-hidden="true" className="h-4 w-4" />{busy ? "Preparing…" : "Retake quiz for practice"}</Button>
            {scope === "final" ? <ButtonLink href="/certificate">{result.score / result.total >= FINAL_PASS_RATIO ? "View certificate status" : "Check certificate requirements"}</ButtonLink> : null}
          </div>
        </Card>
      ) : question ? (
        <Card className="space-y-4 p-6" data-testid="quiz" aria-busy={busy}>
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div>
              <h2 className="font-semibold">{title}</h2>
              <p role="status" aria-live="polite" className="text-xs text-muted-foreground">Question {index + 1} of {attempt.questions.length}</p>
            </div>
            {secondsLeft !== null ? (
              <div className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-medium tabular-nums ${secondsLeft <= 60 ? "bg-danger-subtle text-danger-text animate-pulse" : "bg-muted text-foreground"}`}>
                <Clock size={15} />
                <span>{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}</span>
              </div>
            ) : null}
          </div>
          <Progress value={answered / attempt.questions.length * 100} label="Answered questions" />
          <div id={questionLabelId} className="quiz-prompt text-lg" dangerouslySetInnerHTML={{ __html: question.q }} />
          <div role="group" aria-labelledby={questionLabelId} className="space-y-2">
            {question.options.map((option, optionIndex) => (
              <QuizOptionButton
                key={optionId(question.id, optionIndex)}
                option={option}
                index={optionIndex}
                selected={picked[question.id] === optionIndex}
                state={picked[question.id] === optionIndex ? "selected" : "unselected"}
                disabled={busy}
                onChoose={() => setPicked(previous => ({ ...previous, [question.id]: optionIndex }))}
              />
            ))}
          </div>
          <div className="flex gap-3">
            <Button variant="ghost" disabled={index === 0 || busy} onClick={() => setIndex(value => value - 1)}><ArrowLeft aria-hidden="true" className="h-4 w-4" />Back</Button>
            {index < attempt.questions.length - 1 ? (
              <Button disabled={busy} onClick={() => setIndex(value => value + 1)} data-testid="button-next-question">Next<ArrowRight aria-hidden="true" className="h-4 w-4" /></Button>
            ) : (
              <Button onClick={finish} disabled={busy} data-testid="button-finish-quiz">{busy ? "Submitting…" : "Finish quiz"}</Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{answered} of {attempt.questions.length} answered. Missing answers count as incorrect.</p>
          <p className="text-xs text-muted-foreground">Your selected answer is highlighted. Correct answers appear after you finish.</p>
        </Card>
      ) : null}
    </div>
  );
}
