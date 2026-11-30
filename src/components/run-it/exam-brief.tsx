import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Eyebrow } from "./section-head";

export type ExamFact = { label: string; value: string };
export type ExamCheck = { label: string; done: number; total: number };

/**
 * The brief above every exam: what it is, its facts (questions, pass mark,
 * what it earns) in one line, and, when the exam has prerequisites, a checklist
 * of them. Thin on purpose, because the exam itself is the page. Display only:
 * the server decides whether an attempt can start. `checks` undefined with
 * `signedIn` false shows a sign-in line instead of counts.
 */
export function ExamBrief({
  id,
  eyebrow,
  title,
  lede,
  facts,
  checks,
  signedIn,
  action,
}: {
  id: string;
  /** Only when it says something the title and the breadcrumb do not. */
  eyebrow?: ReactNode;
  title: string;
  lede: string;
  facts: ExamFact[];
  checks?: ExamCheck[];
  signedIn: boolean;
  action?: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="page-head grid gap-x-12 gap-y-5 border-b border-border pb-6 lg:grid-cols-12">
      <div className="min-w-0 space-y-3 lg:col-span-7">
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <h1 id={id} className="text-page">
          {title}
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">{lede}</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <dl className="contents">
            {facts.map((fact) => (
              <div key={fact.label} className="flex gap-1.5">
                <dt className="text-muted-foreground">{fact.label}</dt>
                <dd className="font-semibold tabular-nums text-foreground">{fact.value}</dd>
              </div>
            ))}
          </dl>
          {action}
        </div>
      </div>
      {checks ? (
        <div className="lg:col-span-5" data-testid="exam-checks">
          <p className="flex items-baseline justify-between gap-3 pb-2 text-sm">
            <span className="font-semibold">Before you start</span>
            <span className="text-muted-foreground">{signedIn ? "Your progress" : "Sign in to track"}</span>
          </p>
          <ul className="divide-y divide-border-subtle border-y border-border-subtle">
            {checks.map((check) => {
              const pass = signedIn && check.done >= check.total;
              return (
                <li key={check.label} className="flex items-center gap-3 py-2 text-sm">
                  <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
                    {pass ? <Check size={16} className="text-success-text" /> : <span className="size-1.5 rounded-full bg-border" />}
                  </span>
                  <span className="min-w-0 flex-1">{check.label}</span>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {signedIn ? `${check.done}/${check.total}` : "-"}
                  </span>
                  <span className="sr-only">{pass ? ", done" : ", not done"}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
