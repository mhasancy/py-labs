import { lessonSummary, publicQuestion } from "@/lib/assessment-contract";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  ListChecks,
  CheckCircle2,
} from "lucide-react";
import { Blocks } from "@/components/blocks";
import { Crumbs } from "@/components/crumbs";
import { LessonClient } from "@/components/lesson-client";
import { NoteEditor } from "@/components/note-editor";
import { PracticeSection } from "@/components/practice";
import { SaveButton } from "@/components/save-button";
import { WhatIsPythonView } from "./what-is-python-view";
import { FirstProgramView } from "./first-program-view";
import { FileHandlingView } from "./file-handling-view";
import { PathlibFilesView } from "./pathlib-files-view";
import { CsvProcessingView } from "./csv-processing-view";
import { JsonHandlingView } from "./json-handling-view";
import { EncodingsBinaryView } from "./encodings-binary-view";
import { DataPipelineView } from "./data-pipeline-view";
import { ErrorsExceptionsView } from "./errors-exceptions-view";
import { TryExceptBlocksView } from "./try-except-blocks-view";
import { CustomExceptionsView } from "./custom-exceptions-view";
import { AssertDefensiveView } from "./assert-defensive-view";
import { PatternMatchingView } from "./pattern-matching-view";
import { SyntaxCommentsView } from "./syntax-comments-view";
import { VariablesConstantsView } from "./variables-constants-view";
import { DataTypesConversionView } from "./data-types-conversion-view";
import { OperatorsView } from "./operators-view";
import { OperatorPrecedenceView } from "./operator-precedence-view";
import { InputOutputView } from "./input-output-view";
import { IfElseView } from "./if-else-view";
import { ForLoopView } from "./for-loop-view";
import { WhileBreakContinueView } from "./while-break-continue-view";
import { ListsView } from "./lists-view";
import { ListAlgorithmsView } from "./list-algorithms-view";
import { TuplesView } from "./tuples-view";
import { StringsView } from "./strings-view";
import { StringMethodsView } from "./string-methods-view";
import { ComprehensionsView } from "./comprehensions-view";
import { SetsDictsView } from "./sets-dicts-view";
import { DictionariesView } from "./dictionaries-view";
import { DictMethodsView } from "./dict-methods-view";
import { SetsView } from "./sets-view";
import { SpecializedCollectionsView } from "./specialized-collections-view";
import { NestedDataStructuresView } from "./nested-data-structures-view";
import { FunctionsView } from "./functions-view";
import { FunctionArgumentsView } from "./function-arguments-view";
import { VariableArgumentsView } from "./variable-arguments-view";
import { ScopeRecursionView } from "./scope-recursion-view";
import { RecursionView } from "./recursion-view";
import { IntrospectionView } from "./introspection-view";
import { LambdaBuiltinsView } from "./lambda-builtins-view";
import { MapFilterReduceView } from "./map-filter-reduce-view";
import { ModulesPackagesView } from "./modules-packages-view";
import { DecoratorsView } from "./decorators-view";
import { OopClassesView } from "./oop-classes-view";
import { InitSelfAttributesView } from "./init-self-attributes-view";
import { MethodsClassStaticView } from "./methods-class-static-view";
import { InheritanceView } from "./inheritance-view";
import { EncapsulationPropertyView } from "./encapsulation-property-view";
import { DunderMethodsView } from "./dunder-methods-view";
import { IteratorsGeneratorsView } from "./iterators-generators-view";
import { GeneratorsYieldView } from "./generators-yield-view";
import { ContextManagersView } from "./context-managers-view";
import { ItertoolsToolsView } from "./itertools-tools-view";
import { TypeAnnotationsView } from "./type-annotations-view";
import { RegexBasicsView } from "./regex-basics-view";
import { RegexAdvancedView } from "./regex-advanced-view";
import { DatetimeDatesView } from "./datetime-dates-view";
import { DatetimeParsingView } from "./datetime-parsing-view";
import { RandomModuleView } from "./random-module-view";
import { MathStatisticsView } from "./math-statistics-view";
import { EnrichedLessonView } from "@/components/enriched-lesson-view";
import { Badge, ButtonLink } from "@/components/ui";
import {
  LESSONS,
  MODULES,
  getLesson,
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

/**
 * All 29 lessons are known at build time, so they are pre-rendered as static
 * HTML. The per-user badges below are the only dynamic part, and they come from
 * the request's own render — which is why this page is fast but never stale.
 */
export function generateStaticParams() {
  return LESSONS.map((lesson) => ({ id: lesson.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const lesson = getLesson(id);
  if (!lesson) return { title: "Lesson not found" };
  return {
    title: lesson.title,
    description: lesson.summary,
  };
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;


  const lesson = getLesson(id);
  const courseModule = lesson ? moduleForLesson(lesson.id) : undefined;
  if (!lesson || !courseModule) notFound();

  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const lessonState = progress.lessons[lesson.id];
  const exerciseState = progress.exercises[lesson.id];
  const quizBest = progress.quizzes[`lesson:${lesson.id}`] ?? null;
  const timerOff = user ? (await lessonTimerOffIds(user.id)).includes(lesson.id) : false;
  const initialNote = user ? await getNote(user.id, lesson.id) : "";
  const isSaved = user ? await isBookmarked(user.id, "lesson", lesson.id) : false;

  const prev = previousLesson(lesson.id);
  const next = nextLesson(lesson.id);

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
          <WhatIsPythonView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "first-program") {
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
          <FirstProgramView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "file-handling") {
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
          <FileHandlingView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "errors-exceptions") {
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
          <ErrorsExceptionsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "try-except-blocks") {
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
          <TryExceptBlocksView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "custom-exceptions") {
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
          <CustomExceptionsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "assert-defensive") {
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
          <AssertDefensiveView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "pattern-matching") {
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
          <PatternMatchingView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "oop-classes") {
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
          <OopClassesView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "init-self-attributes") {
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
          <InitSelfAttributesView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "methods-class-static") {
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
          <MethodsClassStaticView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "inheritance") {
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
          <InheritanceView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "encapsulation-property") {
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
          <EncapsulationPropertyView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "dunder-methods") {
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
          <DunderMethodsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "iterators-generators") {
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
          <IteratorsGeneratorsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "generators-yield") {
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
          <GeneratorsYieldView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "context-managers") {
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
          <ContextManagersView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "itertools-tools") {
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
          <ItertoolsToolsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "type-annotations") {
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
          <TypeAnnotationsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "regex-basics") {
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
          <RegexBasicsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "regex-advanced") {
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
          <RegexAdvancedView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "datetime-dates") {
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
          <DatetimeDatesView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "datetime-parsing") {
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
          <DatetimeParsingView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "random-module") {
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
          <RandomModuleView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "math-statistics") {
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
          <MathStatisticsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "pathlib-files") {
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
          <PathlibFilesView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "csv-processing") {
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
          <CsvProcessingView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "json-handling") {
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
          <JsonHandlingView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "encodings-binary") {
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
          <EncodingsBinaryView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "data-pipeline") {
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
          <DataPipelineView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "syntax-comments") {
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
          <SyntaxCommentsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "variables-constants") {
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
          <VariablesConstantsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "data-types-conversion") {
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
          <DataTypesConversionView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "operators") {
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
          <OperatorsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "operator-precedence") {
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
          <OperatorPrecedenceView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "input-output") {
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
          <InputOutputView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "if-else") {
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
          <IfElseView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "for-loop") {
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
          <ForLoopView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "while-break-continue") {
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
          <WhileBreakContinueView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "lists") {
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
          <ListsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "list-algorithms") {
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
          <ListAlgorithmsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "tuples") {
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
          <TuplesView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "strings") {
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
          <StringsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "string-methods") {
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
          <StringMethodsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "comprehensions") {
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
          <ComprehensionsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
              className="max-w-[52%]"
              data-testid="button-next-lesson"
            >
              <span className="truncate">{next.title}</span>
              <ArrowRight size={16} className="shrink-0" />
            </ButtonLink>
          ) : (
            <ButtonLink href="/module/dictionaries-sets">
              <span>Next: Module 04 (Dictionaries & Sets)</span>
              <ArrowRight size={16} className="shrink-0 ml-1.5" />
            </ButtonLink>
          )}
        </nav>
      </article>
    );
  }

  if (lesson.id === "sets-dicts") {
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
          <SetsDictsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "dictionaries") {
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
          <DictionariesView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "dict-methods") {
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
          <DictMethodsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "sets") {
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
          <SetsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "specialized-collections") {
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
          <SpecializedCollectionsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "nested-data-structures") {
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
          <NestedDataStructuresView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
              className="max-w-[52%]"
              data-testid="button-next-lesson"
            >
              <span className="truncate">{next.title}</span>
              <ArrowRight size={16} className="shrink-0" />
            </ButtonLink>
          ) : (
            <ButtonLink href="/module/functions">Advance to Module 05: Functions</ButtonLink>
          )}
        </nav>
      </article>
    );
  }

  if (lesson.id === "functions") {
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
          <FunctionsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "function-arguments") {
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
          <FunctionArgumentsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "variable-arguments") {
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
          <VariableArgumentsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "scope-recursion") {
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
          <ScopeRecursionView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "recursion") {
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
          <RecursionView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "introspection") {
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
          <IntrospectionView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "lambda-builtins") {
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
          <LambdaBuiltinsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "map-filter-reduce") {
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
          <MapFilterReduceView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "modules-packages") {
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
          <ModulesPackagesView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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

  if (lesson.id === "decorators") {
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
          <DecoratorsView lesson={lessonSummary(lesson)} />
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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
    const moduleIdx = MODULES.findIndex((m) => m.id === courseModule.id);
    const moduleNumber = moduleIdx >= 0 ? moduleIdx + 1 : 1;
    const lessonIndex = courseModule.lessons.findIndex((l) => l.id === lesson.id);
    const lessonNumber = (lessonIndex >= 0 ? lessonIndex : 0) + 1;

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
            lesson={lessonSummary(lesson)}
            enriched={lesson.enriched}
            moduleNumber={moduleNumber}
            lessonNumber={lessonNumber}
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

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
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
              href={`/lesson/${next.id}`}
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
            <p className="mt-2 text-lg text-muted-fg">{lesson.summary}</p>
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
        <section className="my-8 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <CheckCircle2 size={16} className="text-primary" /> Key points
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
        <PracticeSection practice={lesson.practice} lessonId={lesson.id} />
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

      <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        {prev ? (
          <ButtonLink
            href={`/lesson/${prev.id}`}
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
            href={`/lesson/${next.id}`}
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
