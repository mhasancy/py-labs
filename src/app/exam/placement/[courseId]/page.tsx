import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { ExamBrief } from "@/components/run-it";
import { QuizRunner } from "@/components/quiz-runner";
import { ButtonLink } from "@/components/ui";
import { FINAL_EXAM_SIZE, courseQuestions, getCourse, sampleQuestions } from "@/content";
import type { Course } from "@/content";
import { FINAL_PASS_RATIO, publicQuestion } from "@/lib/assessment-contract";
import { COURSE_LOCKED_MESSAGE, nextCourse, placementTargetId, resolveFinalTarget } from "@/lib/courses";
import { COURSES_PATH, courseHref, placementHref } from "@/lib/course-url";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { courseUnlocked } from "@/db/queries/certificates";

/**
 * Placement exam for `courseId`: the course a learner tests out of. Passing it
 * (80%, a verified `scope='final'` attempt on `<courseId>:placement`) unlocks
 * the course that requires it. It never issues a certificate and earns no XP;
 * issuing, the 24-hour limit and grading stay server-side in beginQuiz and
 * finalizeQuizAttempt. Unknown, unreleased and legacy ids, and courses that
 * nothing requires, are a 404, like `/course/<unreleased id>`.
 */

type Params = { params: Promise<{ courseId: string }> };

/** The course tested out of and the course it unlocks, or undefined when no placement exam exists. */
function placementFor(courseId: string): { course: Course; unlocks: Course } | undefined {
  const course = getCourse(courseId);
  if (!course || !resolveFinalTarget(placementTargetId(course))?.placement) return undefined;
  const unlocks = nextCourse(course);
  return unlocks ? { course, unlocks } : undefined;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { courseId } = await params;
  const placement = placementFor(courseId);
  if (!placement) return { title: "Exam not found" };
  return {
    title: `${placement.course.name} placement exam`,
    description: `Test out of ${placement.course.name} to unlock ${placement.unlocks.name}.`,
  };
}

export default async function PlacementExamPage({ params }: Params) {
  const { courseId } = await params;
  const placement = placementFor(courseId);
  if (!placement) notFound();
  const { course, unlocks } = placement;
  const targetId = placementTargetId(course);
  const passPercent = Math.round(FINAL_PASS_RATIO * 100);

  const user = await currentUser();
  // Display only: beginQuiz re-checks the unlock on primary before issuing an attempt.
  const [progress, canTake, alreadyUnlocked] = user
    ? await Promise.all([progressSnapshot(user.id), courseUnlocked(user.id, course.id), courseUnlocked(user.id, unlocks.id)])
    : ([null, false, false] as const);
  const best = progress?.quizzes[`final:${targetId}`] ?? null;
  const questions = sampleQuestions(await courseQuestions(course.id), FINAL_EXAM_SIZE);

  let locked = false;
  let lockedReason = "";
  let lockedActionHref = COURSES_PATH;
  let lockedActionLabel = "See all courses";
  if (!user) {
    locked = true;
    lockedReason = `Sign in to take the placement exam. Passing it unlocks ${unlocks.name}.`;
    lockedActionHref = `/signin?next=${placementHref(course.id)}`;
    lockedActionLabel = "Sign in to continue";
  } else if (!canTake) {
    locked = true;
    lockedReason = COURSE_LOCKED_MESSAGE;
  } else if (questions.length === 0) {
    locked = true;
    lockedReason = `The ${course.name} placement exam has no questions yet.`;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Crumbs
        items={[
          { label: "Courses", href: COURSES_PATH },
          { label: course.name, href: courseHref(course.id) },
          { label: "Placement exam" },
        ]}
      />
      <ExamBrief
        id="placement-exam-title"
        eyebrow={`${course.name} · Placement`}
        title="Placement exam"
        lede={`${questions.length} questions drawn from across ${course.name}. Score ${passPercent}% or more to unlock ${unlocks.name} without taking ${course.name} first. You can take it once every 24 hours. It earns no XP and no certificate.`}
        facts={[
          { label: "Questions", value: String(questions.length) },
          { label: "Pass mark", value: `${passPercent}%` },
          { label: "Unlocks", value: unlocks.name },
          ...(best ? [{ label: "Best", value: `${best.best}/${best.total}` }] : []),
        ]}
        signedIn={Boolean(user)}
      />

      {alreadyUnlocked ? (
        <section className="flex flex-col gap-3 rounded-xl border border-success-border bg-success-subtle p-5 sm:flex-row sm:items-center sm:justify-between" data-testid="placement-unlocked">
          <p className="flex items-start gap-2 text-sm text-success-text">
            <CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
            You already have access to {unlocks.name}. Taking this exam again changes nothing.
          </p>
          {unlocks.released ? (
            <ButtonLink href={courseHref(unlocks.id)} variant="outline" size="sm" className="press rounded-full sm:shrink-0">
              Open {unlocks.name} <ArrowRight size={14} aria-hidden="true" />
            </ButtonLink>
          ) : null}
        </section>
      ) : null}

      <QuizRunner
        questions={questions.map(publicQuestion)}
        title={`${course.name} placement exam`}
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
