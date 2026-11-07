"use client";

/**
 * Inputs and result views for the question kinds beyond single choice:
 * multi-select, fill-blank, order-lines (move buttons, no drag needed) and
 * match-output. Answers use the wire shape of `KindAnswer`; nothing here sees
 * an answer key before finalization.
 */
import { useId } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { PublicQuestion } from "@/lib/assessment-contract";
import { FILL_BLANK_MAX, type KindAnswer, type KindResponse, type PublicNonChoice } from "@/lib/quiz-kinds";
import type { QuizQuestion } from "@/content";

type NonChoice = PublicNonChoice;

/** True when the learner has given a submittable answer for this question. */
export function hasAnswer(question: PublicQuestion, answer: KindAnswer | undefined): boolean {
  if (!answer) return false;
  switch (question.kind) {
    case "multi-select": return (answer.chosenOptionIds?.length ?? 0) > 0;
    case "fill-blank": return (answer.text ?? "").trim().length > 0;
    case "order-lines": return Boolean(answer.order);
    case "match-output": return (answer.pairs?.length ?? 0) > 0;
    default: return answer.chosenOptionId !== undefined;
  }
}

const codeBox = "overflow-x-auto rounded-md border border-border bg-muted p-3 font-mono text-sm";

export function NonChoiceInput({
  question,
  answer,
  disabled,
  onChange,
}: {
  question: NonChoice;
  answer: KindAnswer | undefined;
  disabled: boolean;
  onChange: (answer: KindAnswer) => void;
}) {
  const baseId = useId();
  switch (question.kind) {
    case "multi-select": {
      const chosen = new Set(answer?.chosenOptionIds ?? []);
      return (
        <fieldset className="space-y-2" disabled={disabled}>
          <legend className="mb-1 text-sm text-muted-foreground">Choose all that apply.</legend>
          {question.options.map((option, index) => {
            const id = `${question.id}:${index}`;
            return (
              <label key={id} className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-3 has-[:checked]:border-primary-border has-[:checked]:bg-primary-subtle">
                <input
                  type="checkbox"
                  checked={chosen.has(id)}
                  onChange={(event) => {
                    const next = new Set(chosen);
                    if (event.target.checked) next.add(id); else next.delete(id);
                    onChange({ chosenOptionIds: [...next] });
                  }}
                  className="mt-1 h-4 w-4"
                />
                <span className="font-mono text-sm whitespace-pre-wrap">{option}</span>
              </label>
            );
          })}
        </fieldset>
      );
    }
    case "fill-blank":
      return (
        <div className="space-y-3">
          <pre className={codeBox}><code>{question.code}</code></pre>
          <p className="text-sm text-muted-foreground">Expected output: <code className="font-mono">{question.expectedOutput}</code></p>
          <div className="space-y-1.5">
            <label htmlFor={baseId} className="text-sm font-medium">Text for the gap (___)</label>
            <input
              id={baseId}
              value={answer?.text ?? ""}
              onChange={(event) => onChange({ text: event.target.value })}
              maxLength={FILL_BLANK_MAX}
              spellCheck={false}
              autoComplete="off"
              disabled={disabled}
              className="h-10 w-full rounded-lg border border-border bg-popover px-3 font-mono text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary-border"
            />
            <p className="text-xs text-muted-foreground">Surrounding spaces are ignored. Everything else must match exactly.</p>
          </div>
        </div>
      );
    case "order-lines": {
      const order = answer?.order ?? question.lines.map((line) => line.id);
      const byId = new Map(question.lines.map((line) => [line.id, line.text]));
      const move = (from: number, to: number) => {
        const next = [...order];
        [next[from], next[to]] = [next[to], next[from]];
        onChange({ order: next });
      };
      return (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Put the lines in an order that works. Indentation is part of each line.
            Expected output: <code className="font-mono">{question.expectedOutput}</code>
          </p>
          <ol className="space-y-2" aria-label="Program lines in your order">
            {order.map((id, position) => (
              <li key={id} className="flex items-center gap-2 rounded-md border border-border p-2">
                <span className="w-6 text-right text-xs tabular-nums text-muted-foreground" aria-hidden="true">{position + 1}</span>
                <pre className="m-0 min-w-0 flex-1 overflow-x-auto font-mono text-sm"><code>{byId.get(id)}</code></pre>
                <button
                  type="button"
                  onClick={() => move(position, position - 1)}
                  disabled={disabled || position === 0}
                  aria-label={`Move line ${position + 1} up`}
                  className="rounded-md border border-border p-1.5 disabled:opacity-40"
                >
                  <ArrowUp aria-hidden="true" className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(position, position + 1)}
                  disabled={disabled || position === order.length - 1}
                  aria-label={`Move line ${position + 1} down`}
                  className="rounded-md border border-border p-1.5 disabled:opacity-40"
                >
                  <ArrowDown aria-hidden="true" className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ol>
        </div>
      );
    }
    case "match-output": {
      const pairs = answer?.pairs ?? [];
      const outputFor = (snippetId: string) => pairs.find((pair) => pair.snippetId === snippetId)?.outputId ?? "";
      const choose = (snippetId: string, outputId: string) => {
        // An output belongs to one snippet: picking it again moves it.
        const kept = pairs.filter((pair) => pair.snippetId !== snippetId && pair.outputId !== outputId);
        onChange({ pairs: outputId ? [...kept, { snippetId, outputId }] : kept });
      };
      return (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Pick the output each snippet prints. Each output is used once.</p>
          {question.snippets.map((snippet, index) => {
            const selectId = `${baseId}-${index}`;
            return (
              <div key={snippet.id} className="space-y-1.5">
                <pre className={codeBox}><code>{snippet.text}</code></pre>
                <label htmlFor={selectId} className="sr-only">Output for snippet {index + 1}</label>
                <select
                  id={selectId}
                  value={outputFor(snippet.id)}
                  onChange={(event) => choose(snippet.id, event.target.value)}
                  disabled={disabled}
                  className="h-10 w-full rounded-lg border border-border bg-popover px-3 font-mono text-sm"
                >
                  <option value="">Choose the output</option>
                  {question.outputs.map((output) => (
                    <option key={output.id} value={output.id}>{output.text}</option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      );
    }
  }
}

/** Correct answer and the learner's answer for one finalized non-choice question. */
export function NonChoiceReview({ question, response }: { question: Exclude<QuizQuestion, { answer: number }>; response: KindResponse | undefined }) {
  const answered = response !== undefined && (Array.isArray(response) ? response.length > 0 : response !== "");
  const line = (label: string, body: React.ReactNode, tone: string) => (
    <p className="mt-1 mb-0 text-sm"><span className={`font-medium ${tone}`}>{label} </span>{body}</p>
  );
  const mono = (text: string) => <span className="font-mono whitespace-pre-wrap">{text}</span>;
  let correct: React.ReactNode;
  let given: React.ReactNode = null;
  switch (question.kind) {
    case "multi-select":
      correct = mono(question.answers.map((i) => question.options[i]).join("\n"));
      given = answered && Array.isArray(response) ? mono((response as number[]).map((i) => question.options[i]).join("\n")) : null;
      break;
    case "fill-blank":
      correct = mono(question.accept.join("  or  "));
      given = answered ? mono(String(response)) : null;
      break;
    case "order-lines":
      correct = <pre className="m-0 font-mono text-sm"><code>{question.lines.join("\n")}</code></pre>;
      given = answered && Array.isArray(response) ? <pre className="m-0 font-mono text-sm"><code>{(response as string[]).join("\n")}</code></pre> : null;
      break;
    case "match-output":
      correct = <ul className="m-0 list-none p-0">{question.pairs.map((pair) => <li key={pair.snippet}>{mono(`${pair.snippet}  ->  ${pair.output}`)}</li>)}</ul>;
      given = answered && Array.isArray(response)
        ? <ul className="m-0 list-none p-0">{(response as [number, number][]).map(([snippet, output]) => <li key={snippet}>{mono(`${question.pairs[snippet]?.snippet}  ->  ${question.pairs[output]?.output}`)}</li>)}</ul>
        : null;
      break;
  }
  return (
    <>
      {line("Correct answer:", correct, "text-success-text")}
      {given ? line("You answered:", given, "text-muted-foreground") : <p className="mt-1 mb-0 text-sm text-danger-text">No answer given. This counts as incorrect.</p>}
    </>
  );
}
