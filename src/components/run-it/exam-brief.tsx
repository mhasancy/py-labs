import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { PageHero } from "./page-hero";

export type ExamFact = { label: string; value: string };
/** `unit` names one and many of what is counted, for a visitor's "4 lessons". */
export type ExamCheck = { label: string; done: number; total: number; unit: [one: string, many: string] };

/**
 * The brief above every exam: what it is, its facts (questions, time, pass mark,
 * what it earns) in one line, and, when the exam has prerequisites, a checklist
 * of them. Thin on purpose, because the exam itself is the page. Display only:
 * the server decides whether an attempt can start.
 */
export function ExamBrief({
  id,
  crumbs,
  title,
  lede,
  facts,
  checks,
  signedIn,
  action,
}: {
  id: string;
  crumbs: ReactNode;
  title: string;
  lede: string;
  facts: ExamFact[];
  checks?: ExamCheck[];
  signedIn: boolean;
  action?: ReactNode;
}) {
  return (
    <PageHero
      id={id}
      className="quiz-head head-foot-actions"
      crumbs={crumbs}
      title={title}
      lede={lede}
      facts={
        <div className="flex flex-wrap items-center gap-x-block gap-y-2">
          <dl className="contents">
            {facts.map((fact) => (
              <div key={fact.label} className="flex gap-1.5">
                <dt className="text-muted-foreground">{fact.label}</dt>
                <dd className="font-semibold tabular-nums text-foreground">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      }
      actions={action}
      panel={
        checks ? (
          <div data-testid="exam-checks">
            <p className="pb-1 text-base font-semibold">Before you start</p>
            <ul className="divide-y divide-border-subtle">
              {checks.map((check) => {
                const pass = signedIn && check.done >= check.total;
                return (
                  <li key={check.label} className="flex items-center gap-3 py-1.5 text-base">
                    {signedIn ? (
                      <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
                        {pass ? <Check className="size-4 text-success-text" /> : <span className="size-1.5 rounded-full bg-border" />}
                      </span>
                    ) : null}
                    <span className="min-w-0 flex-1">{check.label}</span>
                    <span className="tabular-nums text-muted-foreground">{/* A learner sees what they did; a visitor sees what the exam covers, never a bare number that reads as progress. */}
                    {signedIn ? `${check.done} of ${check.total}` : `${check.total} ${check.unit[check.total === 1 ? 0 : 1]}`}</span>
                    {signedIn ? <span className="sr-only">{pass ? ", done" : ", not done"}</span> : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : undefined
      }
    />
  );
}
