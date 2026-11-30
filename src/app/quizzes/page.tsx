import type { Metadata } from "next";
import Link from "@/components/link";
import { ButtonLink, Badge, EmptyState } from "@/components/ui";
import { Pointer } from "@/components/run-it";
import { FINAL_EXAM_SIZE, MODULE_EXAM_SIZE, MODULES, STATS, type LessonMeta } from "@/content";
import { courseCatalog } from "@/lib/course-catalog";
import { finalTargetId } from "@/lib/courses";
import { certificateHref, finalExamHref } from "@/lib/course-url";
import { currentUser } from "@/lib/session";
import { isQuizKind, QUIZ_KIND_INFO, QUIZ_KINDS, type QuizKind } from "@/lib/quiz-kinds";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";

const QUIZZES_PATH = "/quizzes";

export const metadata: Metadata = {
  title: "Quizzes and exams",
  description:
    "Practice lesson quizzes, take module exams, and prepare for the final exam.",
};

/** Questions of one kind in a lesson quiz, or all of them; read from list metadata, never the quiz body. */
function kindCount(lesson: LessonMeta, kind: QuizKind | undefined): number {
  return kind ? (lesson.quizKinds[kind] ?? 0) : lesson.quizCount;
}

export default async function QuizzesPage({ searchParams }: { searchParams: Promise<{ kind?: string | string[] }> }) {
  const { kind: kindParam } = await searchParams;
  const kind = isQuizKind(kindParam) ? kindParam : undefined;
  const kindHref = (value?: QuizKind) => (value ? `${QUIZZES_PATH}?kind=${value}#lesson-quizzes` : `${QUIZZES_PATH}#lesson-quizzes`);
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const lessonQuizzesTaken = Object.keys(progress.quizzes).filter((key) =>
    key.startsWith("lesson:"),
  ).length;
  // One final per released course. Every quiz and exam is open to signed-in learners.
  const finals = courseCatalog(progress)
    .filter((summary) => summary.availability === "open")
    .map(({ course }) => ({
      course,
      best: progress.quizzes[`final:${finalTargetId(course)}`],
    }));
  const finalBest = finals.map((final) => final.best).find(Boolean);

  const shown = courseCatalog(progress)
    .filter((summary) => summary.availability === "open")
    .map(({ course, modules }) => ({
      course,
      modules: modules
        .map((courseModule) => ({ courseModule, lessons: courseModule.lessons.filter((lesson) => kindCount(lesson, kind) > 0) }))
        .filter((item) => item.lessons.length > 0),
    }))
    .filter((item) => item.modules.length > 0);

  return (
    <div className="space-y-10">
      <section aria-labelledby="quizzes-title" className="page-head grid gap-x-16 gap-y-5 border-b border-border pb-6 lg:grid-cols-12 lg:items-end">
        <div className="space-y-2 lg:col-span-8">
          <h1 id="quizzes-title" className="text-page">
            Quizzes and exams
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            {`${STATS.questions} questions across ${STATS.lessons} lesson quizzes, ${STATS.modules} module exams, and one final exam per course. The server marks every answer, and keys stay hidden until you finish.`}
          </p>
        </div>
        <dl className="lg:col-span-4" aria-label="Quiz progress">
          {(user ? [
            { label: "Lesson quizzes taken", value: `${lessonQuizzesTaken}/${STATS.lessons}` },
            { label: "Questions in the bank", value: STATS.questions },
            { label: "Best final exam", value: finalBest ? `${finalBest.best}/${finalBest.total}` : "-" },
          ] : [
            { label: "Lesson quizzes", value: STATS.lessons },
            { label: "Module exams", value: STATS.modules },
            { label: "Questions in the bank", value: STATS.questions },
          ]).map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-4 border-t border-border-subtle py-1.5 text-base first:border-t-0">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="font-bold tabular-nums">{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-x-10 gap-y-8 md:grid-cols-3">
        {finals.map(({ course, best }, index) => (
          <section
            key={course.id}
            aria-labelledby={`final-exam-title-${course.id}`}
            className="field flex flex-col justify-between gap-4 rounded-lg p-5"
            data-course-tone={index + 1}
            data-testid={`final-exam-${course.id}`}
          >
            <div>
              <p className="text-base font-semibold">{course.name}</p>
              <h2 id={`final-exam-title-${course.id}`} className="text-title">
                Final exam<span className="sr-only">: {course.name}</span>
              </h2>
              <p className="mt-1 text-base leading-relaxed">
                {FINAL_EXAM_SIZE} questions drawn from every module of {course.name}. Answers stay hidden until the end.
                {!user ? " Sign-in required." : ""}
                {best ? ` Best ${best.best}/${best.total}.` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ButtonLink
                href={!user ? `/signin?next=${encodeURIComponent(finalExamHref(course.id))}` : finalExamHref(course.id)}
                data-testid="button-final-exam"
                variant="inverse"
              >
                <Pointer />
                {!user ? "Sign in to take exam" : "Start final exam"}
                <span className="sr-only">: {course.name}</span>
              </ButtonLink>
              <ButtonLink href={certificateHref(course.id)} variant="inverse-outline" data-testid="button-view-certificate">
                Certificate<span className="sr-only">: {course.name}</span>
              </ButtonLink>
            </div>
          </section>
        ))}
      </div>

      <section className="scroll-mt-16" id="lesson-quizzes" aria-labelledby="lesson-quizzes-heading">
        <h2 id="lesson-quizzes-heading" className="text-title">
          Lesson quizzes
        </h2>
        <p className="mt-1 max-w-2xl text-base text-muted-foreground">
          One quiz per lesson, grouped by course and module. Filter by question kind to find the lessons that practise it.
        </p>
        <nav aria-label="Filter by question kind" data-testid="quiz-kind-filter" className="mt-4">
          <ul className="tabs">
            {[undefined, ...QUIZ_KINDS].map((value) => (
              <li key={value ?? "all"}>
                <Link href={kindHref(value)} aria-current={value === kind ? "page" : undefined} className="tab">
                  {value ? QUIZ_KIND_INFO[value].label : "All kinds"}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {kind ? <p className="pt-3 text-base text-muted-foreground">{QUIZ_KIND_INFO[kind].instruction}</p> : null}
        {shown.length === 0 ? (
          <EmptyState
            title={kind ? `No ${QUIZ_KIND_INFO[kind].label.toLowerCase()} questions yet` : "No lesson quizzes yet"}
            body="Lesson quizzes gain every question kind as course content is added."
          />
        ) : (
          shown.map(({ course, modules }, courseIndex) => (
            <section key={course.id} aria-labelledby={`quiz-course-${course.id}`} className="pt-10" data-course-tone={courseIndex + 1}>
              <h3 id={`quiz-course-${course.id}`} className="border-t-4 border-(--mm-ink) pt-3 pb-4 text-xl font-bold tracking-tight">
                {course.name}
              </h3>
              {modules.map(({ courseModule, lessons }) => (
                <section
                  key={courseModule.id}
                  aria-labelledby={`module-${courseModule.id}-quizzes`}
                  className="grid gap-x-16 gap-y-2 border-t border-border py-6 first-of-type:border-t-0 lg:grid-cols-12"
                >
                  <h4 id={`module-${courseModule.id}-quizzes`} className="text-lg font-bold tracking-tight lg:col-span-4">
                    {courseModule.title}
                  </h4>
                  <ul className="border-b border-border-subtle lg:col-span-8">
                    {lessons.map((lesson) => {
                      const best = progress.quizzes[`lesson:${lesson.id}`];
                      const kinds = Object.keys(lesson.quizKinds).length;
                      return (
                        <li key={lesson.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border-subtle py-2.5">
                          <div className="min-w-0 flex-1 basis-56">
                            <p className="text-base leading-snug font-medium">{lesson.title}</p>
                            <p className="text-sm text-muted-foreground">
                              {kind
                                ? `${kindCount(lesson, kind)} of ${lesson.quizCount} questions: ${QUIZ_KIND_INFO[kind].label.toLowerCase()}`
                                : `${lesson.quizCount}-question practice quiz, ${kinds} ${kinds === 1 ? "kind" : "kinds"}`}
                            </p>
                          </div>
                          {best ? (
                            <Badge className="tabular-nums" tone="good">
                              Best {best.best}/{best.total}
                            </Badge>
                          ) : null}
                          {!user ? (
                            <ButtonLink
                              href={`/signin?next=${encodeURIComponent(`/quiz/${lesson.id}`)}`}
                              size="sm"
                              variant="outline"
                              className="shrink-0"
                              title="Sign in to take this quiz"
                            >
                              Sign in to start<span className="sr-only">: {lesson.title}</span>
                            </ButtonLink>
                          ) : (
                            <ButtonLink href={`/quiz/${lesson.id}`} size="sm" variant="outline" className="shrink-0">
                              {best ? "Review or retake" : "Start quiz"}
                              <span className="sr-only">: {lesson.title}</span>
                            </ButtonLink>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </section>
          ))
        )}
      </section>

      <section aria-labelledby="module-exams-title" className="grid gap-x-16 gap-y-4 border-t border-border pt-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 id="module-exams-title" className="text-title">
            Module exams
          </h2>
          <p className="mt-1 text-base text-muted-foreground">A shuffled exam for each module, with answers revealed only when you submit.</p>
        </div>
        <ol className="lines lg:col-span-8">
          {MODULES.map((courseModule, index) => {
            const questionCount = courseModule.lessons.reduce((sum, lesson) => sum + lesson.quizCount, 0);
            const best = progress.quizzes[`module:${courseModule.id}`];
            return (
              <li key={courseModule.id} className="line">
                <span className="line-no" aria-hidden="true">
                  {index + 1}
                </span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                  <div className="min-w-0 flex-1 basis-56">
                    <h3 className="text-base leading-snug font-medium">{courseModule.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      {Math.min(MODULE_EXAM_SIZE, questionCount)} of {questionCount} questions, shuffled
                    </p>
                  </div>
                  {best ? (
                    <Badge tone="primary" className="tabular-nums">
                      Best {best.best}/{best.total}
                    </Badge>
                  ) : user ? (
                    <span className="text-sm text-muted-foreground">Not attempted</span>
                  ) : null}
                  <ButtonLink
                    href={!user ? `/signin?next=${encodeURIComponent(`/exam/module/${courseModule.id}`)}` : `/exam/module/${courseModule.id}`}
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                  >
                    {!user ? "Sign in to take exam" : "Take exam"}
                    <span className="sr-only">: {courseModule.title}</span>
                  </ButtonLink>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
