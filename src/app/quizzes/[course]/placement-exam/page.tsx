import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { ExamBrief } from "@/components/run-it";
import { QuizRunner } from "@/components/quiz-runner";
import { ButtonLink } from "@/components/ui";
import { FINAL_EXAM_SIZE, courseQuestions, getCourse, sampleQuestions } from "@/content";
import type { Course } from "@/content";
import { ATTEMPT_LIMIT } from "@/lib/attempt-limit";
import { FINAL_PASS_RATIO, publicQuestion } from "@/lib/assessment-contract";
import { nextCourse, placementTargetId, resolveFinalTarget } from "@/lib/courses";
import { COURSES_PATH, courseHref, placementHref, quizzesHref, QUIZZES_PATH } from "@/lib/course-url";
import { courseFromSlug } from "@/lib/routes";
import { currentUser } from "@/lib/session";
import { quizBestFor } from "@/db/queries/analytics";
import { NoteScope } from "@/components/note-scope";
import { courseNoteKey } from "@/lib/note-context";

/**
 * Placement exam for `courseId`: an optional skill check on the course that
 * the next one builds on. Every course is open, so passing it (80%, a verified
 * `scope='final'` attempt on `<courseId>:placement`) only tells the learner
 * they are ready for the next course. It never issues a certificate and earns
 * no XP; issuing, the 24-hour limit and grading stay server-side in beginQuiz
 * and finalizeQuizAttempt. Unknown and unreleased ids, and courses that
 * nothing builds on, are a 404, like an unreleased course page.
 */

type Params = { params: Promise<{ course: string }> };

/** The course checked and the course that builds on it, or undefined when no placement exam exists. */
function placementFor(courseId: string): { course: Course; unlocks: Course } | undefined {
  const course = getCourse(courseId);
  if (!course || !resolveFinalTarget(placementTargetId(course))?.placement) return undefined;
  const unlocks = nextCourse(course);
  return unlocks ? { course, unlocks } : undefined;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const placement = placementFor(courseFromSlug((await params).course)?.id ?? "");
  if (!placement) return { title: "Exam not found" };
  return {
    title: `${placement.course.name} placement exam`,
    description: `Check your ${placement.course.name} skills before ${placement.unlocks.name}.`,
  };
}

export default async function PlacementExamPage({ params }: Params) {
  const placement = placementFor(courseFromSlug((await params).course)?.id ?? "");
  if (!placement) notFound();
  const { course, unlocks } = placement;
  const targetId = placementTargetId(course);
  const passPercent = Math.round(FINAL_PASS_RATIO * 100);

  const user = await currentUser();
  // Only this exam's best is shown: one primary-key read, not the whole snapshot.
  const best = user ? await quizBestFor(user.id, "final", targetId) : null;
  const questions = sampleQuestions(await courseQuestions(course.id), FINAL_EXAM_SIZE);

  return (
    <div className="quiz-page page-stack">
      <NoteScope noteKey={courseNoteKey(course.id)} label={course.name} />
      <ExamBrief
        crumbs={
          <Crumbs
            items={[
              { label: "Quizzes", href: QUIZZES_PATH },
              { label: course.name, href: quizzesHref(course.id) },
              { label: "Placement exam" },
            ]}
          />
        }
        id="placement-exam-title"
        title="Placement exam"
        lede={`Drawn from across ${course.name}. A pass shows you are ready for ${unlocks.name}. You can take it once every 24 hours. It earns no XP and no certificate.`}
        facts={[
          { label: "Questions", value: String(questions.length) },
          { label: "Finish", value: ATTEMPT_LIMIT },
          { label: "Pass mark", value: `${passPercent}%` },
          { label: "Next course", value: unlocks.name },
          ...(best ? [{ label: "Best", value: `${best.best}/${best.total}` }] : []),
        ]}
        signedIn={Boolean(user)}
        action={
          unlocks.released ? (
            <ButtonLink href={courseHref(unlocks.id)} variant="outline" size="sm" data-testid="placement-next-course">
              Open {unlocks.name}
            </ButtonLink>
          ) : null
        }
      />

      <QuizRunner
        questions={questions.map(publicQuestion)}
        title={`${course.name} placement exam`}
        mode="exam"
        scope="final"
        targetId={targetId}
        best={best}
        signedIn={Boolean(user)}
        signInHref={`/signin?next=${encodeURIComponent(placementHref(course.id))}`}
        after={{
          pass: unlocks.released ? { href: courseHref(unlocks.id), label: `Open ${unlocks.name}` } : { href: COURSES_PATH, label: "Open the courses" },
          miss: { href: courseHref(course.id), label: `Open ${course.name}` },
        }}
      />
    </div>
  );
}
