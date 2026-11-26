import { FINAL_PASS_RATIO, publicQuestion } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { ExamBrief } from "@/components/run-it";
import { XP_RULES } from "@/lib/xp/rules";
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
import { labModuleHref } from "@/lib/course-url";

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
  const progress = user ? await progressSnapshot(user.id) : null;
  const best = progress ? (progress.quizzes[`module:${courseModule.id}`] ?? null) : null;
  const exerciseIds = exerciseIdsForModule(courseModule);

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
      lockedReason = `This module exam is locked. You must pass every ${courseModule.title} Lab task before taking the module exam (${exerciseIds.length - incompleteExercises.length}/${exerciseIds.length} passed).`;
      lockedActionHref = labModuleHref(courseModule.id);
      lockedActionLabel = "Open the module Lab";
    }
  }

  const questions = sampleQuestions(
    await moduleQuestions(courseModule.id),
    MODULE_EXAM_SIZE,
  );

  const lessonCount = courseModule.lessons.length;
  const checks = [
    {
      label: "Lessons complete",
      done: progress ? courseModule.lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length : 0,
      total: lessonCount,
    },
    {
      label: "Lesson quizzes taken",
      done: progress ? courseModule.lessons.filter((lesson) => progress.quizzes[`lesson:${lesson.id}`]).length : 0,
      total: lessonCount,
    },
    ...(exerciseIds.length
      ? [{ label: "Lab tasks passed", done: progress ? exerciseIds.filter((exId) => progress.exercises[exId]?.passed).length : 0, total: exerciseIds.length }]
      : []),
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-8">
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
      <ExamBrief
        id="module-exam-title"
        eyebrow="Module exam"
        title={courseModule.title}
        lede={`${questions.length} questions shuffled from every lesson in this module. Answers stay hidden until you finish.`}
        facts={[
          { label: "Questions", value: String(questions.length) },
          { label: "Pass mark", value: `${Math.round(FINAL_PASS_RATIO * 100)}%` },
          { label: "XP", value: `${XP_RULES.moduleExamPass} + ${XP_RULES.moduleExamPerfectBonus} perfect` },
          ...(best ? [{ label: "Best", value: `${best.best}/${best.total}` }] : []),
        ]}
        checks={checks}
        signedIn={Boolean(user)}
      />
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
