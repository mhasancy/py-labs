import { publicQuestion } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Award } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { QuizRunner } from "@/components/quiz-runner";
import { ButtonLink } from "@/components/ui";
import { FINAL_EXAM_SIZE, courseModules, courseQuestions, exerciseIdsForModule, getCourse, sampleQuestions } from "@/content";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";

export async function generateMetadata({ params }: { params: Promise<{ courseId: string }> }): Promise<Metadata> {
  const course = getCourse((await params).courseId);
  return { title: course ? `${course.name} final exam` : "Final exam", description: "A full-course Python final exam." };
}

export default async function FinalExamPage({ params }: { params: Promise<{ courseId: string }> }) {
  const course = getCourse((await params).courseId);
  if (!course?.released) notFound();
  const MODULES = courseModules(course.id);
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : null;
  const best = progress ? (progress.quizzes[`final:${course.id}`] ?? null) : null;

  let locked = false;
  let lockedReason = "";
  let lockedActionHref = "/courses";
  let lockedActionLabel = "View course curriculum";

  if (!user) {
    locked = true;
    lockedReason = "The Final Exam is locked. You must sign in and complete the course curriculum before taking the full-course final examination.";
    lockedActionHref = `/signin?next=/exam/final/${course.id}`;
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
    await courseQuestions(course.id),
    FINAL_EXAM_SIZE,
  );
  return (
    <div className="mx-auto max-w-5xl">
      <Crumbs
        items={[
          { label: "Quizzes", href: "/quizzes" },
          { label: "Final exam" },
        ]}
      />
      <header className="mb-6 border-b border-border pb-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-primary-text uppercase">
              Whole course · Capstone
            </p>
            <h1 className="mt-2 text-3xl font-semibold">{course.name}: final exam</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {questions.length} questions drawn from across the curriculum. Answers stay
              hidden until you finish. Score 80%+ to qualify for your course certificate.
            </p>
          </div>
          <ButtonLink
            href={`/certificate/${course.id}`}
            variant="outline"
            size="sm"
            className="sm:shrink-0"
            data-testid="button-final-exam-certificate"
          >
            <Award size={14} className="text-primary-text" /> Certificate
          </ButtonLink>
        </div>
      </header>
      <QuizRunner
        questions={questions.map(publicQuestion)}
        title="Final exam"
        mode="exam"
        scope="final"
        targetId={course.id}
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
