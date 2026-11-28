import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { ExamBrief } from "@/components/run-it";
import { QuizRunner } from "@/components/quiz-runner";
import { ButtonLink } from "@/components/ui";
import { FINAL_EXAM_SIZE, courseQuestions, getCourse, sampleQuestions } from "@/content";
import type { Course } from "@/content";
import { FINAL_PASS_RATIO, publicQuestion } from "@/lib/assessment-contract";
import { nextCourse, placementTargetId, resolveFinalTarget } from "@/lib/courses";
import { COURSES_PATH, courseHref, placementHref } from "@/lib/course-url";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";

/**
 * Placement exam for `courseId`: an optional skill check on the course that
 * the next one builds on. Every course is open, so passing it (80%, a verified
 * `scope='final'` attempt on `<courseId>:placement`) only tells the learner
 * they are ready for the next course. It never issues a certificate and earns
 * no XP; issuing, the 24-hour limit and grading stay server-side in beginQuiz
 * and finalizeQuizAttempt. Unknown and unreleased ids, and courses that
 * nothing builds on, are a 404, like `/course/<unreleased id>`.
 */

type Params = { params: Promise<{ courseId: string }> };

/** The course checked and the course that builds on it, or undefined when no placement exam exists. */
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
    description: `Check your ${placement.course.name} skills before ${placement.unlocks.name}.`,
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
  const progress = user ? await progressSnapshot(user.id) : null;
  const best = progress?.quizzes[`final:${targetId}`] ?? null;
  const questions = sampleQuestions(await courseQuestions(course.id), FINAL_EXAM_SIZE);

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
        lede={`${questions.length} questions drawn from across ${course.name}. Score ${passPercent}% or more to show you are ready for ${unlocks.name}. Every course is open either way. You can take it once every 24 hours. It earns no XP and no certificate.`}
        facts={[
          { label: "Questions", value: String(questions.length) },
          { label: "Pass mark", value: `${passPercent}%` },
          { label: "Next course", value: unlocks.name },
          ...(best ? [{ label: "Best", value: `${best.best}/${best.total}` }] : []),
        ]}
        signedIn={Boolean(user)}
      />

      {unlocks.released ? (
        <section className="flex flex-col gap-3 rounded-xl border border-info-border bg-info-subtle p-5 sm:flex-row sm:items-center sm:justify-between" data-testid="placement-next-course">
          <p className="text-sm text-info-text">{unlocks.name} is already open. This exam is only a skill check.</p>
          <ButtonLink href={courseHref(unlocks.id)} variant="outline" size="sm" className="press rounded-full sm:shrink-0">
            Open {unlocks.name} <ArrowRight size={14} aria-hidden="true" />
          </ButtonLink>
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
        signInHref={`/signin?next=${encodeURIComponent(placementHref(course.id))}`}
      />
    </div>
  );
}
