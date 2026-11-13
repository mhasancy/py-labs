"use client";

/**
 * Guided labs and practice tasks. Hints, solutions and expected output are not
 * in these props: each reveal asks `revealLessonSecret` for its paths, which
 * requires sign-in. Running code here is practice only and earns no XP.
 */
import { useId, useState, type ReactNode } from "react";
import { Eye, EyeOff, Lightbulb } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { EnrichedGuidedExercise, EnrichedPracticeTask } from "@/content";
import { parseTierHeading } from "@/lib/level-tiers";
import { BlockLabel, LessonSection } from "./section";
import { Paragraphs, RevealNotice, TitleWithTier, fileName, inlineCode } from "./text";
import { useLessonSecrets } from "./use-lesson-secrets";

type Secrets = ReturnType<typeof useLessonSecrets>;

/** Dotted secrets path of a lab or task entry, used to scope its reveal notice. */
const entryOf = (path?: string) => path?.replace(/\.[^.]+$/, "") ?? "";

/** A show/hide control whose first opening fetches `paths`; a failed fetch leaves it closed. */
function Reveal({
  secrets,
  paths,
  show,
  hide,
  icon,
  children,
}: {
  secrets: Secrets;
  paths: string[];
  show: string;
  hide: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const busy = paths.some((path) => secrets.loading[path]);
  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-expanded={open}
        aria-controls={id}
        aria-busy={busy}
        disabled={busy}
        onClick={async () => {
          if (!open && !(await secrets.reveal(...paths))) return;
          setOpen(!open);
        }}
      >
        {icon ?? (open ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />)}
        {open ? hide : show}
      </Button>
      <div id={id} hidden={!open}>
        {open ? children : null}
      </div>
    </div>
  );
}

function GuidedLab({ lab, secrets }: { lab: EnrichedGuidedExercise; secrets: Secrets }) {
  const title = parseTierHeading(lab.title).cleanTitle || lab.title;
  const hints = lab.hintsPath ? [secrets.get<string[] | string>(lab.hintsPath) ?? []].flat() : [];
  const solution = lab.solutionPath ? secrets.get<string>(lab.solutionPath) : undefined;
  const expectedOutput = lab.expectedOutputPath ? secrets.get<string>(lab.expectedOutputPath) : undefined;
  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <TitleWithTier title={lab.title} />
        {lab.difficulty ? <Badge className="capitalize">{lab.difficulty}</Badge> : null}
      </div>
      {lab.instructions ? <Paragraphs text={lab.instructions} /> : null}
      {lab.starter_code ? <CodeCard code={lab.starter_code} caption={fileName(title)} expectedOutput={expectedOutput} /> : null}
      {lab.common_mistakes?.length ? (
        <div className="space-y-2">
          <BlockLabel>Watch out for</BlockLabel>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
            {lab.common_mistakes.map((mistake, index) => (
              <li key={index}>{inlineCode(mistake)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
        {lab.hintsPath && lab.hintCount ? (
          <Reveal
            secrets={secrets}
            paths={[lab.hintsPath]}
            show={lab.hintCount === 1 ? "Show the hint" : `Show ${lab.hintCount} hints`}
            hide="Hide hints"
            icon={<Lightbulb size={14} aria-hidden="true" />}
          >
            <ol className="list-decimal space-y-1.5 rounded-xl border border-warning-border bg-warning-subtle py-3 pr-4 pl-9 text-sm leading-relaxed text-foreground">
              {hints.map((hint, index) => (
                <li key={index}>{inlineCode(hint)}</li>
              ))}
            </ol>
          </Reveal>
        ) : null}
        {lab.solutionPath ? (
          <Reveal
            secrets={secrets}
            paths={[lab.solutionPath, ...(lab.expectedOutputPath ? [lab.expectedOutputPath] : [])]}
            show="Show a solution"
            hide="Hide the solution"
          >
            <CodeCard code={solution ?? ""} caption={fileName(title, "_solution")} expectedOutput={expectedOutput} />
          </Reveal>
        ) : null}
        <RevealNotice message={secrets.noticeFor(entryOf(lab.solutionPath ?? lab.hintsPath))} />
      </div>
    </Card>
  );
}

export function GuidedLabsSection({
  lessonId,
  signedIn,
  labs,
}: {
  lessonId: string;
  signedIn: boolean;
  labs: EnrichedGuidedExercise[];
}) {
  const secrets = useLessonSecrets(lessonId, signedIn);
  return (
    <LessonSection
      id="guided-exercises"
      title="Guided labs"
      intro="Edit the starter code and run it. Hints and a solution are there when you are stuck (sign in to see them)."
    >
      <ol className="space-y-6">
        {labs.map((lab, index) => (
          <li key={index}>
            <GuidedLab lab={lab} secrets={secrets} />
          </li>
        ))}
      </ol>
    </LessonSection>
  );
}

function PracticeTask({ task, secrets }: { task: EnrichedPracticeTask; secrets: Secrets }) {
  const solution = task.solutionPath ? secrets.get<string>(task.solutionPath) : undefined;
  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-lg font-bold leading-snug text-foreground">{task.title}</h3>
        {task.time ? <Badge>About {task.time} min</Badge> : null}
      </div>
      {task.description ? <Paragraphs text={task.description} /> : null}
      {task.requirements?.length ? (
        <div className="space-y-2">
          <BlockLabel>Your program should</BlockLabel>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-foreground">
            {task.requirements.map((requirement, index) => (
              <li key={index}>{inlineCode(requirement)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {task.starterCode ? <CodeCard code={task.starterCode} caption={fileName(task.title)} /> : null}
      {task.solutionPath ? (
        <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
          <Reveal secrets={secrets} paths={[task.solutionPath]} show="Show a model solution" hide="Hide the solution">
            <CodeCard code={solution ?? ""} caption={fileName(task.title, "_solution")} />
          </Reveal>
          <RevealNotice message={secrets.noticeFor(entryOf(task.solutionPath))} />
        </div>
      ) : null}
    </Card>
  );
}

export function PracticeTasksSection({
  lessonId,
  signedIn,
  tasks,
}: {
  lessonId: string;
  signedIn: boolean;
  tasks: EnrichedPracticeTask[];
}) {
  const secrets = useLessonSecrets(lessonId, signedIn);
  return (
    <LessonSection id="practice-tasks" title="Practice tasks" intro="Open-ended problems: write the program yourself, then compare.">
      <ol className="space-y-6">
        {tasks.map((task, index) => (
          <li key={index}>
            <PracticeTask task={task} secrets={secrets} />
          </li>
        ))}
      </ol>
    </LessonSection>
  );
}
