"use client";

/**
 * Answer controls and result views for every quiz kind, shared by the quiz
 * runner and the spaced-review session. Inputs receive only the public
 * projection; result views receive the keyed question after the server has
 * finalized the answer. Every control works from the keyboard: order-lines
 * moves lines with buttons (no drag), match-output uses one labelled select
 * per snippet.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, CircleCheck, CircleX } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { Select } from "@/components/ui-select";
import { PromptText, highlightPython, optionsAreCode, renderInlineCode } from "@/components/python-code";
import { tokenizePython } from "@/lib/python-tokens";
import { BLANK, MAX_BLANK_LENGTH, QUIZ_KIND_INFO, isChoiceKind, optionId, publicQuestion, wasAnswered } from "@/lib/quiz-kinds";
import type { GradedAnswer, PublicQuestion, QuizQuestion, QuizResponse } from "@/lib/quiz-kinds";

const CODE_BLOCK = "cm-s-PyLabs scroll-cue rounded-md border border-border bg-code-ground px-4 py-3 font-mono text-code leading-relaxed whitespace-pre text-syn-fg";
const letter = (index: number) => String.fromCharCode(65 + index);
const shownOutput = (text: string) => (text === "" ? "(prints nothing)" : text);

/* ------------------------------------------------------------ option text */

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
        <span key={lineIndex} className="inline-flex flex-wrap items-center">
          {line.length === 0 ? (
            <span aria-hidden="true">&nbsp;</span>
          ) : (
            Array.from(line).map((char, i) =>
              char === " " ? (
                <span
                  key={i}
                  className="inline-flex items-center justify-center rounded px-1 py-0.5 mx-[1.5px] bg-primary-subtle text-primary-text text-2xs font-mono leading-none border border-primary-border select-none"
                  title="Space character"
                  aria-label="space"
                >
                  ␣
                </span>
              ) : (
                <span key={i}>{char}</span>
              ),
            )
          )}
        </span>
      ))}
    </span>
  );
}

export type QuizOptionState = "unselected" | "selected" | "correct" | "incorrect";

const OPTION_TONES: Record<QuizOptionState, string> = {
  // Hover moves the edge only: a fill is what chosen looks like.
  unselected: "border-input text-foreground hover:border-foreground",
  selected: "border-primary bg-primary-subtle text-foreground",
  correct: "border-success bg-success-subtle text-success-text",
  incorrect: "border-danger bg-danger-subtle text-danger-text",
};

/** Shared visual feedback; a selected option makes no claim about correctness. */
export function QuizOptionButton({
  option,
  index,
  selected,
  state,
  onChoose,
  disabled = false,
  marker,
  code = true,
}: {
  option: string;
  index: number;
  selected: boolean;
  state: QuizOptionState;
  onChoose: () => void;
  disabled?: boolean;
  /** "box" for choose-all options; a letter otherwise. */
  marker?: "box";
  /** Code or printed output, set in the code face; a sentence is set as text. */
  code?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onChoose}
      className={`flex min-h-11 w-full cursor-pointer items-start gap-3 rounded-md border px-4 py-2 text-left text-base transition-colors duration-(--motion-quick) ease-crisp focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default ${OPTION_TONES[state]}`}
      data-answer-state={state}
      data-testid={`option-${index}`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 flex size-6 shrink-0 items-center justify-center border text-xs font-semibold ${marker === "box" ? "rounded-[2px]" : "rounded-full"} ${state === "selected" ? "border-primary bg-primary text-primary-foreground" : "border-current"}`}
      >
        {marker === "box" ? (selected ? <Check className="h-3.5 w-3.5" /> : null) : letter(index)}
      </span>
      {code ? (
        <span className="min-w-0 flex-1 break-words font-mono text-sm whitespace-pre-wrap leading-relaxed">{renderQuizOptionText(option)}</span>
      ) : (
        <span className="min-w-0 flex-1 break-words">{renderInlineCode(option)}</span>
      )}
      {state !== "unselected" && (
        <span className="flex shrink-0 items-center gap-1 self-center text-xs font-semibold">
          {state === "incorrect" ? (
            <CircleX aria-hidden="true" className="h-4 w-4" />
          ) : state === "correct" ? (
            <CircleCheck aria-hidden="true" className="h-4 w-4" />
          ) : (
            <Check aria-hidden="true" className="h-4 w-4" />
          )}
          <span className="sr-only sm:not-sr-only">{state === "selected" ? "Selected" : state === "correct" ? "Correct" : "Incorrect"}</span>
        </span>
      )}
    </button>
  );
}

/* ----------------------------------------------------------------- prompt */

/** The program of a fill-blank question, with the blank marked visually and for screen readers. */
function BlankProgram({ code }: { code: string }) {
  // Coloured as one program, so a blank inside a string does not cut the string in two.
  const tokens = tokenizePython(code);
  return (
    <pre className={CODE_BLOCK} data-testid="fill-blank-code" role="region" tabIndex={0} aria-label="Program with a blank">
      <code>
        {tokens.map(({ className, text }, index) => {
          const [before, after] = text.split(BLANK);
          if (after === undefined) return <span key={index} className={className}>{text}</span>;
          return (
            <span key={index} className={className}>
              {before}
              <span className="rounded border border-highlight-border bg-highlight-subtle px-1 text-highlight-text">
                <span aria-hidden="true">{BLANK}</span>
                <span className="sr-only">(blank)</span>
              </span>
              {after}
            </span>
          );
        })}
      </code>
    </pre>
  );
}

function ProgramOutput({ output }: { output: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">It prints</p>
      <pre className={`${CODE_BLOCK} mt-1`}>{shownOutput(output)}</pre>
    </div>
  );
}

/** The kind label, the authored prompt and the kind's fixed parts (a fill-blank program, a target output). */
export function QuestionPrompt({ question, id, className = "text-xl font-semibold leading-snug" }: { question: PublicQuestion; id: string; className?: string }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground" data-testid="question-kind">
        {QUIZ_KIND_INFO[question.kind].label}
      </p>
      <div id={id} className={`quiz-prompt ${className}`}>
        <PromptText html={question.q} />
      </div>
      <QuestionExtras question={question} />
    </div>
  );
}

/** Whether a question stands beside its answers on a wide screen: it shows a program, so together they are taller than a screen. */
export const hasProgram = (question: PublicQuestion) => question.kind === "fill-blank" || question.q.includes("<pre>") || question.q.includes("\n");

/** Which face a question's options take. What a program prints and lines of code are always code. */
const codeOptions = (question: { kind: string; options: readonly string[] }) =>
  ["predict-output", "syntax", "spot-the-bug"].includes(question.kind) || optionsAreCode(question.options);

/** A kind's fixed parts beside the prompt: the fill-blank program and the output a fill-blank or order-lines program prints. */
export function QuestionExtras({ question }: { question: PublicQuestion }) {
  return (
    <>
      {question.kind === "fill-blank" ? <BlankProgram code={question.code} /> : null}
      {question.kind === "fill-blank" || question.kind === "order-lines" ? <ProgramOutput output={question.output} /> : null}
    </>
  );
}

/* ------------------------------------------------------------------ input */

type InputProps<Q extends PublicQuestion = PublicQuestion> = {
  question: Q;
  value: QuizResponse | undefined;
  onChange: (response: QuizResponse) => void;
  disabled?: boolean;
  /** Id of the prompt element that names the control group. */
  labelledBy: string;
};

const chosenId = (value: QuizResponse | undefined) => (value && "chosenOptionId" in value ? value.chosenOptionId : undefined);

/** Moves lines with buttons and announces each move; focus follows the moved line. */
function OrderLinesInput({ question, value, onChange, disabled, labelledBy }: InputProps<Extract<PublicQuestion, { kind: "order-lines" }>>) {
  const order = value && "order" in value ? value.order : question.lines.map((line) => line.id);
  const text = new Map(question.lines.map((line) => [line.id, line.text]));
  const [announcement, setAnnouncement] = useState("");
  const [focusTarget, setFocusTarget] = useState<{ id: string; direction: "up" | "down" } | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (!focusTarget) return;
    const preferred = buttons.current.get(`${focusTarget.id}:${focusTarget.direction}`);
    const other = buttons.current.get(`${focusTarget.id}:${focusTarget.direction === "up" ? "down" : "up"}`);
    (preferred && !preferred.disabled ? preferred : other)?.focus({ preventScroll: true });
  }, [focusTarget]);

  function move(position: number, step: -1 | 1) {
    const target = position + step;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[position], next[target]] = [next[target], next[position]];
    onChange({ order: next });
    setAnnouncement(`Line moved to position ${target + 1} of ${order.length}.`);
    setFocusTarget({ id: order[position], direction: step < 0 ? "up" : "down" });
  }

  return (
    <div className="space-y-2">
      <p className="text-base text-muted-foreground">Use the arrow buttons to move a line up or down. Indentation is part of each line.</p>
      <ol aria-labelledby={labelledBy} className="border-b border-border-subtle" data-testid="order-lines">
        {order.map((id, position) => (
          <li key={id} className="flex items-center gap-2 border-t border-border-subtle py-1.5" data-testid={`order-line-${position}`}>
            <span aria-hidden="true" className="w-5 shrink-0 text-xs tabular-nums text-muted-foreground">
              {position + 1}
            </span>
            <code className="cm-s-PyLabs min-w-0 flex-1 overflow-x-auto font-mono text-code whitespace-pre text-syn-fg">{highlightPython(text.get(id) ?? "")}</code>
            <Button
              ref={(node: HTMLButtonElement | null) => {
                if (node) buttons.current.set(`${id}:up`, node);
                else buttons.current.delete(`${id}:up`);
              }}
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Move line ${position + 1} up`}
              disabled={disabled || position === 0}
              onClick={() => move(position, -1)}
            >
              <ArrowUp aria-hidden="true" className="h-4 w-4" />
            </Button>
            <Button
              ref={(node: HTMLButtonElement | null) => {
                if (node) buttons.current.set(`${id}:down`, node);
                else buttons.current.delete(`${id}:down`);
              }}
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Move line ${position + 1} down`}
              disabled={disabled || position === order.length - 1}
              onClick={() => move(position, 1)}
            >
              <ArrowDown aria-hidden="true" className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ol>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

/** Lists the shuffled outputs once, then one labelled select per snippet. */
function MatchOutputInput({ question, value, onChange, disabled, labelledBy }: InputProps<Extract<PublicQuestion, { kind: "match-output" }>>) {
  const baseId = useId();
  const matches = value && "matches" in value ? value.matches : [];
  const picked = new Map(matches.map((match) => [match.snippetId, match.outputId]));
  const options = question.outputs.map((output, index) => ({ value: output.id, label: `Output ${letter(index)}` }));

  function choose(snippetId: string, outputId: string) {
    const next = new Map(picked).set(snippetId, outputId);
    onChange({ matches: question.snippets.flatMap((snippet) => (next.has(snippet.id) ? [{ snippetId: snippet.id, outputId: next.get(snippet.id)! }] : [])) });
  }

  return (
    <div role="group" aria-labelledby={labelledBy} className="grid items-start gap-x-8 gap-y-3 lg:grid-cols-[11rem_minmax(0,1fr)]" data-testid="match-output">
      <section aria-label="Outputs">
        <ul className="grid gap-x-8 border-b border-border-subtle max-lg:sm:grid-cols-2">
          {question.outputs.map((output, index) => (
            <li key={output.id} className="border-t border-border-subtle py-2">
              <p className="text-sm font-semibold text-muted-foreground">{`Output ${letter(index)}`}</p>
              <pre className="mt-1 font-mono text-code whitespace-pre-wrap text-syn-fg">{shownOutput(output.text)}</pre>
            </li>
          ))}
        </ul>
      </section>
      <ol className="border-b border-border-subtle">
        {question.snippets.map((snippet, index) => {
          const selectId = `${baseId}-${snippet.id}`;
          return (
            <li key={snippet.id} className="grid items-center gap-x-6 gap-y-2 border-t border-border-subtle py-2 sm:grid-cols-[minmax(0,1fr)_13rem]">
              <pre className={CODE_BLOCK}>{highlightPython(snippet.code)}</pre>
              <div className="space-y-1">
                <label htmlFor={selectId} className="block text-sm font-medium lg:sr-only">
                  {`Snippet ${index + 1} prints`}
                </label>
                <Select
                  id={selectId}
                  options={options}
                  value={picked.get(snippet.id) ?? ""}
                  onValueChange={(outputId) => choose(snippet.id, outputId)}
                  disabled={disabled}
                  placeholder="Choose an output"
                  data-testid={`match-${index}`}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The answer control for one question, by kind. */
export function AnswerInput({ question, value, onChange, disabled = false, labelledBy }: InputProps) {
  const inputId = useId();
  switch (question.kind) {
    case "true-false":
      return (
        <div role="group" aria-labelledby={labelledBy} className="grid gap-2 sm:grid-cols-2">
          {[true, false].map((truth, index) => {
            const selected = value !== undefined && "truth" in value && value.truth === truth;
            return (
              <QuizOptionButton
                key={String(truth)}
                option={truth ? "True" : "False"}
                index={index}
                selected={selected}
                state={selected ? "selected" : "unselected"}
                disabled={disabled}
                onChoose={() => onChange({ truth })}
              />
            );
          })}
        </div>
      );
    case "multi-select": {
      const chosen = value && "chosenOptionIds" in value ? value.chosenOptionIds : [];
      return (
        <div className="space-y-2">
          <p className="text-base text-muted-foreground">Select every option that applies.</p>
          <div role="group" aria-labelledby={labelledBy} className="space-y-1.5">
            {question.options.map((option, index) => {
              const id = optionId(question.id, index);
              const selected = chosen.includes(id);
              return (
                <QuizOptionButton
                  key={id}
                  option={option}
                  index={index}
                  code={codeOptions(question)}
                  marker="box"
                  selected={selected}
                  state={selected ? "selected" : "unselected"}
                  disabled={disabled}
                  onChoose={() => {
                    const next = selected ? chosen.filter((item) => item !== id) : [...chosen, id];
                    // Keep option order so the same set always sends the same list.
                    onChange({ chosenOptionIds: question.options.map((_, i) => optionId(question.id, i)).filter((item) => next.includes(item)) });
                  }}
                />
              );
            })}
          </div>
        </div>
      );
    }
    case "fill-blank":
      return (
        <div className="space-y-1.5">
          <label htmlFor={inputId} className="block text-sm font-medium">
            Your answer for the blank
          </label>
          <Input
            id={inputId}
            type="text"
            value={value && "text" in value ? value.text : ""}
            onChange={(event) => onChange({ text: event.target.value })}
            maxLength={MAX_BLANK_LENGTH}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            disabled={disabled}
            className="font-mono"
            data-testid="input-blank"
          />
          <p className="text-base text-muted-foreground">Spaces around your answer are ignored; capitals and spaces inside it count.</p>
        </div>
      );
    case "order-lines":
      return <OrderLinesInput question={question} value={value} onChange={onChange} disabled={disabled} labelledBy={labelledBy} />;
    case "match-output":
      return <MatchOutputInput question={question} value={value} onChange={onChange} disabled={disabled} labelledBy={labelledBy} />;
    default:
      return (
        <div role="group" aria-labelledby={labelledBy} className="space-y-2">
          {question.options.map((option, index) => {
            const id = optionId(question.id, index);
            const selected = chosenId(value) === id;
            return (
              <QuizOptionButton
                key={id}
                option={option}
                index={index}
                code={codeOptions(question)}
                selected={selected}
                state={selected ? "selected" : "unselected"}
                disabled={disabled}
                onChoose={() => onChange({ chosenOptionId: id })}
              />
            );
          })}
        </div>
      );
  }
}

/** Kinds answered with one click; the review session checks these as soon as one is chosen. */
export const answersOnChoose = (question: PublicQuestion) => isChoiceKind(question.kind) || question.kind === "true-false";

/* ----------------------------------------------------------------- review */

/** The label on its own line, so an answer of two lines starts and stays at one edge. */
function Row({ label, tone, children }: { label: string; tone: "good" | "bad" | "plain"; children: ReactNode }) {
  const color = tone === "good" ? "text-success-text" : tone === "bad" ? "text-danger-text" : "text-foreground";
  return (
    <div className="mt-3 space-y-1 text-base">
      <p className={`m-0 text-sm font-semibold ${color}`}>{label}</p>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Code or printed output: in a block of its own when it has lines of its own. */
const Mono = ({ text }: { text: string }) =>
  text.includes("\n") ? (
    <pre className={`${CODE_BLOCK} m-0`}>{renderQuizOptionText(text)}</pre>
  ) : (
    <span className="rounded-sm border border-border-subtle bg-code-ground px-1.5 py-0.5 font-mono text-sm whitespace-pre-wrap text-syn-fg">{renderQuizOptionText(text)}</span>
  );
/** One or more options of a question, in the face they had when it was answered. */
const Options = ({ question, texts }: { question: { kind: string; options: readonly string[] }; texts: string[] }): ReactNode =>
  texts.length > 1 ? (
    <ul className="space-y-1">
      {texts.map((text) => (
        <li key={text}>
          <Options question={question} texts={[text]} />
        </li>
      ))}
    </ul>
  ) : codeOptions(question) ? (
    <Mono text={texts[0] ?? ""} />
  ) : (
    <span>{renderInlineCode(texts[0] ?? "")}</span>
  );
const ProgramText = ({ text }: { text: string }) => <pre className={`${CODE_BLOCK} m-0`}>{highlightPython(text)}</pre>;

/** The key and the learner's answer for one finalized question, by kind. */
export function AnswerReview({ question, answer }: { question: QuizQuestion; answer: GradedAnswer | undefined }) {
  const correct = answer?.correct === true;
  const yours = correct ? "good" : "bad";
  const response = answer?.response;
  if (!wasAnswered(answer)) {
    return (
      <>
        <KeyRows question={question} />
        <p className="mt-3 mb-0 text-base text-danger-text">No answer given. This counts as incorrect.</p>
      </>
    );
  }
  const shown = publicQuestion(question);
  let given: ReactNode = null;
  switch (question.kind) {
    case "true-false":
      given = <Mono text={answer!.chosen === 0 ? "True" : "False"} />;
      break;
    case "multi-select": {
      const ids = response && "chosenOptionIds" in response ? response.chosenOptionIds : [];
      const texts = question.options.filter((_, i) => ids.includes(optionId(question.id, i)));
      given = texts.length ? <Options question={question} texts={texts} /> : <span className="text-muted-foreground">nothing selected</span>;
      break;
    }
    case "fill-blank": {
      const text = response && "text" in response ? response.text : "";
      given = text ? <Mono text={text} /> : <span className="text-muted-foreground">an empty blank</span>;
      break;
    }
    case "order-lines": {
      const lines = shown.kind === "order-lines" ? new Map(shown.lines.map((line) => [line.id, line.text])) : new Map<string, string>();
      const order = response && "order" in response ? response.order : [];
      given = <ProgramText text={order.map((id) => lines.get(id) ?? "").join("\n")} />;
      break;
    }
    case "match-output": {
      const { snippets, outputs } = shown.kind === "match-output" ? shown : { snippets: [], outputs: [] };
      const picked = new Map((response && "matches" in response ? response.matches : []).map((match) => [match.snippetId, match.outputId]));
      given = (
        <ul className="space-y-1">
          {snippets.map((snippet, index) => {
            const position = outputs.findIndex((output) => output.id === picked.get(snippet.id));
            return (
              <li key={index}>
                Snippet {index + 1}: {position < 0 ? <span className="text-muted-foreground">no output chosen</span> : <Mono text={shownOutput(outputs[position].text)} />}
              </li>
            );
          })}
        </ul>
      );
      break;
    }
    default:
      given = <Options question={question} texts={[question.options[answer!.chosen] ?? "Unavailable option"]} />;
  }
  const yourRow = (
    <Row label={question.kind === "order-lines" ? "Your order" : "You answered"} tone={yours}>
      {given}
    </Row>
  );
  // A right answer is the key: saying it twice says nothing. A blank can have several right answers.
  if (correct) return question.kind === "fill-blank" ? yourRow : <KeyRows question={question} />;
  return (
    // What was said beside what is right, so the difference is one look.
    <div className="grid items-start gap-x-8 md:grid-cols-2">
      {yourRow}
      <KeyRows question={question} />
    </div>
  );
}

function KeyRows({ question }: { question: QuizQuestion }) {
  switch (question.kind) {
    case "true-false":
      return (
        <Row label="Correct answer" tone="good">
          <Mono text={question.answer ? "True" : "False"} />
        </Row>
      );
    case "multi-select":
      return (
        <Row label="Correct options" tone="good">
          <Options question={question} texts={question.answer.map((index) => question.options[index])} />
        </Row>
      );
    case "fill-blank":
      return (
        <Row label={question.answer.length > 1 ? "Accepted answers" : "Correct answer"} tone="good">
          <Mono text={question.answer.join(" or ")} />
        </Row>
      );
    case "order-lines":
      return (
        <Row label="Correct program" tone="good">
          <ProgramText text={question.lines.join("\n")} />
        </Row>
      );
    case "match-output":
      return (
        <Row label="Correct pairs" tone="good">
          <ul className="space-y-1">
            {question.pairs.map((pair, index) => (
              <li key={index}>
                Snippet {index + 1}: <Mono text={shownOutput(pair.output)} />
              </li>
            ))}
          </ul>
        </Row>
      );
    default:
      return (
        <Row label="Correct answer" tone="good">
          <Options question={question} texts={[question.options[question.answer]]} />
        </Row>
      );
  }
}
