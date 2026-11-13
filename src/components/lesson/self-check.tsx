"use client";

/**
 * Unscored practice questions. The props carry no answer or explanation: the
 * first choice on a question fetches both through `revealLessonSecret`, which
 * requires sign-in. Nothing here is recorded or earns XP.
 */
import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { QuizPrompt } from "@/components/python-code";
import type { EnrichedQuizQuestion } from "@/content";
import { LessonSection } from "./section";
import { RevealNotice, inlineCode } from "./text";
import { useLessonSecrets } from "./use-lesson-secrets";

type Secrets = ReturnType<typeof useLessonSecrets>;

const entryOf = (path: string) => path.replace(/\.[^.]+$/, "");
const LETTERS = "ABCDEFGHIJ";

function optionClass(state: "idle" | "correct" | "wrong" | "other") {
  switch (state) {
    case "correct":
      return "border-success-border bg-success-subtle text-success-text font-semibold";
    case "wrong":
      return "border-danger-border bg-danger-subtle text-danger-text font-semibold";
    case "other":
      return "border-border-subtle bg-muted text-muted-foreground";
    default:
      return "border-border bg-card text-foreground hover:border-primary-border hover:bg-muted";
  }
}

function Question({
  question,
  number,
  chosen,
  onChoose,
  secrets,
}: {
  question: EnrichedQuizQuestion;
  number: number;
  chosen: number | undefined;
  onChoose: (option: number) => void;
  secrets: Secrets;
}) {
  const answered = chosen !== undefined;
  const answer = secrets.get<number>(question.answerPath);
  const explanation = secrets.get<string>(question.explainPath);
  const correct = answered && chosen === answer;
  const busy = Boolean(secrets.loading[question.answerPath]);
  const promptId = `${question.id}-prompt`;

  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Question {number}</p>
        {question.difficulty ? <Badge className="capitalize">{question.difficulty}</Badge> : null}
      </div>
      <div id={promptId} className="space-y-3 text-base font-semibold leading-snug text-foreground">
        <QuizPrompt html={question.q} />
      </div>
      <ul role="list" aria-labelledby={promptId} aria-busy={busy} className="grid gap-2.5">
        {question.options.map((option, index) => {
          const state = !answered ? "idle" : index === answer ? "correct" : index === chosen ? "wrong" : "other";
          return (
            <li key={index}>
              <button
                type="button"
                aria-pressed={chosen === index}
                disabled={answered || busy}
                onClick={() => onChoose(index)}
                className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm leading-relaxed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border disabled:cursor-default ${optionClass(state)}`}
              >
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-card font-mono text-xs text-muted-foreground">
                  {LETTERS[index] ?? index + 1}
                </span>
                <span className="flex-1">{inlineCode(option)}</span>
                {state === "correct" ? <CheckCircle2 size={18} className="shrink-0" aria-label="Correct answer" /> : null}
                {state === "wrong" ? <XCircle size={18} className="shrink-0" aria-label="Your answer" /> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <RevealNotice message={secrets.noticeFor(entryOf(question.answerPath))} />
      <div role="status" aria-live="polite">
        {answered ? (
          <div className={`space-y-1.5 rounded-xl border p-4 ${correct ? "border-success-border bg-success-subtle" : "border-danger-border bg-danger-subtle"}`}>
            <p className={`text-sm font-bold ${correct ? "text-success-text" : "text-danger-text"}`}>
              {correct ? "Correct." : `Not quite. The answer is ${LETTERS[answer ?? -1] ?? "marked above"}.`}
            </p>
            {explanation ? <p className="text-sm leading-relaxed text-foreground">{inlineCode(explanation)}</p> : null}
          </div>
        ) : null}
      </div>
    </Card>
  );
}

export function SelfCheckSection({
  lessonId,
  signedIn,
  questions,
}: {
  lessonId: string;
  signedIn: boolean;
  questions: EnrichedQuizQuestion[];
}) {
  const secrets = useLessonSecrets(lessonId, signedIn);
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const answered = questions.filter((question) => chosen[question.id] !== undefined).length;

  const choose = async (question: EnrichedQuizQuestion, option: number) => {
    if (!(await secrets.reveal(question.answerPath, question.explainPath))) return;
    setChosen((previous) => ({ ...previous, [question.id]: option }));
  };

  return (
    <LessonSection
      id="quiz-booster"
      title="Check yourself"
      intro="Practice questions before the lesson quiz. They are not scored or saved (sign in to see answers)."
    >
      <p className="text-sm font-semibold text-muted-foreground">
        {answered} of {questions.length} answered
      </p>
      <ol className="space-y-5">
        {questions.map((question, index) => (
          <li key={question.id}>
            <Question
              question={question}
              number={index + 1}
              chosen={chosen[question.id]}
              onChoose={(option) => void choose(question, option)}
              secrets={secrets}
            />
          </li>
        ))}
      </ol>
    </LessonSection>
  );
}
