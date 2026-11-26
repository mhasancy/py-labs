import type { ReactNode } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { Eyebrow } from "./section-head";

export type ExamFact = { label: string; value: string };
export type ExamCheck = { label: string; done: number; total: number };

/**
 * The brief above every exam (R4, Run it): what it is, its facts (questions,
 * pass mark, what it earns) and, when the exam has prerequisites, a checklist
 * of them read like Lab tests. Display only: the server decides whether an
 * attempt can start. `checks` undefined with `signedIn` false shows a sign-in
 * line instead of counts.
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
  eyebrow: ReactNode;
  title: string;
  lede: string;
  facts: ExamFact[];
  checks?: ExamCheck[];
  signedIn: boolean;
  action?: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="grid gap-8 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-12 lg:gap-10">
      <div className="space-y-5 lg:col-span-7">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 id={id} className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
          {title}
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">{lede}</p>
        <dl className="flex flex-wrap gap-2">
          {facts.map((fact) => (
            <div key={fact.label} className="rounded-full border border-border bg-background px-3 py-1 text-xs">
              <dt className="inline text-muted-foreground">{fact.label}: </dt>
              <dd className="inline font-mono font-medium tabular-nums text-foreground">{fact.value}</dd>
            </div>
          ))}
        </dl>
        {action ? <div className="flex flex-wrap gap-2">{action}</div> : null}
      </div>
      {checks ? (
        <div className="overflow-hidden rounded-xl border border-border bg-popover lg:col-span-5" data-testid="exam-checks">
          <p className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5 text-xs">
            <span className="font-mono text-muted-foreground">before you start</span>
            <span className="text-muted-foreground">{signedIn ? "Your progress" : "Sign in to track"}</span>
          </p>
          <ul className="divide-y divide-border-subtle">
            {checks.map((check) => {
              const pass = signedIn && check.done >= check.total;
              return (
                <li key={check.label} className="flex items-center gap-3 px-4 py-3 text-sm">
                  {pass ? (
                    <CheckCircle2 size={18} className="shrink-0 text-success-text" aria-hidden="true" />
                  ) : (
                    <Circle size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                  )}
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
