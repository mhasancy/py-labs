"use client";

import { drawLessonQuestions } from "@/lib/quiz-draw";
import Link from "@/components/link";
import { StaleSession } from "@/components/stale-session";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { beginQuiz, submitQuiz } from "@/actions/quiz-submit";
import { markGuestPractice } from "@/app/actions/guest-practice-quiz";
import { withTimeout } from "@/lib/with-timeout";
import { QuizReview, QuizXpAward } from "@/components/quiz";
import { AnswerInput, QuestionPrompt } from "@/components/quiz-answer";
import { Pointer } from "@/components/run-it/section-head";
import { Button, ButtonLink, Progress, Callout } from "@/components/ui";
import { cn } from "@/lib/utils";
import { ATTEMPT_LIMIT } from "@/lib/attempt-limit";
import { FINAL_PASS_RATIO } from "@/lib/pass-mark";
import { emitBadgeEarned, emitXpToast } from "@/components/xp-toast";
import { emitReviewCount } from "@/lib/review-events";
import { markLearningDirty } from "@/lib/learning-refresh";
import { assessmentXpRule } from "@/lib/xp/rules";
import { isAnswered } from "@/lib/quiz-kinds";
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
  /** Where a guest returns after signing in from a lesson quiz: the lesson (pinned by tests/e2e/learning.spec.ts). */
  lessonUrl?: string;
  /** A guest on a lesson quiz can practise the same questions as flashcards (plan V5). */
  practiceHref?: string;
  /** Where a pass leads, and where a miss leads back to: the one main action of the result. */
  after: { pass: { href: string; label: string }; miss: { href: string; label: string } };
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
  practiceHref,
  after,
}: QuizRunnerProps) {
  const here = usePathname();
  const [attempt, setAttempt] = useState<IssuedAssessment | null>(null);
  const [picked, setPicked] = useState<Record<string, QuizResponse>>({});
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const requestPending = useRef(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const questionLabelId = useId();
  // A visitor can practise a lesson quiz: marked on the server, never saved, no XP (plan V12).
  const guestPractice = !signedIn && scope === "lesson" && mode === "practice";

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
    if (guestPractice) {
      // No server call: the questions are already the public copy. Marking happens on Finish.
      // The same draw the server makes: a bank larger than one attempt gives a different set each time.
      setAttempt({ attemptId: "guest-practice", expiresAt: 0, questions: drawLessonQuestions(questions) });
      setPicked({});
      setIndex(0);
      setResult(null);
      requestPending.current = false;
      setBusy(false);
      return;
    }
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
    if (guestPractice) {
      try {
        const response = await withTimeout(markGuestPractice({
          scope,
          targetId,
          questionIds: attempt.questions.map((question) => question.id),
          selections: Object.entries(picked).map(([questionId, response]) => ({ questionId, ...response })),
        }));
        if (response.ok) {
          setResult({ attemptId: "guest-practice", score: response.data.correct, total: response.data.total, seconds: 0, xpEarned: null, answers: response.data.answers, questions: response.data.questions });
        } else setMessage(response.message);
      } catch {
        setMessage("Could not mark this practice in time. Press Finish again.");
      } finally {
        requestPending.current = false;
        setBusy(false);
      }
      return;
    }
    try {
      const response = await withTimeout(submitQuiz({
        attemptId: attempt.attemptId,
        selections: Object.entries(picked).map(([questionId, response]) => ({ questionId, ...response })),
      }));
      if (response.ok) {
        setResult(response.data);
        markLearningDirty();
        if (response.data.dueReviews !== null) emitReviewCount(response.data.dueReviews);
        if (response.data.xpEarned !== null && response.data.xpEarned !== 0) {
          emitXpToast(response.data.xpEarned, mode === "exam" ? "Exam completed" : "Quiz completed");
        }
        emitBadgeEarned(response.data.newAchievements);
      } else setMessage(response.message);
    } catch {
      setMessage("Could not confirm your result in time. Press Finish again; this attempt is saved at most once.");
    } finally {
      requestPending.current = false;
      setBusy(false);
    }
  }

  const nextPath = lessonUrl || here || "/quizzes";
  const signinUrl = signInHref ?? `/signin?next=${encodeURIComponent(nextPath)}`;
  const signupUrl = `/signup?next=${encodeURIComponent(nextPath)}`;
  const signInCard = (
  <section className="field flex flex-wrap items-center justify-between gap-x-column gap-y-4 rounded-lg p-panel" data-testid="quiz-signin">
    <StaleSession />
    <div className="max-w-2xl space-y-1">
      <h2 className="text-subtitle">Sign in to take this {mode === "exam" ? "exam" : "quiz"}</h2>
      <p className="text-base">
        Your answers are graded on the server, saved to your progress and earn XP.
      </p>
      {practiceHref && mode === "practice" ? (
        <p className="text-base">
          <Link href={practiceHref} className="underline underline-offset-4 hover:no-underline" data-testid="link-quiz-flashcards">
            Practise these questions as flashcards, no ID needed
          </Link>
        </p>
      ) : null}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <ButtonLink href={signinUrl} variant="inverse">
        <Pointer /> Sign in to start {mode === "exam" ? "exam" : "quiz"}
      </ButtonLink>
      <ButtonLink href={signupUrl} variant="inverse-outline">
        Create a free ID
      </ButtonLink>
    </div>
  </section>
  );
  if (!signedIn && !guestPractice) return signInCard;

  const noun = mode === "exam" ? "exam" : "quiz";
  const question = attempt?.questions[index];
  const percent = result && result.total > 0 ? Math.round(result.score / result.total * 100) : 0;
  const passed = Boolean(result && result.total > 0 && result.score / result.total >= FINAL_PASS_RATIO);
  const next = passed ? after.pass : after.miss;
  const answered = attempt ? attempt.questions.filter((item) => isAnswered(item, picked[item.id])).length : 0;

  return (
    // While it runs the page's own head steps aside (quiz-page in trace.css) and the question is the page.
    <div className="quiz-runner space-y-4" data-running={question && !result ? "true" : undefined} data-done={result ? "true" : undefined}>
      {message ? <Callout role="alert" tone="danger">{message}</Callout> : null}
      {!attempt ? (
        <section className="space-y-4" data-testid="quiz-start">
          {guestPractice ? (
            <>
              <p className="measure text-base text-muted-foreground" data-testid="quiz-guest-rule">
                Practice only: nothing is saved and no XP is earned. Answers are marked when you finish.
              </p>
              <Button size="lg" onClick={start} disabled={busy || questions.length === 0} data-testid="button-start-quiz">
                <Pointer />
                Practise this quiz
              </Button>
              {signInCard}
            </>
          ) : (
            <>
              {/* The page head says what this is, how long it is and your best; here is what it pays and by when, then Start. */}
              <p className="measure text-base text-muted-foreground" data-testid="quiz-xp-rule">
                {assessmentXpRule(scope, targetId.endsWith(":placement"))} Finish {ATTEMPT_LIMIT}; there is no timer on the page.
              </p>
              <Button size="lg" onClick={start} disabled={busy || questions.length === 0} data-testid="button-start-quiz">
                <Pointer />
                {busy ? "Preparing…" : best ? `Retake ${noun}` : `Start ${noun}`}
              </Button>
            </>
          )}
        </section>
      ) : result ? (
        <section className="space-y-block" data-testid="quiz-results">
          <div>
            <h1 ref={resultHeading} tabIndex={-1} className="scroll-mt-20 text-page outline-none">
              {result.score} / {result.total} correct <span className="text-muted-foreground">({percent}%)</span>
            </h1>
            <p className="mt-2 text-base text-muted-foreground">
              {title}. {passed ? "Passed." : `${Math.round(FINAL_PASS_RATIO * 100)}% is a pass.`}
            </p>
            {guestPractice ? (
              <p className="mt-1 text-base" data-testid="quiz-guest-result-note">
                Practice only: nothing was saved and no XP was earned. Sign in to keep your score.
              </p>
            ) : (
              <div className="mt-1">
                <QuizXpAward earnedXp={result.xpEarned} />
              </div>
            )}
          </div>
          <Progress value={percent} label="Assessment score" />
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={next.href} size="lg" data-testid="button-quiz-next">
              <Pointer /> {next.label}
            </ButtonLink>
            {guestPractice ? (
              <ButtonLink href={signinUrl} variant="outline" size="lg" data-testid="button-guest-signin">
                Sign in to keep your score
              </ButtonLink>
            ) : null}
            {result.score < result.total && !guestPractice ? (
              // Missed questions are already queued for spaced review (WI-16); this is only the way there.
              <ButtonLink href="/review" variant="outline" size="lg" data-testid="button-practise-review">
                Practise these in review
              </ButtonLink>
            ) : null}
            <Button variant="outline" size="lg" onClick={start} disabled={busy} data-testid="button-retry-quiz"><RotateCcw aria-hidden="true" className="size-4" />{busy ? "Preparing…" : guestPractice ? "Practise again" : `Retake ${noun}`}</Button>
          </div>
          <QuizReview questions={result.questions} answers={result.answers} />
        </section>
      ) : question ? (
        <section ref={quizTop} className="w-full scroll-mt-20 space-y-3" data-testid="quiz" data-question-id={question.id} aria-busy={busy}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-block gap-y-1">
            <h1 className="text-item">{title}</h1>
            <p className="flex flex-wrap gap-x-4 text-base tabular-nums text-muted-foreground">
              {/* The server stops taking this attempt then; the page runs no countdown. */}
              {guestPractice ? null : <span>Finish by {new Date(attempt.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>}
              <span role="status" aria-live="polite">Question {index + 1} of {attempt.questions.length}</span>
            </p>
          </div>
          {/* Every question as a step: filled when answered, the pointer on the one shown. Press one to go to it. */}
          <nav aria-label="Questions">
            <ol className="flex flex-wrap gap-1">
              {attempt.questions.map((item, position) => {
                const done = isAnswered(item, picked[item.id]);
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
                            : "border-input text-muted-foreground hover:border-foreground hover:text-foreground",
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
          {/* The prompt, any program and the answers stack in one column. */}
          <div className="grid max-w-4xl gap-y-4">
            <QuestionPrompt key={`prompt-${question.id}`} question={question} id={questionLabelId} />
            <AnswerInput
              key={question.id}
              question={question}
              value={picked[question.id]}
              disabled={busy}
              labelledBy={questionLabelId}
              onChange={response => setPicked(previous => ({ ...previous, [question.id]: response }))}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <Button variant="outline" size="lg" disabled={index === 0 || busy} onClick={() => setIndex(value => value - 1)}>Back</Button>
            {index < attempt.questions.length - 1 ? (
              <Button size="lg" disabled={busy} onClick={() => setIndex(value => value + 1)} data-testid="button-next-question"><Pointer /> Next</Button>
            ) : (
              <Button size="lg" onClick={finish} disabled={busy} data-testid="button-finish-quiz">{busy ? "Submitting…" : `Finish ${noun}`}</Button>
            )}
            <p className="text-sm text-muted-foreground sm:ml-3">
              {answered} of {attempt.questions.length} answered. Missing answers count as incorrect; correct ones appear after you finish.
            </p>
          </div>
        </section>
      ) : null}
    </div>
  );
}
