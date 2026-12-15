import { ATTEMPT_LIMIT } from "@/lib/attempt-limit";
import { publicQuestion } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import { Award } from "lucide-react";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { ExamBrief, type ExamCheck } from "@/components/run-it";
import { XP_RULES } from "@/lib/xp/rules";
import { QuizRunner } from "@/components/quiz-runner";
import { ButtonLink } from "@/components/ui";
import { FINAL_EXAM_SIZE, certificateModules, courseQuestions, exerciseIdsForModule, sampleQuestions } from "@/content";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { releasedCourse } from "@/lib/course-catalog";
import { finalTargetId } from "@/lib/courses";
import { certificateHref, courseHref, finalExamHref, quizzesHref, QUIZZES_PATH } from "@/lib/course-url";
import { courseFromSlug } from "@/lib/routes";
import { NoteScope } from "@/components/note-scope";
import { courseNoteKey } from "@/lib/note-context";

type Params = { params: Promise<{ course: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { course: slug } = await params;
  const course = releasedCourse(courseFromSlug(slug)?.id ?? "");
  if (!course) return { title: "Exam not found" };
  return { title: `${course.name} final exam`, description: `The final exam of ${course.name}; 80% earns its certificate.` };
}

/**
 * The final exam of one course. It draws only from that course's modules and
 * is open to every signed-in learner; the checks list is a progress guide, not
 * a gate. Unknown and unreleased ids are a 404.
 */
export default async function FinalExamPage({ params }: Params) {
  const { course: slug } = await params;
  const course = releasedCourse(courseFromSlug(slug)?.id ?? "");
  if (!course) notFound();
  const MODULES = certificateModules(course.id);
  const targetId = finalTargetId(course);
  const examHref = finalExamHref(course.id);

  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : null;
  const best = progress ? (progress.quizzes[`final:${targetId}`] ?? null) : null;

  const questions = sampleQuestions(
    await courseQuestions(course.id),
    FINAL_EXAM_SIZE,
  );
  const allLessons = MODULES.flatMap((courseModule) => courseModule.lessons);
  const allExercises = MODULES.flatMap(exerciseIdsForModule);
  const checks: ExamCheck[] = [
    { label: "Lessons complete", done: progress ? allLessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length : 0, total: allLessons.length, unit: ["lesson", "lessons"] },
    { label: "Lesson quizzes taken", done: progress ? allLessons.filter((lesson) => progress.quizzes[`lesson:${lesson.id}`]).length : 0, total: allLessons.length, unit: ["lesson quiz", "lesson quizzes"] },
    { label: "Coding exercises passed", done: progress ? allExercises.filter((id) => progress.exercises[id]?.passed).length : 0, total: allExercises.length, unit: ["coding exercise", "coding exercises"] },
    { label: "Module exams taken", done: progress ? MODULES.filter((courseModule) => progress.quizzes[`module:${courseModule.id}`]).length : 0, total: MODULES.length, unit: ["module exam", "module exams"] },
  ];

  return (
    <div className="quiz-page page-stack">
      <NoteScope noteKey={courseNoteKey(course.id)} label={course.name} />
      <ExamBrief
        crumbs={
          <Crumbs
            items={[
              { label: "Quizzes", href: QUIZZES_PATH },
              { label: course.name, href: quizzesHref(course.id) },
              { label: "Final exam" },
            ]}
          />
        }
        id="final-exam-title"
        title="Final exam"
        lede={`Drawn from every module of ${course.name}. Answers stay hidden until you finish. A pass qualifies you for the course certificate.`}
        facts={[
          { label: "Questions", value: String(questions.length) },
          { label: "Finish", value: ATTEMPT_LIMIT },
          { label: "Pass mark", value: "80%" },
          { label: "XP", value: String(XP_RULES.courseFinalPass) },
          ...(best ? [{ label: "Best", value: `${best.best}/${best.total}` }] : []),
        ]}
        checks={checks}
        signedIn={Boolean(user)}
        action={
          <ButtonLink href={certificateHref(course.id)} variant="outline" size="sm" data-testid="button-final-exam-certificate">
            <Award aria-hidden="true" /> Certificate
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
        signInHref={`/signin?next=${encodeURIComponent(examHref)}`}
        after={{
          pass: { href: certificateHref(course.id), label: "Go to your certificate" },
          miss: { href: courseHref(course.id), label: "Go through the course again" },
        }}
      />
    </div>
  );
}
