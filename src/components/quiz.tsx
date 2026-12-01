"use client";

import { ChevronRight, CircleCheck, CircleX } from "lucide-react";
import { PromptText, renderInlineCode } from "@/components/python-code";
import { AnswerReview } from "@/components/quiz-answer";
import { Badge } from "@/components/ui";
import { QUIZ_KIND_INFO, wasAnswered } from "@/lib/quiz-kinds";
import type { GradedAnswer, QuizQuestion } from "@/lib/quiz-kinds";

export { QuizOptionButton, renderQuizOptionText } from "@/components/quiz-answer";
export type { QuizOptionState } from "@/components/quiz-answer";

/** One stored answer of a finalized attempt (see GradedAnswer). */
export type QuizAnswer = GradedAnswer;

/**
 * Keys and explanations reach the signed-in review only after finalization. The
 * missed questions come first and open; the right ones are folded under them.
 */
export function QuizReview({ questions, answers }: { questions: QuizQuestion[]; answers: QuizAnswer[] }) {
  const answersById = new Map(answers.map((answer) => [answer.questionId, answer]));
  const numbered = questions.map((item, position) => ({ item, number: position + 1, answer: answersById.get(item.id) }));
  const missed = numbered.filter(({ answer }) => answer?.correct !== true);
  const right = numbered.filter(({ answer }) => answer?.correct === true);
  return (
    <div className="space-y-8">
      {missed.length ? (
        <section aria-labelledby="review-missed">
          <h2 id="review-missed" className="text-title">
            {missed.length === 1 ? "The one to look at again" : `The ${missed.length} to look at again`}
          </h2>
          <ReviewList items={missed} />
        </section>
      ) : null}
      {right.length ? (
        <details className="group" open={missed.length === 0 && right.length <= 3} data-testid="review-right">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 border-y border-border text-lg font-bold [&::-webkit-details-marker]:hidden">
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-primary-text transition-transform duration-(--motion-quick) ease-crisp group-open:rotate-90" />
            {right.length} correct {right.length === 1 ? "answer" : "answers"}
          </summary>
          <ReviewList items={right} />
        </details>
      ) : null}
    </div>
  );
}

function ReviewList({ items }: { items: { item: QuizQuestion; number: number; answer: QuizAnswer | undefined }[] }) {
  return (
    <ol className="mt-4 space-y-4">
      {items.map(({ item, number, answer }) => {
        const correct = answer?.correct === true;
        return (
          <li
            key={item.id}
            data-testid={`review-${item.id}`}
            data-answer-state={correct ? "correct" : "incorrect"}
            className={`rounded-md border p-5 ${correct ? "border-success-border bg-success-subtle" : "border-danger-border bg-danger-subtle"}`}
          >
            <div className={`mb-3 flex flex-wrap items-center gap-2 text-sm font-semibold ${correct ? "text-success-text" : "text-danger-text"}`}>
              {correct ? <CircleCheck aria-hidden="true" className="h-5 w-5 shrink-0" /> : <CircleX aria-hidden="true" className="h-5 w-5 shrink-0" />}
              <span>{correct ? "Correct" : wasAnswered(answer) ? "Incorrect" : "Unanswered"}</span>
              {!correct && <span className="sr-only">Incorrect or unanswered</span>}
              <Badge tone="neutral">{QUIZ_KIND_INFO[item.kind].label}</Badge>
            </div>
            <div className="quiz-prompt min-w-0 text-base font-semibold">
              {number}. <PromptText html={item.q} />
            </div>
            <AnswerReview question={item} answer={answer} />
            <p className="measure mt-3 mb-0 text-base leading-relaxed text-foreground">{renderInlineCode(item.explain)}</p>
          </li>
        );
      })}
    </ol>
  );
}

/** What the attempt paid, once. The server supplies the amount; no amount at all is an attempt from before awards were recorded. */
export function QuizXpAward({ earnedXp }: { earnedXp: number | null }) {
  return (
    <p className="text-base text-muted-foreground" data-testid="quiz-xp">
      {earnedXp === null ? (
        "This older attempt has no recorded XP award. Your saved total is unchanged."
      ) : earnedXp > 0 ? (
        <strong className="font-bold text-success-text">+{earnedXp} XP</strong>
      ) : (
        "No new XP: this result does not beat what you are already credited for."
      )}
    </p>
  );
}
