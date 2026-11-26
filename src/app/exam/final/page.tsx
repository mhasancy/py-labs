import { publicQuestion } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import { Award } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { ExamBrief } from "@/components/run-it";
import { XP_RULES } from "@/lib/xp/rules";
import { QuizRunner } from "@/components/quiz-runner";
import { ButtonLink } from "@/components/ui";
import { FINAL_EXAM_SIZE, MODULES, allQuestions, exerciseIdsForModule, sampleQuestions } from "@/content";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { DEFAULT_COURSE_PATH } from "@/lib/course-catalog";

export const metadata: Metadata = {
  title: "Final exam",
  description: "A full-course Python final exam.",
};

export default async function FinalExamPage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : null;
  const best = progress ? (progress.quizzes["final:all"] ?? null) : null;

  let locked = false;
  let lockedReason = "";
  let lockedActionHref = DEFAULT_COURSE_PATH;
  let lockedActionLabel = "Open the course";

  if (!user) {
    locked = true;
    lockedReason = "The Final Exam is locked. You must sign in and complete the course curriculum before taking the full-course final examination.";
    lockedActionHref = "/signin?next=/exam/final";
    lockedActionLabel = "Sign in to continue";
  } else if (progress) {
    let missingLessonCount = 0;
    let missingQuizCount = 0;
    let missingExerciseCount = 0;
    let missingExamCount = 0;
    let firstIncompleteModule = null;

    for (const courseModule of MODULES) {
      const incLessons = courseModule.lessons.filter((l) => !progress.lessons[l.id]?.completed);
      const incQuizzes = courseModule.lessons.filter((l) => !progress.quizzes["lesson:" + l.id]);
      const exIds = exerciseIdsForModule(courseModule);
      const incExercises = exIds.filter((id) => !progress.exercises[id]?.passed);
      const examDone = Boolean(progress.quizzes["module:" + courseModule.id]);

      missingLessonCount += incLessons.length;
      missingQuizCount += incQuizzes.length;
      missingExerciseCount += incExercises.length;
      if (!examDone) missingExamCount++;

      if (!firstIncompleteModule && (incLessons.length > 0 || incQuizzes.length > 0 || incExercises.length > 0 || !examDone)) {
        firstIncompleteModule = courseModule;
      }
    }

    if (missingLessonCount > 0 || missingQuizCount > 0 || missingExerciseCount > 0 || missingExamCount > 0) {
      locked = true;
      const parts: string[] = [];
      if (missingLessonCount > 0) parts.push(`${missingLessonCount} incomplete lesson${missingLessonCount === 1 ? "" : "s"}`);
      if (missingQuizCount > 0) parts.push(`${missingQuizCount} lesson quiz${missingQuizCount === 1 ? "" : "zes"}`);
      if (missingExerciseCount > 0) parts.push(`${missingExerciseCount} coding exercise${missingExerciseCount === 1 ? "" : "s"}`);
      if (missingExamCount > 0) parts.push(`${missingExamCount} module exam${missingExamCount === 1 ? "" : "s"}`);

      lockedReason = `The Final Exam is locked. To take the final capstone exam, you must complete all ${MODULES.length} modules of the course (all lessons, quizzes, coding practice, and module exams). Remaining items: ${parts.join(", ")}.`;
      if (firstIncompleteModule) {
        lockedActionHref = `/module/${firstIncompleteModule.id}`;
        lockedActionLabel = `Continue ${firstIncompleteModule.title}`;
      }
    }
  }

  const questions = sampleQuestions(
    await allQuestions(),
    FINAL_EXAM_SIZE,
  );
  const allLessons = MODULES.flatMap((courseModule) => courseModule.lessons);
  const allExercises = MODULES.flatMap(exerciseIdsForModule);
  const checks = [
    { label: "Lessons complete", done: progress ? allLessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length : 0, total: allLessons.length },
    { label: "Lesson quizzes taken", done: progress ? allLessons.filter((lesson) => progress.quizzes[`lesson:${lesson.id}`]).length : 0, total: allLessons.length },
    { label: "Coding exercises passed", done: progress ? allExercises.filter((id) => progress.exercises[id]?.passed).length : 0, total: allExercises.length },
    { label: "Module exams taken", done: progress ? MODULES.filter((courseModule) => progress.quizzes[`module:${courseModule.id}`]).length : 0, total: MODULES.length },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Crumbs
        items={[
          { label: "Quizzes", href: "/quizzes" },
          { label: "Final exam" },
        ]}
      />
      <ExamBrief
        id="final-exam-title"
        eyebrow="Whole course · Capstone"
        title="Final exam"
        lede={`${questions.length} questions drawn from across the curriculum. Answers stay hidden until you finish. Score 80%+ to qualify for your course certificate.`}
        facts={[
          { label: "Questions", value: String(questions.length) },
          { label: "Pass mark", value: "80%" },
          { label: "XP", value: String(XP_RULES.courseFinalPass) },
          ...(best ? [{ label: "Best", value: `${best.best}/${best.total}` }] : []),
        ]}
        checks={checks}
        signedIn={Boolean(user)}
        action={
          <ButtonLink href="/certificate" variant="outline" className="press rounded-full" data-testid="button-final-exam-certificate">
            <Award size={15} className="text-highlight-text" aria-hidden="true" /> Certificate
          </ButtonLink>
        }
      />
      <QuizRunner
        questions={questions.map(publicQuestion)}
        title="Final exam"
        mode="exam"
        scope="final"
        targetId="all"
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
