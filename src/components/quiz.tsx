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
} from "lucide-react";
import { Button, Badge, Progress } from "@/components/ui";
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

export function Quiz({
  questions,
  title,
  mode = "practice",
  best,
  onFinish,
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
      <p className="rounded-md border border-border bg-card p-4 text-sm text-muted-fg">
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
        <p className="mx-auto mt-2 max-w-prose text-sm text-muted-fg">
          {questions.length} questions.{" "}
          {mode === "exam"
            ? "Answers stay hidden until you finish, and the timer starts the moment you press the button."
            : "You get instant feedback per question, and the timer starts when you press the button."}
        </p>
        {best ? (
          <p className="mt-1 text-sm text-muted-fg">
            Your best so far:{" "}
            <span className="font-medium text-fg">
              {best.best}/{best.total}
            </span>
          </p>
        ) : null}
        <Button
          size="lg"
          className="mt-4"
          onClick={() => setStarted(true)}
          data-testid="button-start-quiz"
        >
          Start quiz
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
        className="rounded-lg border border-border bg-card p-5"
        data-testid="quiz-results"
      >
        <div className="flex flex-wrap items-center gap-3">
          <Trophy className="h-6 w-6 text-primary" />
          <div>
            <h3 className="m-0 text-lg font-semibold">
              {outcome.score} / {outcome.total} correct ({percent}%)
            </h3>
            <p className="m-0 text-sm text-muted-fg">
              {verdict} Finished in {formatClock(outcome.seconds)}.
              {best && best.best > outcome.score
                ? ` Your best is still ${best.best}/${best.total}.`
                : ""}
            </p>
          </div>
        </div>

        <Progress value={percent} className="mt-4" />

        <ol className="mt-5 space-y-4">
          {activeQuestions.map((item, position) => {
            const chosen = picked[item.id] ?? -1;
            const correct = chosen === item.answer;
            return (
              <li key={item.id} className="rounded-md border border-border p-3">
                <div className="mb-2 flex items-start gap-2">
                  {correct ? (
                    <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  ) : (
                    <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-bad" />
                  )}
                  <div
                    className="quiz-prompt min-w-0 flex-1 text-sm font-medium"
                    dangerouslySetInnerHTML={{
                      __html: `${position + 1}. ${item.q}`,
                    }}
                  />
                </div>
                <p className="m-0 text-sm">
                  <span className="text-muted-fg">Correct answer: </span>
                  <span className="font-mono whitespace-pre-wrap">{item.options[item.answer]}</span>
                </p>
                {chosen >= 0 && !correct && (
                  <p className="m-0 text-sm">
                    <span className="text-muted-fg">You chose: </span>
                    <span className="font-mono whitespace-pre-wrap">{item.options[chosen]}</span>
                  </p>
                )}
                {chosen < 0 && (
                  <p className="m-0 text-sm text-muted-fg">Not answered.</p>
                )}
                <p className="mt-2 mb-0 text-sm text-muted-fg">
                  {item.explain}
                </p>
              </li>
            );
          })}
        </ol>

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
      className="rounded-lg border border-border bg-card p-4 sm:p-5"
      data-testid="quiz"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-fg">
          {title}
        </span>
        <span className="ml-auto flex items-center gap-1 text-xs text-muted-fg">
          <Clock className="h-3.5 w-3.5" /> {formatClock(seconds)}
        </span>
      </div>

      <Progress
        value={((index + (chosen >= 0 ? 1 : 0)) / questions.length) * 100}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-fg">
          Question {index + 1} of {questions.length}
        </span>
        <Badge tone={DIFFICULTY_TONE[question.difficulty]}>
          {question.difficulty}
        </Badge>
        <Badge>{KIND_LABEL[question.kind]}</Badge>
      </div>

      <div
        className="quiz-prompt mt-3 text-[15px] font-medium leading-relaxed"
        dangerouslySetInnerHTML={{ __html: question.q }}
      />

      <div className="mt-4 space-y-2">
        {question.options.map((option, optionIndex) => {
          const isChosen = chosen === optionIndex;
          const isAnswer = question.answer === optionIndex;
          let tone = "border-border hover:border-primary/60 hover:bg-primary/5";
          if (showFeedback && isAnswer) tone = "border-good bg-good/10 text-good";
          else if (showFeedback && isChosen) tone = "border-bad bg-bad/10 text-bad";
          else if (!showFeedback && isChosen)
            tone = "border-primary bg-primary/10";

          return (
            <button
              key={`${optionIndex}-${option}`}
              type="button"
              onClick={() => choose(optionIndex)}
              className={`flex w-full items-start gap-3 rounded-md border px-3 py-2.5 text-left text-sm transition-colors ${tone}`}
              data-testid={`option-${optionIndex}`}
            >
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px] font-semibold">
                {String.fromCharCode(65 + optionIndex)}
              </span>
              <span className="min-w-0 flex-1 break-words font-mono text-[13px] whitespace-pre-wrap leading-relaxed">
                {option}
              </span>
              {showFeedback && isAnswer && (
                <CircleCheck className="h-4 w-4 shrink-0 text-good" />
              )}
              {showFeedback && isChosen && !isAnswer && (
                <CircleX className="h-4 w-4 shrink-0 text-bad" />
              )}
            </button>
          );
        })}
      </div>

      {showFeedback && (
        <p className="mt-3 rounded-md border border-border bg-bg-subtle/40 px-3 py-2 text-sm text-muted-fg">
          {question.explain}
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
        <span className="ml-auto text-xs text-muted-fg">
          {answeredCount} of {questions.length} answered
        </span>
      </div>

      {mode === "exam" && (
        <p className="mt-3 mb-0 text-xs text-muted-fg">
          Answers stay hidden until you finish because this is an exam.
        </p>
      )}
    </div>
  );
}
