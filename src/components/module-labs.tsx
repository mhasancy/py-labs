"use client";

/**
 * Shared coding-practice runner. Every item uses one stable progress id, so a
 * pass follows the learner between a lesson, module and the Practice area.
 */
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Code2, FlaskConical } from "lucide-react";
import { submitExercise } from "@/app/actions/learn";
import { ExerciseCard } from "@/components/code";
import { ButtonLink } from "@/components/ui";
import {
  practiceLabProgressId,
  type CodingLab,
  type Exercise,
} from "@/content";

export type ExerciseCollectionItem = {
  progressId: string;
  title: string;
  exercise: Exercise;
};

export function ExerciseCollection({
  title,
  description,
  items,
  signedIn,
  initialPassed = {},
  sectionId,
  allHref,
  allLabel = "All module exercises",
  icon = "code",
}: {
  title: string;
  description: string;
  items: ExerciseCollectionItem[];
  signedIn: boolean;
  initialPassed?: Record<string, boolean>;
  sectionId?: string;
  allHref?: string;
  allLabel?: string;
  icon?: "code" | "lab";
}) {
  const [passed, setPassed] = useState<Record<string, boolean>>(initialPassed);
  const [note, setNote] = useState<string | null>(null);
  const passedCount = items.filter((item) => passed[item.progressId]).length;
  const Icon = icon === "lab" ? FlaskConical : Code2;

  if (!items.length) {
    return (
      <section
        className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-fg"
        id={sectionId}
      >
        No coding exercises are available in this section yet.
      </section>
    );
  }

  return (
    <section
      className="scroll-mt-20 space-y-4"
      id={sectionId}
      data-testid="exercise-collection"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Icon size={18} className="text-primary" />
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted-fg">
            {description}{" "}
            <span className="tabular-nums">
              ({passedCount}/{items.length} passed{signedIn ? "" : " this visit"})
            </span>
          </p>
        </div>
        {allHref ? (
          <ButtonLink href={allHref} variant="outline" size="sm">
            {allLabel} <ArrowRight size={15} />
          </ButtonLink>
        ) : null}
      </div>

      {!signedIn ? (
        <p className="rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-sm text-muted-fg">
          You can run every exercise now.{" "}
          <Link href="/signup" className="font-medium text-primary underline">
            Create a free ID
          </Link>{" "}
          to keep passes, code attempts and XP.
        </p>
      ) : note ? (
        <p className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm">
          {note}
        </p>
      ) : null}

      {items.map((item) => (
        <ExerciseCard
          key={item.progressId}
          exercise={item.exercise}
          exerciseId={item.progressId}
          title={item.title}
          passed={Boolean(passed[item.progressId])}
          signedIn={signedIn}
          onResult={async (result) => {
            if (result.passed) {
              setPassed((previous) => ({
                ...previous,
                [item.progressId]: true,
              }));
            }
            if (!signedIn) return;

            let response: Awaited<ReturnType<typeof submitExercise>>;
            try {
              response = await submitExercise({
                lessonId: item.progressId,
                ...result,
              });
            } catch {
              setNote(
                "Your checks ran, but the result could not be saved. Try again when your connection returns.",
              );
              return;
            }
            if (!response.ok) {
              setNote(response.message);
              return;
            }
            setNote(null);
            setPassed((previous) => ({
              ...previous,
              [item.progressId]: Boolean(
                response.data.exercises[item.progressId]?.passed,
              ),
            }));
          }}
        />
      ))}
    </section>
  );
}

export function ModuleLabs({
  moduleId,
  labs,
  signedIn,
  initialPassed = {},
  showPracticeLink = true,
}: {
  moduleId: string;
  labs: CodingLab[];
  signedIn: boolean;
  initialPassed?: Record<string, boolean>;
  showPracticeLink?: boolean;
}) {
  const items = labs.map((lab, index) => ({
    progressId: practiceLabProgressId(lab.id),
    title: `Lab ${index + 1}: ${lab.title}`,
    exercise: lab,
  }));
  const saved = Object.fromEntries(
    labs.map((lab) => [
      practiceLabProgressId(lab.id),
      Boolean(initialPassed[lab.id]),
    ]),
  );

  return (
    <ExerciseCollection
      title="Coding practice: write it yourself"
      description="Real Python, real checks: write your answer, press Run checks, and keep going until it passes."
      items={items}
      signedIn={signedIn}
      initialPassed={saved}
      sectionId="coding-practice"
      allHref={showPracticeLink ? `/practice/${moduleId}` : undefined}
      icon="lab"
    />
  );
}
