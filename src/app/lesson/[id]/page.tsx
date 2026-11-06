import { lessonSummary, publicQuestion } from "@/lib/assessment-contract";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { ComponentType } from "react";
import type { LessonSummary } from "@/lib/assessment-contract";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  ListChecks,
  CheckCircle2,
} from "lucide-react";
import { WhatIsPythonView, FirstProgramView, FileHandlingView, PathlibFilesView, CsvProcessingView, JsonHandlingView, EncodingsBinaryView, DataPipelineView, ErrorsExceptionsView, TryExceptBlocksView, CustomExceptionsView, AssertDefensiveView, PatternMatchingView, SyntaxCommentsView, VariablesConstantsView, DataTypesConversionView, OperatorsView, OperatorPrecedenceView, InputOutputView, IfElseView, ForLoopView, WhileBreakContinueView, ListsView, ListAlgorithmsView, TuplesView, StringsView, StringMethodsView, ComprehensionsView, SetsDictsView, DictionariesView, DictMethodsView, SetsView, SpecializedCollectionsView, NestedDataStructuresView, FunctionsView, FunctionArgumentsView, VariableArgumentsView, ScopeRecursionView, RecursionView, IntrospectionView, LambdaBuiltinsView, MapFilterReduceView, ModulesPackagesView, DecoratorsView, OopClassesView, InitSelfAttributesView, MethodsClassStaticView, InheritanceView, EncapsulationPropertyView, DunderMethodsView, IteratorsGeneratorsView, GeneratorsYieldView, ContextManagersView, ItertoolsToolsView, TypeAnnotationsView, RegexBasicsView, RegexAdvancedView, DatetimeDatesView, DatetimeParsingView, RandomModuleView, MathStatisticsView } from "./lazy-views";
import { Blocks } from "@/components/blocks";
import { Crumbs } from "@/components/crumbs";
import { LessonClient } from "@/components/lesson-client";
import { NoteEditor } from "@/components/note-editor";
import { PracticeSection } from "@/components/practice";
import { SaveButton } from "@/components/save-button";
import { EnrichedLessonView } from "@/components/enriched-lesson-view";
import { LessonOutro } from "@/components/lesson-outro";
import { Badge, ButtonLink } from "@/components/ui";
import {
  LESSONS,
  MODULES,
  getLesson,
  loadLesson,
  moduleForLesson,
  nextLesson,
  previousLesson,
  getCheatSheet,
} from "@/content";
import { currentUser } from "@/lib/session";
import { getNote, isBookmarked, lessonTimerOffIds } from "@/db/queries/learning";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { clientExercise } from "@/lib/exercise-projection";
import { lessonHref, lessonSlug } from "@/lib/lesson-url";
import { QUIZ_COMPLETED_LESSONS } from "@/lib/lesson-completion";

/**
 * All 29 lessons are known at build time, so they are pre-rendered as static
 * HTML. The per-user badges below are the only dynamic part, and they come from
 * the request's own render, which is why this page is fast but never stale.
 */
export function generateStaticParams() {
  return LESSONS.map((lesson) => ({ id: lessonSlug(lesson.id) }));
}

function resolveLessonId(id: string): string {
  if (id === "introduction-to-python") return "what-is-python";
  return id;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const canonicalId = resolveLessonId(id);
  const lesson = getLesson(canonicalId);
  if (!lesson) return { title: "Lesson not found" };
  return {
    title: lesson.title,
    description: lesson.summary,
  };
}

/** Lessons with their own hand-built view; everything else uses the generic layout below. */
const BESPOKE_VIEWS: Record<string, ComponentType<{ lesson: LessonSummary; signedIn?: boolean }>> = {
  "what-is-python": WhatIsPythonView,
  "introduction-to-python": WhatIsPythonView,
  "first-program": FirstProgramView,
  "file-handling": FileHandlingView,
  "errors-exceptions": ErrorsExceptionsView,
  "try-except-blocks": TryExceptBlocksView,
  "custom-exceptions": CustomExceptionsView,
  "assert-defensive": AssertDefensiveView,
  "pattern-matching": PatternMatchingView,
  "oop-classes": OopClassesView,
  "init-self-attributes": InitSelfAttributesView,
  "methods-class-static": MethodsClassStaticView,
  "inheritance": InheritanceView,
  "encapsulation-property": EncapsulationPropertyView,
  "dunder-methods": DunderMethodsView,
  "iterators-generators": IteratorsGeneratorsView,
  "generators-yield": GeneratorsYieldView,
  "context-managers": ContextManagersView,
  "itertools-tools": ItertoolsToolsView,
  "type-annotations": TypeAnnotationsView,
  "regex-basics": RegexBasicsView,
  "regex-advanced": RegexAdvancedView,
  "datetime-dates": DatetimeDatesView,
  "datetime-parsing": DatetimeParsingView,
  "random-module": RandomModuleView,
  "math-statistics": MathStatisticsView,
  "pathlib-files": PathlibFilesView,
  "csv-processing": CsvProcessingView,
  "json-handling": JsonHandlingView,
  "encodings-binary": EncodingsBinaryView,
  "data-pipeline": DataPipelineView,
  "syntax-comments": SyntaxCommentsView,
  "variables-constants": VariablesConstantsView,
  "data-types-conversion": DataTypesConversionView,
  "operators": OperatorsView,
  "operator-precedence": OperatorPrecedenceView,
  "input-output": InputOutputView,
  "if-else": IfElseView,
  "for-loop": ForLoopView,
  "while-break-continue": WhileBreakContinueView,
  "lists": ListsView,
  "list-algorithms": ListAlgorithmsView,
  "tuples": TuplesView,
  "strings": StringsView,
  "string-methods": StringMethodsView,
  "comprehensions": ComprehensionsView,
  "sets-dicts": SetsDictsView,
  "dictionaries": DictionariesView,
  "dict-methods": DictMethodsView,
  "sets": SetsView,
  "specialized-collections": SpecializedCollectionsView,
  "nested-data-structures": NestedDataStructuresView,
  "functions": FunctionsView,
  "function-arguments": FunctionArgumentsView,
  "variable-arguments": VariableArgumentsView,
  "scope-recursion": ScopeRecursionView,
  "recursion": RecursionView,
  "introspection": IntrospectionView,
  "lambda-builtins": LambdaBuiltinsView,
  "map-filter-reduce": MapFilterReduceView,
  "modules-packages": ModulesPackagesView,
  "decorators": DecoratorsView,
};

export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const canonicalId = resolveLessonId(id);

  const lesson = await loadLesson(canonicalId);
  const courseModule = lesson ? moduleForLesson(lesson.id) : undefined;
  if (!lesson || !courseModule) notFound();

  // Content-only lessons read no learner data: the quiz and the lab are separate pages.
  const contentOnly = QUIZ_COMPLETED_LESSONS.has(lesson.id);
  const user = contentOnly ? null : await currentUser();
  const [progress, timerOffIds, initialNote, isSaved] = user
    ? await Promise.all([
        progressSnapshot(user.id),
        lessonTimerOffIds(user.id),
        getNote(user.id, lesson.id),
        isBookmarked(user.id, "lesson", lesson.id),
      ])
    : [EMPTY_PROGRESS, [], "", false];
  const lessonState = progress.lessons[lesson.id];
  const exerciseState = progress.exercises[lesson.id];
  const quizBest = progress.quizzes[`lesson:${lesson.id}`] ?? null;
  const timerOff = timerOffIds.includes(lesson.id);

  const prev = previousLesson(lesson.id);
  const next = nextLesson(lesson.id);

  const moduleNumber = MODULES.findIndex((m) => m.id === courseModule.id) + 1;
  const lessonNumber = courseModule.lessons.findIndex((l) => l.id === lesson.id) + 1;
  const summary = lessonSummary(lesson, { moduleNumber, lessonNumber });
  const nextModule = next ? moduleForLesson(next.id) : undefined;
  // Explore searches, references and the quiz / lab / next-lesson cards that close every lesson.
  const outro = (
    <LessonOutro
      lessonId={lesson.id}
      moduleId={courseModule.id}
      quizCount={lesson.quiz.length}
      extras={lesson.extras}
      references={lesson.practice?.references ?? []}
      next={
        next && nextModule
          ? { id: next.id, title: next.title, number: nextModule.lessons.findIndex((l) => l.id === next.id) + 1 }
          : undefined
      }
    />
  );

  const BespokeView = BESPOKE_VIEWS[lesson.id];
  if (BespokeView) {
    if (lesson.id === "what-is-python") {
      return (
        <article className="mx-auto max-w-[960px]">
          <Crumbs
            items={[
              { label: "Course", href: "/course" },
              {
                label: courseModule.title,
                href: `/module/${courseModule.id}`,
              },
              { label: lesson.title },
            ]}
          />

          <div className="mt-6">
            <BespokeView lesson={summary} />
          </div>

          <nav className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            {prev ? (
              <ButtonLink
                href={lessonHref(prev.id)}
                variant="outline"
                className="max-w-[45%]"
                data-testid="button-prev-lesson"
              >
                <ArrowLeft size={16} className="shrink-0" />
                <span className="truncate">{prev.title}</span>
              </ButtonLink>
            ) : (
              <span />
            )}
            {next ? (
              <ButtonLink
                href={lessonHref(next.id)}
                className="max-w-[52%]"
                data-testid="button-next-lesson"
              >
                <span className="truncate">{next.title}</span>
                <ArrowRight size={16} className="shrink-0" />
              </ButtonLink>
            ) : (
              <ButtonLink href="/exam/final">Take the final exam</ButtonLink>
            )}
          </nav>
        </article>
      );
    }

    return (
      <article className="mx-auto max-w-[960px]">
        <Crumbs
          items={[
            { label: "Course", href: "/course" },
            {
              label: courseModule.title,
              href: `/module/${courseModule.id}`,
            },
            { label: lesson.title },
          ]}
        />

        {user ? (
          <div className="mt-4 flex justify-end">
            <SaveButton kind="lesson" targetId={lesson.id} initialSaved={isSaved} />
          </div>
        ) : null}

        <div className="mt-6">
          <BespokeView lesson={summary} signedIn={Boolean(user)} />
        </div>

        {lesson.practice && !contentOnly ? (
          <div className="mt-12">
            <PracticeSection practice={lesson.practice} lessonId={lesson.id} showReferences={false} />
          </div>
        ) : null}

        {contentOnly ? null : (<>
        <NoteEditor
          lessonId={lesson.id}
          initialNote={initialNote}
          signedIn={Boolean(user)}
        />

        <LessonClient
          key={lesson.id}
          lessonId={lesson.id}
          lessonTitle={lesson.title}
          moduleId={courseModule.id}
          signedIn={Boolean(user)}
          exercise={lesson.exercise ? clientExercise(lesson.id, lesson.exercise) : undefined}
          exercisePassed={Boolean(exerciseState?.passed)}
          exerciseEarnedXp={exerciseState?.xpEarned}
          exerciseInitialStatus={exerciseState?.status}
          requiredMinutes={lesson.minutes}
          questions={lesson.quiz.map(publicQuestion)}
          quizBest={
            quizBest ? { best: quizBest.best, total: quizBest.total } : null
          }
          completed={Boolean(lessonState?.completed)}
          hasCheatSheet={Boolean(getCheatSheet(courseModule.id))}
          moduleLessonIds={courseModule.lessons.map((item) => item.id)}
          timerOff={timerOff}
          initialModuleCompleted={courseModule.lessons.filter(
            (item) => progress.lessons[item.id]?.completed,
          ).length}
        />
        </>)}

        {outro}

        <nav className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={lessonHref(prev.id)}
              variant="outline"
              className="max-w-[45%]"
              data-testid="button-prev-lesson"
            >
              <ArrowLeft size={16} className="shrink-0" />
              <span className="truncate">{prev.title}</span>
            </ButtonLink>
          ) : (
            <span />
          )}
          {next ? (
            <ButtonLink
              href={lessonHref(next.id)}
              className="max-w-[52%]"
              data-testid="button-next-lesson"
            >
              <span className="truncate">{next.title}</span>
              <ArrowRight size={16} className="shrink-0" />
            </ButtonLink>
          ) : (
            <ButtonLink href="/exam/final">Take the final exam</ButtonLink>
          )}
        </nav>
      </article>
    );
  }

  if (lesson.enriched) {
    return (
      <article className="mx-auto max-w-[960px]">
        <Crumbs
          items={[
            { label: "Course", href: "/course" },
            {
              label: courseModule.title,
              href: `/module/${courseModule.id}`,
            },
            { label: lesson.title },
          ]}
        />

        <div className="mt-6">
          <EnrichedLessonView
            lesson={summary}
            enriched={lesson.enriched}
          />
        </div>

        {lesson.practice ? (
          <div className="mt-12">
            <PracticeSection practice={lesson.practice} lessonId={lesson.id} showReferences={false} />
          </div>
        ) : null}

        <NoteEditor
          lessonId={lesson.id}
          initialNote={initialNote}
          signedIn={Boolean(user)}
        />

        <LessonClient
          key={lesson.id}
          lessonId={lesson.id}
          lessonTitle={lesson.title}
          moduleId={courseModule.id}
          signedIn={Boolean(user)}
          exercise={lesson.exercise ? clientExercise(lesson.id, lesson.exercise) : undefined}
          exercisePassed={Boolean(exerciseState?.passed)}
          exerciseEarnedXp={exerciseState?.xpEarned}
          exerciseInitialStatus={exerciseState?.status}
          requiredMinutes={lesson.minutes}
          questions={lesson.quiz.map(publicQuestion)}
          quizBest={
            quizBest ? { best: quizBest.best, total: quizBest.total } : null
          }
          completed={Boolean(lessonState?.completed)}
          hasCheatSheet={Boolean(getCheatSheet(courseModule.id))}
          moduleLessonIds={courseModule.lessons.map((item) => item.id)}
          timerOff={timerOff}
          initialModuleCompleted={courseModule.lessons.filter(
            (item) => progress.lessons[item.id]?.completed,
          ).length}
        />

        {outro}

        <nav className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={lessonHref(prev.id)}
              variant="outline"
              className="max-w-[45%]"
              data-testid="button-prev-lesson"
            >
              <ArrowLeft size={16} className="shrink-0" />
              <span className="truncate">{prev.title}</span>
            </ButtonLink>
          ) : (
            <span />
          )}
          {next ? (
            <ButtonLink
              href={lessonHref(next.id)}
              className="max-w-[52%]"
              data-testid="button-next-lesson"
            >
              <span className="truncate">{next.title}</span>
              <ArrowRight size={16} className="shrink-0" />
            </ButtonLink>
          ) : (
            <ButtonLink href="/exam/final">Take the final exam</ButtonLink>
          )}
        </nav>
      </article>
    );
  }

  return (
    <article className="mx-auto max-w-5xl">
      <Crumbs
        items={[
          { label: "Course", href: "/course" },
          {
            label: courseModule.title,
            href: `/module/${courseModule.id}`,
          },
          { label: lesson.title },
        ]}
      />

      <header>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              {lesson.title}
            </h1>
            <p className="mt-2 text-lg text-muted-foreground">{lesson.summary}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user ? (
              <SaveButton
                kind="lesson"
                targetId={lesson.id}
                initialSaved={isSaved}
              />
            ) : null}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge className="gap-1">
            <Clock size={12} /> {lesson.minutes} min read
          </Badge>
          <Badge className="gap-1">
            <ListChecks size={12} /> {lesson.quiz.length} quiz questions
          </Badge>
          {lessonState?.completed ? <Badge tone="good">Completed</Badge> : null}
          {quizBest ? (
            <Badge tone="primary" className="tabular-nums">
              Best quiz {quizBest.best}/{quizBest.total}
            </Badge>
          ) : null}
        </div>
      </header>

      <div className="prose-lesson mt-6 w-full max-w-none">
        <Blocks blocks={lesson.blocks} lessonId={lesson.id} />
      </div>

      {lesson.keyPoints?.length ? (
        <section className="my-8 rounded-xl border border-primary-border bg-primary-subtle p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <CheckCircle2 size={16} className="text-primary-text" /> Key points
          </h2>
          <ul className="mt-3 space-y-1.5 text-md">
            {lesson.keyPoints.map((point) => (
              <li key={point} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span dangerouslySetInnerHTML={{ __html: point }} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {lesson.practice ? (
        <PracticeSection practice={lesson.practice} lessonId={lesson.id} showReferences={false} />
      ) : null}

      <NoteEditor
        lessonId={lesson.id}
        initialNote={initialNote}
        signedIn={Boolean(user)}
      />

      <LessonClient
        key={lesson.id}
        lessonId={lesson.id}
        lessonTitle={lesson.title}
        moduleId={courseModule.id}
        signedIn={Boolean(user)}
        exercise={lesson.exercise ? clientExercise(lesson.id, lesson.exercise) : undefined}
        exercisePassed={Boolean(exerciseState?.passed)}
        exerciseEarnedXp={exerciseState?.xpEarned}
        exerciseInitialStatus={exerciseState?.status}
        requiredMinutes={lesson.minutes}
        questions={lesson.quiz.map(publicQuestion)}
        quizBest={
          quizBest ? { best: quizBest.best, total: quizBest.total } : null
        }
        completed={Boolean(lessonState?.completed)}
        hasCheatSheet={Boolean(getCheatSheet(courseModule.id))}
        moduleLessonIds={courseModule.lessons.map((item) => item.id)}
        timerOff={timerOff}
        initialModuleCompleted={courseModule.lessons.filter(
          (item) => progress.lessons[item.id]?.completed,
        ).length}
      />

      {outro}

      <nav className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        {prev ? (
          <ButtonLink
            href={lessonHref(prev.id)}
            variant="outline"
            className="max-w-[45%]"
            data-testid="button-prev-lesson"
          >
            <ArrowLeft size={16} className="shrink-0" />
            <span className="truncate">{prev.title}</span>
          </ButtonLink>
        ) : (
          <span />
        )}
        {next ? (
          <ButtonLink
            href={lessonHref(next.id)}
            className="max-w-[52%]"
            data-testid="button-next-lesson"
          >
            <span className="truncate">{next.title}</span>
            <ArrowRight size={16} className="shrink-0" />
          </ButtonLink>
        ) : (
          <ButtonLink href="/exam/final">Take the final exam</ButtonLink>
        )}
      </nav>
    </article>
  );
}
