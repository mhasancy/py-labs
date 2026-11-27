import { publicQuestion } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Award } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { ExamBrief } from "@/components/run-it";
import { XP_RULES } from "@/lib/xp/rules";
import { QuizRunner } from "@/components/quiz-runner";
import { ButtonLink } from "@/components/ui";
import { FINAL_EXAM_SIZE, courseModules, courseQuestions, exerciseIdsForModule, sampleQuestions } from "@/content";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { courseUnlocked } from "@/db/queries/certificates";
import { releasedCourse } from "@/lib/course-catalog";
import { COURSE_LOCKED_MESSAGE, finalTargetId } from "@/lib/courses";
import { certificateHref, courseHref, finalExamHref } from "@/lib/course-url";

type Params = { params: Promise<{ courseId: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { courseId } = await params;
  const course = releasedCourse(courseId);
  if (!course) return { title: "Exam not found" };
  return { title: `${course.name} final exam`, description: `The final exam of ${course.name}; 80% earns its certificate.` };
}

/**
 * The final exam of one course. It draws only from that course's modules and
 * is gated by them; beginQuiz re-checks the unlock and every gate on primary,
 * so this page's lock is display only. Unknown and unreleased ids are a 404.
 */
export default async function FinalExamPage({ params }: Params) {
  const { courseId } = await params;
  const course = releasedCourse(courseId);
  if (!course) notFound();
  const MODULES = courseModules(course.id);
  const targetId = finalTargetId(course);
  const examHref = finalExamHref(course.id);

  const user = await currentUser();
  const [progress, unlocked] = user ? await Promise.all([progressSnapshot(user.id), courseUnlocked(user.id, course.id)]) : [null, false];
  const best = progress ? (progress.quizzes[`final:${targetId}`] ?? null) : null;

  let locked = false;
  let lockedReason = "";
  let lockedActionHref = courseHref(course.id);
  let lockedActionLabel = "Open the course";

  if (!user) {
    locked = true;
    lockedReason = "The Final Exam is locked. You must sign in and complete the course curriculum before taking the full-course final examination.";
    lockedActionHref = `/signin?next=${encodeURIComponent(examHref)}`;
    lockedActionLabel = "Sign in to continue";
  } else if (!unlocked) {
    locked = true;
    lockedReason = COURSE_LOCKED_MESSAGE;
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

      lockedReason = `The Final Exam is locked. To take the final capstone exam, you must complete all ${MODULES.length} modules of ${course.name} (all lessons, quizzes, coding practice, and module exams). Remaining items: ${parts.join(", ")}.`;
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
          { label: course.name, href: courseHref(course.id) },
          { label: "Final exam" },
        ]}
      />
      <ExamBrief
        id="final-exam-title"
        eyebrow={`${course.name} · Capstone`}
        title="Final exam"
        lede={`${questions.length} questions drawn from every module of ${course.name}. Answers stay hidden until you finish. Score 80%+ to qualify for your course certificate.`}
        facts={[
          { label: "Questions", value: String(questions.length) },
          { label: "Pass mark", value: "80%" },
          { label: "XP", value: String(XP_RULES.courseFinalPass) },
          ...(best ? [{ label: "Best", value: `${best.best}/${best.total}` }] : []),
        ]}
        checks={checks}
        signedIn={Boolean(user)}
        action={
          <ButtonLink href={certificateHref(course.id)} variant="outline" className="press rounded-full" data-testid="button-final-exam-certificate">
            <Award size={15} className="text-highlight-text" aria-hidden="true" /> Certificate
          </ButtonLink>
        }
      />
      <QuizRunner
        questions={questions.map(publicQuestion)}
        title={`${course.name} final exam`}
        mode="exam"
        scope="final"
        targetId={targetId}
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
