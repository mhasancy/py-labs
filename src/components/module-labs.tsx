"use client";

/**
 * Shared coding-practice runner. Every item uses one stable progress id, so a
 * pass follows the learner between a lesson, module and the Practice area.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Code2, FlaskConical } from "lucide-react";
import { submitExercise } from "@/app/actions/learn";
import { ExerciseCard } from "@/components/code";
import { KindBadge, PredictInput, TraceTask } from "@/components/lab-task-parts";
import { ButtonLink } from "@/components/ui";
import type { LabTaskKind } from "@/content";
import { markLearningDirty } from "@/lib/learning-refresh";
import type { ClientExercise, ClientLab } from "@/lib/exercise-projection";
const practiceLabProgressId = (labId: string) => `practice:${labId}`;

export type ExerciseCollectionItem = {
  progressId: string;
  title: string;
  exercise: ClientExercise;
  /** Lesson Lab task kind; absent for plain lesson exercises and module labs. */
  kind?: LabTaskKind;
  /** trace tasks render a table instead of an editor. */
  trace?: { columns: string[]; rowCount: number };
};

export function ExerciseCollection({
  title,
  description,
  items,
  signedIn,
  initialPassed = {},
  initialStatuses = {},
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
  initialStatuses?: Record<string, string>;
  sectionId?: string;
  allHref?: string;
  allLabel?: string;
  icon?: "code" | "lab";
}) {
  const [localPassed, setPassed] = useState<Record<string, boolean>>({});
  // Navigation refreshes can preserve this island's state. Apply fresh server
  // progress without remounting editors or losing their local drafts/verdicts.
  const passed = Object.fromEntries(items.map((item) => [
    item.progressId,
    Boolean(initialPassed[item.progressId] || localPassed[item.progressId]),
  ]));
  const [note, setNote] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<Record<string, string>>({});
  const latestPredictions = useRef(predictions);
  latestPredictions.current = predictions;
  const saveSequence = useRef(0);
  const latestSaves = useRef(new Map<string, number>());
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const saves = latestSaves.current;
    return () => {
      mounted.current = false;
      saves.clear();
    };
  }, []);
  const passedCount = items.filter((item) => passed[item.progressId]).length;
  const Icon = icon === "lab" ? FlaskConical : Code2;

  if (!items.length) {
    return (
      <section
        className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground"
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
            <Icon size={18} className="text-primary-text" />
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {description}{" "}
            <span className="tabular-nums">
              ({signedIn ? `${passedCount}/${items.length} passed` : `${items.length} exercises`})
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
        <p className="rounded-lg border border-primary-border bg-primary-subtle px-3 py-2 text-sm text-muted-foreground">
          The Lab needs an account.{" "}
          <Link href="/signin" className="font-medium text-primary-text underline">
            Sign in
          </Link>{" "}
          or{" "}
          <Link href="/signup" className="font-medium text-primary-text underline">
            create a free ID
          </Link>{" "}
          to run these exercises.
        </p>
      ) : note ? (
        <p className="rounded-lg border border-warning-border bg-warning-subtle px-3 py-2 text-sm">
          {note}
        </p>
      ) : null}

      {items.map((item) => item.trace ? (
        <div key={item.progressId} className="space-y-3 rounded-lg border border-border bg-card p-4 sm:p-5" id={`exercise-${item.progressId.replace(/[^a-z0-9_-]/gi, "-")}`}>
          <h2 className="m-0 text-xl font-semibold">{item.title}</h2>
          {item.kind ? <KindBadge kind={item.kind} /> : null}
          <div className="prose-lesson text-md" dangerouslySetInnerHTML={{ __html: item.exercise.prompt }} />
          <TraceTask
            progressId={item.progressId}
            code={item.exercise.starter}
            columns={item.trace.columns}
            rowCount={item.trace.rowCount}
            signedIn={signedIn}
            passed={Boolean(passed[item.progressId])}
            onPassed={() => setPassed((previous) => ({ ...previous, [item.progressId]: true }))}
          />
        </div>
      ) : (
        <div key={item.progressId}>
          {item.kind ? <KindBadge kind={item.kind} /> : null}
          {item.kind === "predict" && signedIn ? (
            <div className="mt-3">
              <PredictInput
                value={predictions[item.progressId] ?? ""}
                onChange={(value) => setPredictions((previous) => ({ ...previous, [item.progressId]: value }))}
              />
            </div>
          ) : null}
        <ExerciseCard
          exercise={item.exercise}
          exerciseId={item.progressId}
          title={item.title}
          passed={Boolean(passed[item.progressId])}
                    initialStatus={initialStatuses[item.progressId]}
          signedIn={signedIn}
          onResult={async (result) => {
            const save = ++saveSequence.current;
            latestSaves.current.set(item.progressId, save);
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
                code: result.code,
                hintsUsed: result.hintsUsed,
                reportedOutput: result.reportedOutput,
                solutionViewed: result.solutionViewed,
                ...(item.kind === "predict" ? { prediction: latestPredictions.current[item.progressId] ?? "" } : {}),
              });
            } catch {
              if (mounted.current && save === saveSequence.current) {
                setNote(
                  "Your checks ran, but the result could not be saved. Try again when your connection returns.",
                );
              }
              return;
            }
            if (response.ok) markLearningDirty();
            if (!mounted.current || latestSaves.current.get(item.progressId) !== save) return;
            if (!response.ok) {
              if (save === saveSequence.current) setNote(response.message);
              return;
            }
            // The exercise result already labels self-reported practice. Avoid
            // inserting a success banner above every editor in this collection.
            if (save === saveSequence.current) setNote(null);
            setPassed((previous) => ({
              ...previous,
              [item.progressId]: Boolean(
                response.data.exercises[item.progressId]?.passed,
              ),
            }));
          }}
        />
        </div>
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
  labs: ClientLab[];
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
      allHref={showPracticeLink ? `/lab/module/${moduleId}` : undefined}
      icon="lab"
    />
  );
}
