"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CircleCheck,
  CircleX,
  Clock,
  RotateCcw,
  Trophy,
  ArrowRight,
  ArrowLeft,
  Lock,
  Check,
  Play,
} from "lucide-react";
import { Button, ButtonLink, Badge, Progress } from "@/components/ui";
import { XP } from "@/lib/scoring";
import type { QuizQuestion } from "@/content";

export type QuizAnswer = {
  questionId: string;
  chosen: number;
  correct: boolean;
};

export type QuizOutcome = {
  score: number;
  total: number;
  seconds: number;
  answers: QuizAnswer[];
};

type QuizProps = {
  questions: QuizQuestion[];
  title: string;
  /** Exams reveal answers only at the end; lesson quizzes give instant feedback. */
  mode?: "practice" | "exam";
  best?: { best: number; total: number } | null;
  onFinish?: (outcome: QuizOutcome) => void;
  signedIn?: boolean;
};

const DIFFICULTY_TONE = {
  easy: "good",
  medium: "warn",
  hard: "bad",
} as const;

const KIND_LABEL: Record<QuizQuestion["kind"], string> = {
  concept: "Concept",
  "predict-output": "Predict the output",
  "spot-the-bug": "Spot the bug",
  syntax: "Syntax",
};

function formatClock(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

/**
 * Renders quiz option text with visible whitespace tokens (␣) when leading,
 * trailing, or multiple consecutive spaces are present so they don't blend
 * invisibly into the dark/light button background. Newlines are kept as real
 * line breaks so multi-line code options stay readable instead of collapsing
 * into one wrapped line.
 */
export function renderQuizOptionText(text: string) {
  if (!text || (!/^\s|\s$/.test(text) && !/\s{2,}/.test(text))) {
    return text;
  }
  return (
    <span className="flex flex-col items-start gap-0.5">
      {text.split("\n").map((line, lineIndex) => (
        <span
          key={lineIndex}
          className="inline-flex flex-wrap items-center"
        >
          {line.length === 0 ? (
            <span aria-hidden="true">&nbsp;</span>
          ) : (
            Array.from(line).map((char, i) => {
              if (char === " ") {
                return (
                  <span
                    key={i}
                    className="inline-flex items-center justify-center rounded px-1 py-0.5 mx-[1.5px] bg-primary-subtle text-primary-text text-2xs font-mono leading-none border border-primary-border select-none shadow-sm"
                    title="Space character"
                    aria-label="space"
                  >
                    ␣
                  </span>
                );
              }
              return <span key={i}>{char}</span>;
            })
          )}
        </span>
      ))}
    </span>
  );
}

export type QuizOptionState = "unselected" | "selected" | "correct" | "incorrect";

const OPTION_TONES: Record<QuizOptionState, string> = {
  unselected: "border-border bg-card text-foreground hover:border-primary-border hover:bg-primary-subtle",
  selected: "border-primary bg-primary-subtle text-primary-text ring-2 ring-primary-border",
  correct: "border-success bg-success-subtle text-success-text",
  incorrect: "border-danger bg-danger-subtle text-danger-text",
};

/** Shared visual feedback; a selected option makes no claim about correctness. */
export function QuizOptionButton({
  option, index, selected, state, onChoose, disabled = false,
}: {
  option: string;
  index: number;
  selected: boolean;
  state: QuizOptionState;
  onChoose: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onChoose}
      className={`flex w-full items-start gap-3 rounded-md border px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default ${OPTION_TONES[state]}`}
      data-answer-state={state}
      data-testid={`option-${index}`}
    >
      <span aria-hidden="true" className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-2xs font-semibold">
        {String.fromCharCode(65 + index)}
      </span>
      <span className="min-w-0 flex-1 break-words font-mono text-code whitespace-pre-wrap leading-relaxed">
        {renderQuizOptionText(option)}
      </span>
      {state !== "unselected" && (
        <span className="flex shrink-0 items-center gap-1 self-center text-xs font-semibold">
          {state === "incorrect" ? <CircleX aria-hidden="true" className="h-4 w-4" /> : state === "correct" ? <CircleCheck aria-hidden="true" className="h-4 w-4" /> : <Check aria-hidden="true" className="h-4 w-4" />}
          <span className="sr-only sm:not-sr-only">{state === "selected" ? "Selected" : state === "correct" ? "Correct" : "Incorrect"}</span>
        </span>
      )}
    </button>
  );
}

/** Keys and explanations reach the signed-in review only after finalization. */
export function QuizReview({ questions, answers }: { questions: QuizQuestion[]; answers: QuizAnswer[] }) {
  const answersById = new Map(answers.map(answer => [answer.questionId, answer]));
  return (
    <ol className="mt-5 space-y-4">
      {questions.map((item, position) => {
        const answer = answersById.get(item.id);
        const chosen = answer?.chosen ?? -1;
        const correct = answer?.correct === true;
        return (
          <li key={item.id} data-testid={`review-${item.id}`} data-answer-state={correct ? "correct" : "incorrect"} className={`rounded-md border-l-4 border p-3 ${correct ? "border-success-border bg-success-subtle" : "border-danger-border bg-danger-subtle"}`}>
            <div className={`mb-2 flex items-center gap-2 text-sm font-semibold ${correct ? "text-success-text" : "text-danger-text"}`}>
              {correct ? <CircleCheck aria-hidden="true" className="h-5 w-5 shrink-0" /> : <CircleX aria-hidden="true" className="h-5 w-5 shrink-0" />}
              <span>{correct ? "Correct" : chosen < 0 ? "Unanswered" : "Incorrect"}</span>
              {!correct && <span className="sr-only">Incorrect or unanswered</span>}
            </div>
            <div className="quiz-prompt mb-2 min-w-0 text-sm font-medium" dangerouslySetInnerHTML={{ __html: `${position + 1}. ${item.q}` }} />
            <p className="m-0 text-sm">
              <span className="font-medium text-success-text">Correct answer: </span>
              <span className="font-mono whitespace-pre-wrap">{renderQuizOptionText(item.options[item.answer])}</span>
            </p>
            {chosen >= 0 ? (
              <p className="mt-1 mb-0 text-sm">
                <span className={`font-medium ${correct ? "text-success-text" : "text-danger-text"}`}>You chose: </span>
                <span className="font-mono whitespace-pre-wrap">{renderQuizOptionText(item.options[chosen] ?? "Unavailable option")}</span>
              </p>
            ) : <p className="mt-1 mb-0 text-sm text-danger-text">No answer selected. This counts as incorrect.</p>}
            <p className="mt-2 mb-0 text-sm text-muted-foreground">{item.explain}</p>
          </li>
        );
      })}
    </ol>
  );
}

/** Award amounts are supplied by the server; local/guest practice awards zero. */
export function QuizXpAward({ earnedXp, guest = false }: { earnedXp: number | null; guest?: boolean }) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2" data-testid="quiz-xp">
      <Badge tone={earnedXp !== null && earnedXp > 0 ? "good" : earnedXp !== null && earnedXp < 0 ? "bad" : "neutral"} className="text-xs font-semibold">
        {earnedXp === null ? "XP award unavailable" : earnedXp > 0 ? `+${earnedXp} XP earned` : earnedXp < 0 ? `${earnedXp} XP` : "+0 XP earned"}
      </Badge>
      <span className="text-xs text-muted-foreground">
        {guest ? "Guest practice awards no XP. Sign in and complete an assessment to earn XP." : earnedXp === null ? "This older attempt has no recorded XP award. Your saved total is unchanged." : earnedXp > 0 ? "Added to your saved XP for this attempt." : earnedXp < 0 ? "XP deducted based on incorrect answers." : "No additional XP. Only an improved best result earns more or retakes are for practice."}
      </span>
    </div>
  );
}

export function Quiz({
  questions,
  title,
  mode = "practice",
  best,
  onFinish,
  signedIn = true,
}: QuizProps) {
  const [done, setDone] = useState(false);
  const [started, setStarted] = useState(false);
  const [activeQuestions, setActiveQuestions] = useState<QuizQuestion[]>(questions);
  const [prevQuestions, setPrevQuestions] = useState(questions);
  if (questions !== prevQuestions && !started && !done) {
    setPrevQuestions(questions);
    setActiveQuestions(questions);
  }
  const [finalOutcome, setFinalOutcome] = useState<QuizOutcome | null>(null);

  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [seconds, setSeconds] = useState(0);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (!started || done) return;
    const timer = window.setInterval(
      () => setSeconds((value) => value + 1),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [started, done]);

  const question = activeQuestions[index];
  const answeredCount = Object.keys(picked).length;

  const outcome = useMemo<QuizOutcome>(() => {
    if (finalOutcome) return finalOutcome;
    const answers: QuizAnswer[] = activeQuestions.map((item) => {
      const chosen = picked[item.id] ?? -1;
      return { questionId: item.id, chosen, correct: chosen === item.answer };
    });
    return {
      score: answers.filter((answer) => answer.correct).length,
      total: activeQuestions.length,
      seconds,
      answers,
    };
  }, [activeQuestions, picked, seconds, finalOutcome]);

  const finish = useCallback(() => {
    setDone(true);
    setFinalOutcome(outcome);
    if (!finishedRef.current) {
      finishedRef.current = true;
      onFinish?.(outcome);
    }
  }, [outcome, onFinish]);

  const choose = (optionIndex: number) => {
    if (!question) return;
    if (mode === "practice" && revealed[question.id]) return;
    setPicked((prev) => ({ ...prev, [question.id]: optionIndex }));
    if (mode === "practice")
      setRevealed((prev) => ({ ...prev, [question.id]: true }));
  };

  const restart = () => {
    finishedRef.current = false;
    setFinalOutcome(null);
    setActiveQuestions(questions);
    setIndex(0);
    setPicked({});
    setRevealed({});
    setDone(false);
    setSeconds(0);
    // "Try again" is itself an explicit start — the clock runs immediately.
    setStarted(true);
  };

  if (questions.length === 0) {
    return (
      <p className="rounded-md border border-border bg-card p-4 text-sm text-muted-foreground">
        No questions available for this section yet.
      </p>
    );
  }

  if (!started) {
    return (
      <div
        className="rounded-lg border border-border bg-card p-5 text-center sm:p-6"
        data-testid="quiz-start"
      >
        <h3 className="m-0 text-lg font-semibold">{title}</h3>
        <p className="mx-auto mt-2 max-w-prose text-sm text-muted-foreground">
          {questions.length} questions.{" "}
          {mode === "exam"
            ? "Answers stay hidden until you finish, and the timer starts the moment you press the button."
            : "You get instant feedback per question, and the timer starts when you press the button."}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Scoring: <span className="font-medium text-success-text">+2 XP correct</span>,{" "}
          <span className="font-medium text-danger-text">-2 XP incorrect</span>,{" "}
          <span className="font-medium text-primary-text">+10 XP perfect bonus</span>.{" "}
          XP is awarded only on your first completed attempt.
        </p>
        {best ? (
          <div className="mt-2 space-y-1">
            <p className="mt-1 text-sm text-muted-foreground">
              Your best so far:{" "}
              <span className="font-medium text-foreground">
                {best.best}/{best.total}
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              You have already completed this quiz. XP was awarded on your first attempt; retakes are for practice only.
            </p>
          </div>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">
            Sign in to earn up to{" "}
            <span className="font-semibold text-primary-text">
              +{Math.max(0, questions.length * XP.quizCorrect - questions.length * XP.quizIncorrect) + XP.perfectQuizBonus} XP
            </span>{" "}
            on your first completed attempt.
          </p>
        )}
        <Button
          size="lg"
          className="mt-4"
          onClick={() => setStarted(true)}
          data-testid="button-start-quiz"
        >
          <Play aria-hidden="true" className="h-4 w-4" /> {best ? "Retake quiz for practice" : "Start quiz"}
        </Button>
      </div>
    );
  }

  if (done) {
    const percent = Math.round((outcome.score / outcome.total) * 100);
    const verdict =
      percent === 100
        ? "Perfect run."
        : percent >= 80
          ? "Strong result."
          : percent >= 50
            ? "Good start! A quick review will lock it in."
            : "Worth another pass through the lesson.";


    return (
      <div
        className="rounded-lg border border-border bg-card p-5 select-none"
        onCopy={(e) => e.preventDefault()}
        data-testid="quiz-results"
      >
        <div className="flex flex-wrap items-center gap-3">
          <Trophy className="h-6 w-6 text-primary-text" />
          <div>
            <h3 className="m-0 text-lg font-semibold">
              {outcome.score} / {outcome.total} correct ({percent}%)
            </h3>
            <QuizXpAward earnedXp={0} guest />
            <p className="mt-1 mb-0 text-sm text-muted-foreground">
              {verdict} Finished in {formatClock(outcome.seconds)}.
              {best && best.best > outcome.score
                ? ` Your best is still ${best.best}/${best.total}.`
                : ""}
            </p>
          </div>
        </div>

        <Progress value={percent} className="mt-4" />

        {mode === "exam" && !signedIn ? (
          <div className="mt-5 rounded-lg border border-warning-border bg-warning-subtle p-4 text-center">
            <div className="flex items-center justify-center gap-2 font-medium text-foreground">
              <Lock className="h-4 w-4 text-warning-text" />
              <span>Exam answers and explanations are protected</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
              Sign in to unlock question-by-question review, save your score, and qualify for your verified certificate.
            </p>
            <ButtonLink href="/signin" size="sm" className="mt-3">
              Sign in to view answers
            </ButtonLink>
          </div>
        ) : (
          <QuizReview questions={activeQuestions} answers={outcome.answers} />
        )}

        <Button
          className="mt-5"
          variant="outline"
          onClick={restart}
          data-testid="button-retry-quiz"
        >
          <RotateCcw className="h-4 w-4" /> Try again
        </Button>
      </div>
    );
  }

  const chosen = picked[question.id] ?? -1;
  const showFeedback = mode === "practice" && revealed[question.id];

  return (
    <div
      className="rounded-lg border border-border bg-card p-4 sm:p-5 select-none"
      onCopy={(e) => e.preventDefault()}
      data-testid="quiz"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </span>
        <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5" /> {formatClock(seconds)}
        </span>
      </div>

      <Progress
        value={((index + (chosen >= 0 ? 1 : 0)) / questions.length) * 100}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">
          Question {index + 1} of {questions.length}
        </span>
        <Badge tone={DIFFICULTY_TONE[question.difficulty]}>
          {question.difficulty}
        </Badge>
        <Badge>{KIND_LABEL[question.kind]}</Badge>
      </div>

      <div
        className="quiz-prompt mt-3 text-md font-medium leading-relaxed"
        dangerouslySetInnerHTML={{ __html: question.q }}
      />

      <div className="mt-4 space-y-2">
        {question.options.map((option, optionIndex) => {
          const isChosen = chosen === optionIndex;
          const isAnswer = question.answer === optionIndex;
          const state: QuizOptionState = showFeedback && isAnswer ? "correct" : showFeedback && isChosen ? "incorrect" : isChosen ? "selected" : "unselected";
          return (
            <QuizOptionButton
              key={`${optionIndex}-${option}`}
              option={option}
              index={optionIndex}
              selected={isChosen}
              state={state}
              disabled={Boolean(showFeedback)}
              onChoose={() => choose(optionIndex)}
            />
          );
        })}
      </div>

      {showFeedback && (
        <p role="status" aria-live="polite" className="mt-3 rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
          <span className={`font-semibold ${chosen === question.answer ? "text-success-text" : "text-danger-text"}`}>{chosen === question.answer ? "Correct. " : "Incorrect. "}</span>{question.explain}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          onClick={() => setIndex((value) => Math.max(0, value - 1))}
          disabled={index === 0}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        {index < questions.length - 1 ? (
          <Button
            onClick={() => setIndex((value) => value + 1)}
            disabled={mode === "practice" && chosen < 0}
            data-testid="button-next-question"
          >
            Next <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button onClick={finish} data-testid="button-finish-quiz">
            Finish quiz
          </Button>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          {answeredCount} of {questions.length} answered
        </span>
      </div>

      {mode === "exam" && (
        <p className="mt-3 mb-0 text-xs text-muted-foreground">
          Answers stay hidden until you finish because this is an exam.
        </p>
      )}
    </div>
  );
}
