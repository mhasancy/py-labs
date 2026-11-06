import { publicQuestion } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { QuizRunner } from "@/components/quiz-runner";
import {
  MODULES,
  MODULE_EXAM_SIZE,
  exerciseIdsForModule,
  getModule,
  moduleQuestions,
  sampleQuestions,
} from "@/content";
import { currentUser } from "@/lib/session";
import { lessonHref } from "@/lib/lesson-url";
import { progressSnapshot } from "@/db/queries/analytics";
import { lessonTimerOffIds } from "@/db/queries/learning";
import { withTimerOff } from "@/lib/practice-lock";

export function generateStaticParams() {
  return MODULES.map((courseModule) => ({ id: courseModule.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const courseModule = getModule(id);
  return courseModule
    ? {
        title: `${courseModule.title} exam`,
        description: `A module exam for ${courseModule.title}.`,
      }
    : { title: "Exam not found" };
}

export default async function ModuleExamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const courseModule = getModule(id);
  if (!courseModule) notFound();
  const user = await currentUser();
  const progress = user
    ? withTimerOff(...(await Promise.all([progressSnapshot(user.id), lessonTimerOffIds(user.id)])))
    : null;
  const best = progress ? (progress.quizzes[`module:${courseModule.id}`] ?? null) : null;

  let locked = false;
  let lockedReason = "";
  let lockedActionHref = `/module/${courseModule.id}`;
  let lockedActionLabel = "Go to module lessons";

  if (!user) {
    locked = true;
    lockedReason = `This module exam is locked. You must sign in to take the ${courseModule.title} module exam, test your knowledge, and earn exam XP.`;
    lockedActionHref = `/signin?next=${encodeURIComponent(`/exam/module/${courseModule.id}`)}`;
    lockedActionLabel = "Sign in to take exam";
  } else if (progress) {
    const incompleteLessons = courseModule.lessons.filter((l) => !progress.lessons[l.id]?.completed);
    const incompleteQuizzes = courseModule.lessons.filter((l) => !progress.quizzes["lesson:" + l.id]);
    const exerciseIds = exerciseIdsForModule(courseModule);
    const incompleteExercises = exerciseIds.filter((exId) => !progress.exercises[exId]?.passed);

    if (incompleteLessons.length > 0) {
      locked = true;
      lockedReason = `This module exam is locked. You must complete all ${courseModule.lessons.length} lessons in ${courseModule.title} before taking the exam (${courseModule.lessons.length - incompleteLessons.length}/${courseModule.lessons.length} completed).`;
      lockedActionHref = lessonHref(incompleteLessons[0].id);
      lockedActionLabel = `Go to next lesson: ${incompleteLessons[0].title}`;
    } else if (incompleteQuizzes.length > 0) {
      locked = true;
      lockedReason = `This module exam is locked. You must complete all lesson quizzes in ${courseModule.title} before taking the module exam (${courseModule.lessons.length - incompleteQuizzes.length}/${courseModule.lessons.length} completed).`;
      lockedActionHref = `/quiz/${incompleteQuizzes[0].id}`;
      lockedActionLabel = `Take quiz for: ${incompleteQuizzes[0].title}`;
    } else if (incompleteExercises.length > 0) {
      locked = true;
      lockedReason = `This module exam is locked. You must complete all coding practice in ${courseModule.title} before taking the module exam (${exerciseIds.length - incompleteExercises.length}/${exerciseIds.length} passed).`;
      lockedActionHref = `/practice/${courseModule.id}`;
      lockedActionLabel = "Go to module practice";
    }
  }

  const questions = sampleQuestions(
    await moduleQuestions(courseModule.id),
    MODULE_EXAM_SIZE,
  );

  return (
    <div className="mx-auto max-w-5xl">
      <Crumbs
        items={[
          { label: "Quizzes", href: "/quizzes" },
          {
            label: courseModule.title,
            href: `/module/${courseModule.id}`,
          },
          { label: "Module exam" },
        ]}
      />
      <header className="mb-6 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary-text uppercase">
          Module exam
        </p>
        <h1 className="mt-2 text-3xl font-semibold">
          {courseModule.title}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {questions.length} questions shuffled from every lesson in this
          module. Answers stay hidden until you finish.
        </p>
      </header>
      <QuizRunner
        questions={questions.map(publicQuestion)}
        title={`${courseModule.title} exam`}
        mode="exam"
        scope="module"
        targetId={courseModule.id}
        best={best}
        signedIn={Boolean(user)}
        locked={locked}
        lockedReason={lockedReason}
        lockedActionHref={lockedActionHref}
        lockedActionLabel={lockedActionLabel}
      />
    </div>
  );
}
