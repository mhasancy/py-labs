/**
 * The quiz hub body, shared by `/quizzes` (every course), `/quizzes/{course}`
 * and `/quizzes/{course}/{module}`: finals, lesson quizzes grouped by course
 * and module, and module exams. Optional filter by question kind.
 */
import { passesMark } from "@/lib/pass-mark";
import { GuideLink } from "@/components/guide-link";
import Link from "@/components/link";
import { Crumbs } from "@/components/crumbs";
import { ButtonLink, Badge, EmptyState } from "@/components/ui";
import { FactList, PageHero, Pointer } from "@/components/run-it";
import { FINAL_EXAM_SIZE, MODULE_EXAM_SIZE, type Course, type LessonMeta, type Module } from "@/content";
import { courseCatalog } from "@/lib/course-catalog";
import { finalTargetId, nextCourse, placementTargetId, resolveFinalTarget } from "@/lib/courses";
import { certificateHref, finalExamHref, lessonQuizHref, moduleExamHref, placementHref, quizzesHref, QUIZZES_PATH } from "@/lib/course-url";
import { currentUser } from "@/lib/session";
import { isQuizKind, QUIZ_KIND_INFO, QUIZ_KINDS, type QuizKind } from "@/lib/quiz-kinds";
import { QUIZ_KIND_META } from "@/lib/quiz-kind-meta";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";

/** Questions of one kind in a lesson quiz, or all of them; read from list metadata, never the quiz body. */
function kindCount(lesson: LessonMeta, kind: QuizKind | undefined): number {
  return kind ? (lesson.quizKinds[kind] ?? 0) : lesson.quizCount;
}

export async function QuizHub({ kindParam, only, onlyModule }: { kindParam?: string | string[]; only?: Course; onlyModule?: Module }) {
  const kind = isQuizKind(kindParam) ? kindParam : undefined;
  const base = quizzesHref(only?.id, onlyModule?.id);
  const kindHref = (value?: QuizKind) => (value ? `${base}?kind=${value}#lesson-quizzes` : `${base}#lesson-quizzes`);
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const lessonQuizzesTaken = Object.keys(progress.quizzes).filter((key) =>
    key.startsWith("lesson:"),
  ).length;
  // One final per released course. Every quiz and exam is open to signed-in learners.
  const open = courseCatalog(progress).filter((summary) => summary.availability === "open" && (!only || summary.course.id === only.id));
  const finals = (onlyModule ? [] : open)
    .map(({ course }) => ({
      course,
      best: progress.quizzes[`final:${finalTargetId(course)}`],
    }));
  const finalsPassed = finals.filter((final) => final.best && passesMark(final.best)).length;
  // A placement exam checks a course before the one that builds on it (B-28: the guide sends people here for it).
  const placements = finals.flatMap(({ course }) => {
    const target = resolveFinalTarget(placementTargetId(course));
    const unlocks = target?.placement ? nextCourse(course) : undefined;
    return unlocks ? [{ course, unlocks, best: progress.quizzes[`final:${placementTargetId(course)}`] }] : [];
  });

  const shown = open
    .map(({ course, modules }) => ({
      course,
      modules: modules
        .filter((courseModule) => !onlyModule || courseModule.id === onlyModule.id)
        .map((courseModule) => ({ courseModule, lessons: courseModule.lessons.filter((lesson) => kindCount(lesson, kind) > 0) }))
        .filter((item) => item.lessons.length > 0),
    }))
    .filter((item) => item.modules.length > 0);
  const examModules = open.flatMap((summary) => summary.modules).filter((courseModule) => !onlyModule || courseModule.id === onlyModule.id);
  const lessons = examModules.flatMap((courseModule) => courseModule.lessons);
  const questionTotal = lessons.reduce((sum, lesson) => sum + lesson.quizCount, 0);
  const lessonQuizzesHere = lessons.filter((lesson) => progress.quizzes[`lesson:${lesson.id}`]).length;
  const title = onlyModule ? `${onlyModule.title} quizzes` : only ? `${only.name} quizzes and exams` : "Quizzes and exams";
  const crumbs = only
    ? [
        { label: "Quizzes", href: QUIZZES_PATH },
        ...(onlyModule ? [{ label: only.name, href: quizzesHref(only.id) }, { label: onlyModule.title }] : [{ label: only.name }]),
      ]
    : undefined;

  return (
    <div className="page-stack">
      <PageHero
        id="quizzes-title"
        ledeSize="lede"
        crumbs={crumbs ? <Crumbs items={crumbs} /> : undefined}
        title={title}
        lede={
          onlyModule
            ? `${questionTotal} questions across ${lessons.length} lesson quizzes and one module exam. The server marks every answer, and keys stay hidden until you finish.`
            : (
                <p>
                  {`${questionTotal} questions across ${lessons.length} lesson quizzes, ${examModules.length} module exams, and ${only ? "the final exam" : "one final exam per course"}. The server marks every answer, and keys stay hidden until you finish.`}{" "}
                  Getting ready for an interview? Read the{" "}
                  <Link href="/interview-questions" className="text-link" data-testid="link-quizzes-interview">
                    Python interview questions
                  </Link>
                  .
                </p>
              )
        }
        actions={
          user ? null : (
            <>
              <ButtonLink href={`/signin?next=${encodeURIComponent(base)}`}>
                <Pointer /> Sign in to take them
              </ButtonLink>
              <ButtonLink href={`/signup?next=${encodeURIComponent(base)}`} variant="outline">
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
                    { label: "Lesson quizzes taken", value: `${only ? lessonQuizzesHere : lessonQuizzesTaken}/${lessons.length}` },
                    { label: "Questions in the bank", value: questionTotal },
                    { label: finals.length === 1 ? "Final exam passed" : "Final exams passed", value: `${finalsPassed}/${finals.length}` },
                  ]
                : [
                    { label: "Lesson quizzes", value: lessons.length },
                    { label: "Module exams", value: examModules.length },
                    { label: "Questions in the bank", value: questionTotal },
                  ]
            }
          />
        }
      >
        <GuideLink id="lesson-quizzes" label="How quizzes work" />
      </PageHero>

      {/* A long page on a phone: three jump links so a learner reaches the part they came for (2026-12-12). */}
      <nav aria-label="On this page" data-testid="quiz-hub-jump">
        <ul className="tabs">
          <li>
            <a href="#lesson-quizzes" className="tab">
              Lesson quizzes
            </a>
          </li>
          <li>
            <a href="#module-exams" className="tab">
              {examModules.length === 1 ? "Module exam" : "Module exams"}
            </a>
          </li>
          {placements.length ? (
            <li>
              <a href="#placement-exams" className="tab">
                {placements.length === 1 ? "Placement exam" : "Placement exams"}
              </a>
            </li>
          ) : null}
          {finals.length ? (
            <li>
              <a href="#final-exams" className="tab">
                {finals.length === 1 ? "Final exam" : "Final exams"}
              </a>
            </li>
          ) : null}
        </ul>
      </nav>

      <section className="scroll-mt-16" id="lesson-quizzes" aria-labelledby="lesson-quizzes-heading">
        <h2 id="lesson-quizzes-heading" className="text-title">
          Lesson quizzes
        </h2>
        <p className="max-w-2xl text-base text-muted-foreground">
          One quiz per lesson, grouped by course and module. Filter by question kind to find the lessons that practise it.
        </p>
        <nav aria-label="Filter by question kind" data-testid="quiz-kind-filter" className="mt-4">
          <ul className="tabs">
            {[undefined, ...QUIZ_KINDS].map((value) => {
              const Icon = value ? QUIZ_KIND_META[value].icon : null;
              return (
                <li key={value ?? "all"}>
                  <Link href={kindHref(value)} aria-current={value === kind ? "page" : undefined} className="tab">
                    {Icon ? <Icon aria-hidden="true" className="size-3.5" /> : null}
                    {value ? QUIZ_KIND_INFO[value].label : "All kinds"}
                  </Link>
                </li>
              );
            })}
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
            <section key={course.id} aria-labelledby={`quiz-course-${course.id}`} className="pt-section" data-course-tone={courseIndex + 1}>
              <h3 id={`quiz-course-${course.id}`} className="border-t-4 border-(--mm-ink) pt-4 pb-4 text-subtitle">
                {course.name}
              </h3>
              {modules.map(({ courseModule, lessons }) => (
                <section
                  key={courseModule.id}
                  aria-labelledby={`module-${courseModule.id}-quizzes`}
                  className="frame gap-y-2 border-t border-border py-block first-of-type:border-t-0"
                >
                  <h4 id={`module-${courseModule.id}-quizzes`} className="text-item lg:col-span-3">
                    {courseModule.title}
                  </h4>
                  <ul className="border-b border-border-subtle lg:col-span-9">
                    {lessons.map((lesson) => {
                      const best = progress.quizzes[`lesson:${lesson.id}`];
                      const kinds = Object.keys(lesson.quizKinds).length;
                      return (
                        <li key={lesson.id} className="border-t border-border-subtle">
                          <Link href={lessonQuizHref(course.id, courseModule.id, lesson.id)} className="row-link flex min-h-12 flex-wrap items-center gap-x-4 py-2 hover:bg-muted">
                            <span className="min-w-0 flex-1 basis-56 text-base font-medium">
                              <span className="sr-only">Quiz: </span>
                              {lesson.title}
                            </span>
                            <span className="text-sm tabular-nums text-muted-foreground">
                              {kind
                                ? `${kindCount(lesson, kind)} of ${lesson.quizCount} questions`
                                : `${lesson.quizCount} questions, ${kinds} ${kinds === 1 ? "kind" : "kinds"}`}
                            </span>
                            {best ? (
                              <Badge className="tabular-nums" tone={passesMark(best) ? "good" : "neutral"}>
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

      <section id="module-exams" aria-labelledby="module-exams-title" className="frame scroll-mt-16 gap-y-4 border-t border-border pt-group">
        <div className="lg:col-span-3">
          <h2 id="module-exams-title" className="text-title">
            Module exams
          </h2>
          <p className="text-base text-muted-foreground">A shuffled exam for each module, with answers revealed only when you submit.</p>
        </div>
        <ol className="lines lg:col-span-9">
          {examModules.map((courseModule, index) => {
            const questionCount = courseModule.lessons.reduce((sum, lesson) => sum + lesson.quizCount, 0);
            const best = progress.quizzes[`module:${courseModule.id}`];
            return (
              <li key={courseModule.id} className="line">
                <span className="line-no" aria-hidden="true">
                  {index + 1}
                </span>
                <Link href={moduleExamHref(courseModule.course, courseModule.id)} className="line-hit flex min-h-12 flex-wrap items-center gap-x-4 py-2 pr-3">
                  <h3 className="min-w-0 flex-1 basis-56 text-item">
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

      {placements.length ? (
        <section id="placement-exams" aria-labelledby="placement-exams-title" className="frame scroll-mt-16 gap-y-4 border-t border-border pt-group" data-testid="placement-exams">
          <div className="lg:col-span-4">
            <h2 id="placement-exams-title" className="text-title">
              Placement exams
            </h2>
            <p className="mt-2 max-w-md text-base text-muted-foreground">
              Optional checks before the next course. Every course is open whatever you score, and a placement exam earns no XP or certificate.
            </p>
          </div>
          <ul className="lines content-start lg:col-span-8" aria-label="Placement exams">
            {placements.map(({ course, unlocks, best }) => (
              <li key={course.id} className="line">
                <Link
                  href={placementHref(course.id)}
                  className="line-hit flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 py-2 pr-3 pl-3"
                  data-testid={`link-placement-${course.id}`}
                >
                  <span className="min-w-0 flex-1 text-item">
                    {course.name} placement exam
                    <span className="block text-sm font-normal text-muted-foreground">Are you ready for {unlocks.name}?</span>
                  </span>
                  {best ? (
                    <Badge tone={passesMark(best) ? "good" : "neutral"}>
                      Best {best.best}/{best.total}
                    </Badge>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Final exams come last, after the practice that leads to them (owner's yes, 2026-12-12). */}
      {finals.length ? (
      <div id="final-exams" className="grid scroll-mt-16 gap-x-column gap-y-4 pt-group lg:grid-cols-3">
        {finals.map(({ course, best }, index) => (
          <section
            key={course.id}
            aria-labelledby={`final-exam-title-${course.id}`}
            className="field flex flex-col justify-between gap-4 rounded-lg p-panel md:max-lg:flex-row md:max-lg:items-center"
            data-course-tone={index + 1}
            data-testid={`final-exam-${course.id}`}
          >
            <div>
              <p className="text-base font-semibold">{course.name}</p>
              <h2 id={`final-exam-title-${course.id}`} className="text-title">
                Final exam<span className="sr-only">: {course.name}</span>
              </h2>
              <p className="text-base">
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
      ) : null}
    </div>
  );
}
