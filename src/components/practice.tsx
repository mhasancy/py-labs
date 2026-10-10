/**
 * Lesson support content that stays useful beside the interactive editor:
 * one runnable worked example and concise, topic-matched further reading.
 * Learner exercises themselves live in ExerciseCard so every task can be
 * written, checked, reset, hinted and completed rather than merely revealed.
 */
import Link from "next/link";
import { BookOpen, Lightbulb } from "lucide-react";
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
    <section
      className="rounded-xl border border-border bg-muted p-4 sm:p-5"
      data-testid="further-reading"
    >
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <BookOpen size={16} className="text-primary-text" />
        References &amp; Further Reading
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Related entries from PyLabs&apos;s own reference library.
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {references.map((reference) => (
          <li key={reference.url}>
            <Link
              href={reference.url}
              className="font-medium text-primary-text hover:underline"
            >
              {reference.label}
            </Link>
            {reference.note ? (
              <span className="text-muted-foreground"> ({reference.note})</span>
            ) : null}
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
      className="rounded-xl border border-primary-border bg-primary-subtle p-4 sm:p-5"
      data-testid="worked-example"
    >
      <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
        <Lightbulb size={18} className="text-primary-text" />
        Worked example
      </h2>
      <p className="mt-2 text-md w-full max-w-none">{example.scenario}</p>
      <div className="mt-4">
        <CodeCard
          code={example.code}
          caption="Example"
          expectedOutput={example.output}
          isWorkedExample={false}
        />
      </div>
      {example.steps?.length ? (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            How it works, step by step
          </p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm">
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
