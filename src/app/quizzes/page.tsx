import type { Metadata } from "next";
import Link from "@/components/link";
import { ButtonLink, Badge, EmptyState } from "@/components/ui";
import { FactList, PageHero, Pointer } from "@/components/run-it";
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
      <PageHero
        id="quizzes-title"
        title="Quizzes and exams"
        lede={`${STATS.questions} questions across ${STATS.lessons} lesson quizzes, ${STATS.modules} module exams, and one final exam per course. The server marks every answer, and keys stay hidden until you finish.`}
        actions={
          user ? null : (
            <>
              <ButtonLink href="/signin?next=/quizzes">
                <Pointer /> Sign in to take them
              </ButtonLink>
              <ButtonLink href="/signup?next=/quizzes" variant="outline">
                Create a free ID
              </ButtonLink>
            </>
          )
        }
        panel={
          <FactList
            label="Quiz progress"
            facts={
              user
                ? [
                    { label: "Lesson quizzes taken", value: `${lessonQuizzesTaken}/${STATS.lessons}` },
                    { label: "Questions in the bank", value: STATS.questions },
                    { label: "Best final exam", value: finalBest ? `${finalBest.best}/${finalBest.total}` : "-" },
                  ]
                : [
                    { label: "Lesson quizzes", value: STATS.lessons },
                    { label: "Module exams", value: STATS.modules },
                    { label: "Questions in the bank", value: STATS.questions },
                  ]
            }
          />
        }
      />

      <div className="grid gap-x-8 gap-y-4 lg:grid-cols-3">
        {finals.map(({ course, best }, index) => (
          <section
            key={course.id}
            aria-labelledby={`final-exam-title-${course.id}`}
            className="field flex flex-col justify-between gap-4 rounded-lg p-5 md:max-lg:flex-row md:max-lg:items-center"
            data-course-tone={index + 1}
            data-testid={`final-exam-${course.id}`}
          >
            <div>
              <p className="text-base font-semibold">{course.name}</p>
              <h2 id={`final-exam-title-${course.id}`} className="text-title">
                Final exam<span className="sr-only">: {course.name}</span>
              </h2>
              <p className="mt-1 text-base leading-relaxed">
                {FINAL_EXAM_SIZE} questions from every module.{best ? ` Best ${best.best}/${best.total}.` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 md:max-lg:shrink-0">
              <ButtonLink href={finalExamHref(course.id)} data-testid="button-final-exam" variant="inverse">
                <Pointer />
                Open final exam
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
              <h3 id={`quiz-course-${course.id}`} className="border-t-4 border-(--mm-ink) pt-3 pb-4 text-subtitle">
                {course.name}
              </h3>
              {modules.map(({ courseModule, lessons }) => (
                <section
                  key={courseModule.id}
                  aria-labelledby={`module-${courseModule.id}-quizzes`}
                  className="frame gap-y-2 border-t border-border py-6 first-of-type:border-t-0"
                >
                  <h4 id={`module-${courseModule.id}-quizzes`} className="text-lg leading-snug font-bold tracking-tight lg:col-span-3">
                    {courseModule.title}
                  </h4>
                  <ul className="border-b border-border-subtle lg:col-span-9">
                    {lessons.map((lesson) => {
                      const best = progress.quizzes[`lesson:${lesson.id}`];
                      const kinds = Object.keys(lesson.quizKinds).length;
                      return (
                        <li key={lesson.id} className="border-t border-border-subtle">
                          <Link href={`/quiz/${lesson.id}`} className="row-link flex min-h-12 flex-wrap items-center gap-x-4 py-2 hover:bg-muted">
                            <span className="min-w-0 flex-1 basis-56 text-base leading-snug font-medium">
                              <span className="sr-only">Quiz: </span>
                              {lesson.title}
                            </span>
                            <span className="text-sm tabular-nums text-muted-foreground">
                              {kind
                                ? `${kindCount(lesson, kind)} of ${lesson.quizCount} questions`
                                : `${lesson.quizCount} questions, ${kinds} ${kinds === 1 ? "kind" : "kinds"}`}
                            </span>
                            {best ? (
                              <Badge className="tabular-nums" tone="good">
                                Best {best.best}/{best.total}
                              </Badge>
                            ) : null}
                          </Link>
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

      <section aria-labelledby="module-exams-title" className="frame gap-y-4 border-t border-border pt-8">
        <div className="lg:col-span-3">
          <h2 id="module-exams-title" className="text-title">
            Module exams
          </h2>
          <p className="mt-1 text-base text-muted-foreground">A shuffled exam for each module, with answers revealed only when you submit.</p>
        </div>
        <ol className="lines lg:col-span-9">
          {MODULES.map((courseModule, index) => {
            const questionCount = courseModule.lessons.reduce((sum, lesson) => sum + lesson.quizCount, 0);
            const best = progress.quizzes[`module:${courseModule.id}`];
            return (
              <li key={courseModule.id} className="line">
                <span className="line-no" aria-hidden="true">
                  {index + 1}
                </span>
                <Link href={`/exam/module/${courseModule.id}`} className="line-hit flex min-h-12 flex-wrap items-center gap-x-4 py-2 pr-3">
                  <h3 className="min-w-0 flex-1 basis-56 text-base leading-snug font-medium">
                    <span className="sr-only">Module exam: </span>
                    {courseModule.title}
                  </h3>
                  <span className="text-sm tabular-nums text-muted-foreground">
                    {Math.min(MODULE_EXAM_SIZE, questionCount)} of {questionCount} questions
                  </span>
                  {best ? (
                    <Badge tone="primary" className="tabular-nums">
                      Best {best.best}/{best.total}
                    </Badge>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
