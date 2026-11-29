"use client";

import { useEffect, useId, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { beginQuiz, submitQuiz } from "@/actions/quiz-submit";
import { withTimeout } from "@/lib/with-timeout";
import { QuizReview, QuizXpAward } from "@/components/quiz";
import { AnswerInput, QuestionPrompt } from "@/components/quiz-answer";
import { Pointer } from "@/components/run-it/section-head";
import { Button, ButtonLink, Progress, Badge } from "@/components/ui";
import { cn } from "@/lib/utils";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { emitXpToast } from "@/components/xp-toast";
import { assessmentXpRule } from "@/lib/xp/rules";
import { lessonHref } from "@/lib/lesson-url";
import type { AssessmentResult, AssessmentScope, IssuedAssessment, PublicQuestion, QuizResponse } from "@/lib/assessment-contract";

type QuizRunnerProps = {
  questions: PublicQuestion[];
  title: string;
  mode: "practice" | "exam";
  scope: AssessmentScope;
  targetId: string;
  best?: { best: number; total: number } | null;
  signedIn: boolean;
  /** Where sign-in returns to; defaults to this quiz's own page. */
  signInHref?: string;
  lessonUrl?: string;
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
  signInHref,
  lessonUrl,
}: QuizRunnerProps) {
  const [attempt, setAttempt] = useState<IssuedAssessment | null>(null);
  const [picked, setPicked] = useState<Record<string, QuizResponse>>({});
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const requestPending = useRef(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const questionLabelId = useId();

  const quizTop = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!result) return;
    resultHeading.current?.focus({ preventScroll: true });
    // The score is the news: bring it to the top instead of leaving the reader mid-review.
    resultHeading.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [result]);

  // A new question starts at its top, never halfway down a longer one.
  useEffect(() => {
    const node = quizTop.current;
    if (node && node.getBoundingClientRect().top < 0) node.scrollIntoView({ block: "start", behavior: "instant" });
  }, [index]);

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
        selections: Object.entries(picked).map(([questionId, response]) => ({ questionId, ...response })),
      }));
      if (response.ok) {
        setResult(response.data);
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

  if (!signedIn) {
    const nextPath = lessonUrl || (scope === "lesson" ? lessonHref(targetId) : scope === "module" ? `/exam/module/${targetId}` : "/quizzes");
    const signinUrl = signInHref ?? `/signin?next=${encodeURIComponent(nextPath)}`;
    const signupUrl = `/signup?next=${encodeURIComponent(nextPath)}`;
    return (
      <section className="field space-y-5 rounded-lg p-6 sm:p-10" data-testid="quiz-signin">
        <div className="max-w-2xl space-y-2">
          <h3 className="text-title">{title}</h3>
          <p className="text-base leading-relaxed">
            Sign in to take this {mode === "exam" ? "exam" : "quiz"}. Your answers are graded on the server, saved to your progress and earn XP.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ButtonLink href={signinUrl} variant="inverse">
            <Pointer /> Sign in to start {mode === "exam" ? "exam" : "quiz"}
          </ButtonLink>
          <ButtonLink href={signupUrl} variant="inverse-outline">
            Create free account
          </ButtonLink>
        </div>
      </section>
    );
  }

  const question = attempt?.questions[index];
  const percent = result && result.total > 0 ? Math.round(result.score / result.total * 100) : 0;
  const answered = Object.keys(picked).length;

  return (
    <div className="space-y-4">
      {message ? <p role="alert" className="rounded-md border border-danger-border bg-danger-subtle p-3 text-base">{message}</p> : null}
      {!attempt ? (
        <section className="scope space-y-4 py-2" data-testid="quiz-start">
          <h2 className="text-title">{title}</h2>
          <p className="measure text-lede">
            {questions.length} questions. Take your time: there is no timer. Answers and explanations appear after final submission.
          </p>
          <p className="measure text-base text-muted-foreground" data-testid="quiz-xp-rule">
            {signedIn ? assessmentXpRule(scope, targetId.endsWith(":placement")) : "Guest practice awards no XP. Sign in to earn XP for verified results."}
          </p>
          {best ? (
            <div className="space-y-1">
              <Badge tone="good">
                Completed ({best.best}/{best.total})
              </Badge>
              <p className="measure text-base text-muted-foreground">
                You have completed this before. A retake earns XP only for a result you have not been credited for yet.
              </p>
            </div>
          ) : (
            <p className="text-base text-muted-foreground">XP is added when you submit your answers.</p>
          )}
          <Button size="lg" onClick={start} disabled={busy || questions.length === 0} data-testid="button-start-quiz">
            <Pointer />
            {busy ? "Preparing…" : best ? "Retake quiz" : "Start quiz"}
          </Button>
        </section>
      ) : result ? (
        <section className="space-y-5" data-testid="quiz-results">
          <div>
            <h2 ref={resultHeading} tabIndex={-1} className="scroll-mt-20 text-headline outline-none">
              {result.score} / {result.total} correct <span className="text-muted-foreground">({percent}%)</span>
            </h2>
            <div className="mt-3">
              <QuizXpAward earnedXp={result.xpEarned} />
            </div>
            <p className="mt-2 text-base text-muted-foreground">{result.xpEarned === null ? "Your result was saved." : "Your result and XP award were saved."}</p>
          </div>
          <Progress value={percent} label="Assessment score" />
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" onClick={start} disabled={busy} data-testid="button-retry-quiz"><RotateCcw aria-hidden="true" className="h-4 w-4" />{busy ? "Preparing…" : "Retake quiz for practice"}</Button>
            {scope === "final" ? <ButtonLink href="/certificate">{result.score / result.total >= FINAL_PASS_RATIO ? "View certificate status" : "Check certificate requirements"}</ButtonLink> : null}
          </div>
          <QuizReview questions={result.questions} answers={result.answers} />
        </section>
      ) : question ? (
        <section ref={quizTop} className="scroll-mt-20 space-y-6" data-testid="quiz" aria-busy={busy}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 className="text-base font-bold">{title}</h2>
            <p role="status" aria-live="polite" className="text-base tabular-nums text-muted-foreground">Question {index + 1} of {attempt.questions.length}</p>
          </div>
          {/* Every question as a step: filled when answered, the pointer on the one shown. Press one to go to it. */}
          <nav aria-label="Questions">
            <ol className="flex flex-wrap gap-1">
              {attempt.questions.map((item, position) => {
                const done = picked[item.id] !== undefined;
                const here = position === index;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setIndex(position)}
                      aria-current={here ? "step" : undefined}
                      aria-label={`Go to question ${position + 1}${done ? ", answered" : ""}`}
                      className={cn(
                        "flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-sm border px-1.5 text-sm font-semibold tabular-nums transition-colors duration-(--motion-quick) ease-crisp",
                        here
                          ? "border-foreground text-foreground"
                          : done
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border text-muted-foreground hover:border-muted-foreground hover:text-foreground",
                      )}
                    >
                      {here ? <Pointer className="mr-1 text-xs text-primary-text" /> : null}
                      {position + 1}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
          <QuestionPrompt key={`prompt-${question.id}`} question={question} id={questionLabelId} />
          <AnswerInput
            key={question.id}
            question={question}
            value={picked[question.id]}
            disabled={busy}
            labelledBy={questionLabelId}
            onChange={response => setPicked(previous => ({ ...previous, [question.id]: response }))}
          />
          <div className="flex flex-wrap items-center gap-2.5 border-t border-border pt-5">
            <Button variant="outline" size="lg" disabled={index === 0 || busy} onClick={() => setIndex(value => value - 1)}>Back</Button>
            {index < attempt.questions.length - 1 ? (
              <Button size="lg" disabled={busy} onClick={() => setIndex(value => value + 1)} data-testid="button-next-question"><Pointer /> Next</Button>
            ) : (
              <Button size="lg" onClick={finish} disabled={busy} data-testid="button-finish-quiz">{busy ? "Submitting…" : "Finish quiz"}</Button>
            )}
            <p className="text-sm text-muted-foreground sm:ml-3">
              {answered} of {attempt.questions.length} answered. Missing answers count as incorrect.
            </p>
          </div>
          <p className="text-sm text-muted-foreground">Your answer is kept when you move between questions. Correct answers appear after you finish.</p>
        </section>
      ) : null}
    </div>
  );
}
