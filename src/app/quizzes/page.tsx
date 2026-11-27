import type { Metadata } from "next";
import {
  Award,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  ListChecks,
  Lock,
  Play,
} from "lucide-react";
import Link from "next/link";
import { ButtonLink, Badge, EmptyState } from "@/components/ui";
import { Eyebrow } from "@/components/run-it";
import { FINAL_EXAM_SIZE, MODULE_EXAM_SIZE, MODULES, STATS, exerciseIdsForModule, type LessonMeta } from "@/content";
import { courseCatalog } from "@/lib/course-catalog";
import { finalTargetId } from "@/lib/courses";
import { certificateHref, finalExamHref } from "@/lib/course-url";
import { currentUser } from "@/lib/session";
import { lessonHref } from "@/lib/lesson-url";
import { isQuizKind, QUIZ_KIND_INFO, QUIZ_KINDS, type QuizKind } from "@/lib/quiz-kinds";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";

const QUIZZES_PATH = "/quizzes";

export const metadata: Metadata = {
  title: "Quizzes & Examinations",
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
  // One final per released course; its gates cover only that course's modules (display only, beginQuiz re-checks).
  const finals = courseCatalog(progress)
    .filter((summary) => summary.availability === "open")
    .map(({ course, modules }) => ({
      course,
      best: progress.quizzes[`final:${finalTargetId(course)}`],
      locked: Boolean(user) && modules.some((m) =>
        m.lessons.some((l) => !progress.lessons[l.id]?.completed) ||
        m.lessons.some((l) => !progress.quizzes["lesson:" + l.id]) ||
        exerciseIdsForModule(m).some((id) => !progress.exercises[id]?.passed) ||
        !progress.quizzes["module:" + m.id]),
    }));
  const finalBest = finals.map((final) => final.best).find(Boolean);

  const moduleExamLocked = (courseModule: (typeof MODULES)[number]) =>
    Boolean(user) &&
    (courseModule.lessons.some((lesson) => !progress.lessons[lesson.id]?.completed) ||
      courseModule.lessons.some((lesson) => !progress.quizzes[`lesson:${lesson.id}`]) ||
      exerciseIdsForModule(courseModule).some((id) => !progress.exercises[id]?.passed));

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
    <div className="mx-auto max-w-6xl space-y-12">
      <section aria-labelledby="quizzes-title" className="grid gap-8 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-12 lg:p-10">
        <div className="space-y-5 lg:col-span-7">
          <Eyebrow>Knowledge checks</Eyebrow>
          <h1 id="quizzes-title" className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
            Quizzes &amp; Examinations
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
            {`${STATS.questions} questions across ${STATS.lessons} lesson quizzes, ${STATS.modules} module exams, and one final exam per course. Lesson quizzes show explanations as you go; exams wait until you finish.`}
          </p>
          <ul className="flex flex-wrap gap-1.5" aria-label="Question kinds">
            {QUIZ_KINDS.map((value) => (
              <li key={value} className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs">
                {QUIZ_KIND_INFO[value].label}
              </li>
            ))}
          </ul>
        </div>
        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border lg:col-span-5" aria-label="Quiz progress">
          <div className="bg-background p-4">
            <dt className="text-xs text-muted-foreground">Lesson quizzes taken</dt>
            <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-primary-text">{`${lessonQuizzesTaken}/${STATS.lessons}`}</dd>
          </div>
          <div className="bg-background p-4">
            <dt className="text-xs text-muted-foreground">Questions in the bank</dt>
            <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-primary-text">{STATS.questions}</dd>
          </div>
          <div className="bg-background p-4">
            <dt className="text-xs text-muted-foreground">Best final exam</dt>
            <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-primary-text">
              {finalBest ? `${finalBest.best}/${finalBest.total}` : "-"}
            </dd>
          </div>
        </dl>
      </section>

      {finals.map(({ course, best, locked: finalLocked }) => (
        <section key={course.id} aria-labelledby={`final-exam-title-${course.id}`} className="flex flex-col gap-5 rounded-2xl bg-primary p-6 text-primary-foreground sm:flex-row sm:items-center sm:justify-between sm:p-8" data-testid={`final-exam-${course.id}`}>
          <div className="space-y-2">
            <p className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-wider">
              <GraduationCap size={16} aria-hidden="true" /> {course.name}
            </p>
            <h2 id={`final-exam-title-${course.id}`} className="text-2xl font-bold tracking-tight">
              Final exam
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed">
              {FINAL_EXAM_SIZE} questions drawn from every module of {course.name}. Answers stay hidden until the end.
              {!user ? " Sign-in required." : finalLocked ? " Prerequisites remaining." : ""}
              {best ? ` Best ${best.best}/${best.total}.` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
            <ButtonLink href={certificateHref(course.id)} variant="outline" className="press rounded-full border-primary-foreground bg-primary text-primary-foreground hover:bg-primary" data-testid="button-view-certificate">
              <Award size={15} aria-hidden="true" /> Certificate
            </ButtonLink>
            <ButtonLink
              href={!user ? `/signin?next=${encodeURIComponent(finalExamHref(course.id))}` : finalExamHref(course.id)}
              data-testid="button-final-exam"
              className="press rounded-full bg-background text-foreground hover:bg-background"
            >
              {!user || finalLocked ? <Lock size={14} aria-hidden="true" /> : null}
              {!user ? "Sign in to take exam" : finalLocked ? "View final exam status" : "Start final exam"}
            </ButtonLink>
          </div>
        </section>
      ))}

      <section aria-labelledby="module-exams-title" className="space-y-5">
        <div className="space-y-1">
          <h2 id="module-exams-title" className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <ClipboardCheck size={20} className="text-primary-text" aria-hidden="true" /> Module exams
          </h2>
          <p className="text-sm text-muted-foreground">A shuffled exam for each module, with answers revealed only when you submit.</p>
        </div>
        <ol className="divide-y divide-border-subtle overflow-hidden rounded-xl border border-border bg-popover shadow-card">
          {MODULES.map((courseModule, index) => {
            const questionCount = courseModule.lessons.reduce((sum, lesson) => sum + lesson.quizCount, 0);
            const best = progress.quizzes[`module:${courseModule.id}`];
            const locked = moduleExamLocked(courseModule);
            return (
              <li key={courseModule.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
                <span className="font-mono text-xs text-muted-foreground" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-medium">{courseModule.title}</h3>
                  <p className="text-xs text-muted-foreground">
                    {Math.min(MODULE_EXAM_SIZE, questionCount)} of {questionCount} questions, shuffled
                  </p>
                </div>
                {best ? (
                  <Badge tone="primary" className="tabular-nums">
                    Best {best.best}/{best.total}
                  </Badge>
                ) : !user ? (
                  <Badge tone="warn" className="gap-1 text-2xs">
                    <Lock size={11} aria-hidden="true" /> Sign-in required
                  </Badge>
                ) : locked ? (
                  <Badge tone="warn" className="gap-1 text-2xs">
                    <Lock size={11} aria-hidden="true" /> Locked
                  </Badge>
                ) : (
                  <span className="text-xs text-muted-foreground">Not attempted</span>
                )}
                <ButtonLink
                  href={!user ? `/signin?next=${encodeURIComponent(`/exam/module/${courseModule.id}`)}` : `/exam/module/${courseModule.id}`}
                  size="sm"
                  variant="outline"
                  className="press shrink-0 rounded-full"
                >
                  {!user || locked ? <Lock size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                  {!user ? "Sign in" : locked ? "Locked" : "Take exam"}
                </ButtonLink>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="scroll-mt-28 space-y-5" id="lesson-quizzes" aria-labelledby="lesson-quizzes-heading">
        <div className="space-y-1">
          <h2 id="lesson-quizzes-heading" className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <ListChecks size={20} className="text-primary-text" aria-hidden="true" /> Lesson quizzes
          </h2>
          <p className="text-sm text-muted-foreground">
            One quiz per lesson, grouped by course and module. Filter by question kind to find the lessons that practise it.
          </p>
        </div>
        <nav aria-label="Filter by question kind" data-testid="quiz-kind-filter" className="overflow-x-auto rounded-full border border-border bg-popover p-1 shadow-card">
          <ul className="flex w-max items-center gap-1">
            {[undefined, ...QUIZ_KINDS].map((value) => {
              const active = value === kind;
              return (
                <li key={value ?? "all"}>
                  <Link
                    href={kindHref(value)}
                    aria-current={active ? "page" : undefined}
                    className={
                      active
                        ? "press block whitespace-nowrap rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
                        : "press block whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors duration-(--motion-quick) ease-crisp hover:bg-muted hover:text-foreground"
                    }
                  >
                    {value ? QUIZ_KIND_INFO[value].label : "All kinds"}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {kind ? <p className="px-2 text-sm text-muted-foreground">{QUIZ_KIND_INFO[kind].instruction}</p> : null}
        {shown.length === 0 ? (
          <EmptyState
            title={kind ? `No ${QUIZ_KIND_INFO[kind].label.toLowerCase()} questions yet` : "No lesson quizzes yet"}
            body="Lesson quizzes gain every question kind as course content is added."
          />
        ) : (
          shown.map(({ course, modules }) => (
            <section key={course.id} aria-labelledby={`quiz-course-${course.id}`} className="space-y-6">
              <h3 id={`quiz-course-${course.id}`} className="text-lg font-semibold tracking-tight">
                {course.name}
              </h3>
              <div className="grid gap-5 lg:grid-cols-2">
                {modules.map(({ courseModule, lessons }) => (
                  <section
                    key={courseModule.id}
                    aria-labelledby={`module-${courseModule.id}-quizzes`}
                    className="overflow-hidden rounded-xl border border-border bg-card"
                  >
                    <h4
                      id={`module-${courseModule.id}-quizzes`}
                      className="flex items-center gap-2 border-b border-border-subtle px-4 py-3 text-md font-semibold"
                    >
                      <BookOpen size={15} className="text-primary-text" aria-hidden="true" />
                      {courseModule.title}
                    </h4>
                    <ul className="divide-y divide-border-subtle">
                      {lessons.map((lesson) => {
                        const best = progress.quizzes[`lesson:${lesson.id}`];
                        const isLessonComplete = Boolean(progress.lessons[lesson.id]?.completed);
                        const kinds = Object.keys(lesson.quizKinds).length;
                        return (
                          <li key={lesson.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">{lesson.title}</p>
                              <p className="text-xs text-muted-foreground">
                                {kind
                                  ? `${kindCount(lesson, kind)} of ${lesson.quizCount} questions: ${QUIZ_KIND_INFO[kind].label.toLowerCase()}`
                                  : `${lesson.quizCount}-question practice quiz, ${kinds} ${kinds === 1 ? "kind" : "kinds"}`}
                              </p>
                            </div>
                            {best ? (
                              <Badge className="tabular-nums" tone="good">
                                Completed ({best.best}/{best.total})
                              </Badge>
                            ) : !user ? (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Lock size={12} aria-hidden="true" /> Sign-in required
                              </span>
                            ) : !isLessonComplete ? (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Lock size={12} aria-hidden="true" /> Lesson incomplete
                              </span>
                            ) : null}
                            {!user ? (
                              <ButtonLink
                                href={`/signin?next=${encodeURIComponent(`/quiz/${lesson.id}`)}`}
                                size="sm"
                                variant="outline"
                                className="press shrink-0 rounded-full"
                                title="Sign in to take this quiz"
                              >
                                Sign in
                              </ButtonLink>
                            ) : !isLessonComplete ? (
                              <ButtonLink
                                href={lessonHref(lesson.id)}
                                size="sm"
                                variant="outline"
                                className="press shrink-0 rounded-full"
                                title="Complete the lesson to unlock"
                              >
                                Locked
                              </ButtonLink>
                            ) : (
                              <ButtonLink href={`/quiz/${lesson.id}`} size="sm" variant="outline" className="press shrink-0 rounded-full">
                                {best ? "Review / Retake" : <><Play size={13} aria-hidden="true" /> Start</>}
                              </ButtonLink>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            </section>
          ))
        )}
      </section>
    </div>
  );
}
