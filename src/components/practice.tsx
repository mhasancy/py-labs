/**
 * Lesson support content that stays useful beside the interactive editor:
 * one runnable worked example and concise, topic-matched further reading.
 * Learner exercises themselves live in ExerciseCard so every task can be
 * written, checked, reset, hinted and completed rather than merely revealed.
 */
import Link from "@/components/link";
import type { LessonReference, PracticeSet } from "@/content";
import { CodeCard } from "@/components/code";

export function PracticeSection({
  practice,
  showReferences = true,
}: {
  practice: PracticeSet;
  lessonId?: string;
  showReferences?: boolean;
}) {
  if (!practice.example && (!practice.references?.length || !showReferences)) return null;

  return (
    <section className="my-10 space-y-8" data-testid="practice-section">
      {practice.example ? (
        <WorkedExampleCard example={practice.example} />
      ) : null}
      {showReferences ? (
        <FurtherReading references={practice.references ?? []} />
      ) : null}
    </section>
  );
}

export function FurtherReading({
  references,
}: {
  references: LessonReference[];
}) {
  if (!references.length) return null;

  return (
    <section className="grid gap-x-12 gap-y-3 lg:grid-cols-[14rem_minmax(0,1fr)]" data-testid="further-reading">
      <h2 className="text-lg font-bold tracking-tight">Look it up</h2>
      <ul className="border-t border-border-subtle">
        {references.map((reference) => (
          <li key={reference.url} className="border-b border-border-subtle">
            <Link
              href={reference.url}
              className="row-link flex min-h-12 flex-wrap items-baseline gap-x-3 py-3 text-base hover:bg-muted"
            >
              <span className="font-semibold underline decoration-border underline-offset-4">{reference.label}</span>
              {reference.note ? <span className="text-muted-foreground">{reference.note}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function WorkedExampleCard({
  example,
}: {
  example: PracticeSet["example"];
}) {
  if (!example) return null;
  return (
    <div
      className="scope"
      data-testid="worked-example"
    >
      <h2 className="text-title">Worked example</h2>
      <p className="measure mt-2 text-base leading-relaxed">{example.scenario}</p>
      <div className="mt-4">
        <CodeCard
          code={example.code}
          caption="Example"
          expectedOutput={example.output}
        />
      </div>
      {example.steps?.length ? (
        <div className="mt-4">
          <p className="text-base font-semibold">How it works, step by step</p>
          <ol className="measure mt-2 list-decimal space-y-1.5 pl-5 text-base leading-relaxed">
            {example.steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}

export type { LessonReference };
