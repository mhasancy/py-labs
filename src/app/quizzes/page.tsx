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
import { ButtonLink, Card, Badge, EmptyState, PageHeader, Stat } from "@/components/ui";
import { FINAL_EXAM_SIZE, MODULE_EXAM_SIZE, MODULES, STATS, exerciseIdsForModule, type LessonMeta } from "@/content";
import { courseCatalog } from "@/lib/course-catalog";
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
  const finalBest = progress.quizzes["final:all"];
  const isFinalExamLocked = Boolean(user) && MODULES.some((m) => {
    const incLessons = m.lessons.some((l) => !progress.lessons[l.id]?.completed);
    const incQuizzes = m.lessons.some((l) => !progress.quizzes["lesson:" + l.id]);
    const incExercises = exerciseIdsForModule(m).some((id) => !progress.exercises[id]?.passed);
    const incExam = !progress.quizzes["module:" + m.id];
    return incLessons || incQuizzes || incExercises || incExam;
  });

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Knowledge Checks"
        title="Quizzes & Examinations"
        lead={`${STATS.questions} questions across ${STATS.lessons} lesson quizzes, ${STATS.modules} module exams, and one final exam. Lesson quizzes show explanations as you go; exams wait until you finish.`}
      />

      <section className="grid gap-3 sm:grid-cols-3 stagger-grid" aria-label="Quiz progress">
        <Stat
          label="Lesson quizzes taken"
          value={`${lessonQuizzesTaken}/${STATS.lessons}`}
        />
        <Stat label="Questions in the bank" value={STATS.questions} />
        <Stat
          label="Best final exam"
          value={finalBest ? `${finalBest.best}/${finalBest.total}` : "-"}
        />
      </section>

      <section className="rounded-xl border border-primary-border bg-primary-subtle p-5 sm:p-6 gradient-border-spin slide-up">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-primary-text">
              <GraduationCap size={18} /> Whole course
            </p>
            <h2 className="mt-2 text-xl font-semibold">Final exam</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              {FINAL_EXAM_SIZE} questions drawn from the complete course.
              Answers stay hidden until the end.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {!user ? (
              <Badge tone="warn" className="gap-1 text-xs">
                <Lock size={12} /> Sign-in required
              </Badge>
            ) : isFinalExamLocked ? (
              <Badge tone="warn" className="gap-1 text-xs">
                <Lock size={12} /> Prerequisites remaining
              </Badge>
            ) : null}
            {finalBest ? (
              <Badge tone="primary" className="tabular-nums">
                Best {finalBest.best}/{finalBest.total}
              </Badge>
            ) : null}
            <ButtonLink href="/certificate" variant="outline" data-testid="button-view-certificate">
              <Award size={15} className="mr-1.5 text-primary-text" /> Certificate
            </ButtonLink>
            <ButtonLink
              href={!user ? "/signin?next=/exam/final" : "/exam/final"}
              data-testid="button-final-exam"
              variant={!user || isFinalExamLocked ? "outline" : "primary"}
              className={!user || isFinalExamLocked ? "" : "pulse-ring"}
            >
              {!user || isFinalExamLocked ? <Lock size={14} className="mr-1.5" /> : null}
              {!user ? "Sign in to take exam" : isFinalExamLocked ? "View final exam status" : "Start final exam"}
            </ButtonLink>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ClipboardCheck size={18} className="text-primary-text" />
          <div>
            <h2 className="text-xl font-semibold">Module exams</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              A shuffled exam for each module, with answers revealed only when you
              submit.
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 stagger-grid">
          {MODULES.map((courseModule, index) => {
            const questionCount = courseModule.lessons.reduce(
              (sum, lesson) => sum + lesson.quizCount,
              0,
            );
            const best = progress.quizzes[`module:${courseModule.id}`];
            return (
              <Card
                key={courseModule.id}
                className="flex min-h-44 flex-col gap-3 p-5 transition-colors hover:border-primary-border hover:bg-primary-subtle"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-sm font-semibold text-primary-text">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-medium">{courseModule.title}</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {Math.min(MODULE_EXAM_SIZE, questionCount)} of{" "}
                      {questionCount} questions, shuffled
                    </p>
                  </div>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2">
                  {(() => {
                    const exerciseIds = exerciseIdsForModule(courseModule);
                    const isModuleExamLocked = Boolean(user) && (
                      courseModule.lessons.some((l) => !progress.lessons[l.id]?.completed) ||
                      courseModule.lessons.some((l) => !progress.quizzes[`lesson:${l.id}`]) ||
                      exerciseIds.some((id) => !progress.exercises[id]?.passed)
                    );
                    return (
                      <>
                        {best ? (
                          <Badge tone="primary" className="tabular-nums">
                            Best {best.best}/{best.total}
                          </Badge>
                        ) : !user ? (
                          <Badge tone="warn" className="gap-1 text-2xs">
                            <Lock size={11} /> Sign-in required
                          </Badge>
                        ) : isModuleExamLocked ? (
                          <Badge tone="warn" className="gap-1 text-2xs">
                            <Lock size={11} /> Locked
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not attempted</span>
                        )}
                        <ButtonLink
                          href={!user ? `/signin?next=${encodeURIComponent(`/exam/module/${courseModule.id}`)}` : `/exam/module/${courseModule.id}`}
                          size="sm"
                          variant="outline"
                          className="shrink-0 gap-1.5"
                        >
                          {!user || isModuleExamLocked ? <Lock size={13} /> : <Play size={13} />}
                          {!user ? "Sign in" : isModuleExamLocked ? "Locked" : "Take exam"}
                        </ButtonLink>
                      </>
                    );
                  })()}
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="space-y-4" id="lesson-quizzes" aria-labelledby="lesson-quizzes-heading">
        <div className="flex items-center gap-2">
          <ListChecks size={18} className="text-primary-text" />
          <div>
            <h2 id="lesson-quizzes-heading" className="text-xl font-semibold">Lesson quizzes</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              One quiz per lesson, grouped by course and module. Filter by question kind to find the lessons that practise it.
            </p>
          </div>
        </div>
        <nav aria-label="Filter by question kind" className="flex flex-wrap gap-2" data-testid="quiz-kind-filter">
          {[undefined, ...QUIZ_KINDS].map((value) => {
            const active = value === kind;
            return (
              <Link
                key={value ?? "all"}
                href={kindHref(value)}
                aria-current={active ? "page" : undefined}
                className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${active ? "border-primary-border bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
              >
                {value ? QUIZ_KIND_INFO[value].label : "All kinds"}
              </Link>
            );
          })}
        </nav>
        {kind ? <p className="text-sm text-muted-foreground">{QUIZ_KIND_INFO[kind].instruction}</p> : null}
        {(() => {
          const shown = courseCatalog(progress)
            .filter((summary) => summary.availability === "open")
            .map(({ course, modules }) => ({
              course,
              modules: modules
                .map((courseModule) => ({ courseModule, lessons: courseModule.lessons.filter((lesson) => kindCount(lesson, kind) > 0) }))
                .filter((item) => item.lessons.length > 0),
            }))
            .filter((item) => item.modules.length > 0);
          if (shown.length === 0) {
            return (
              <EmptyState
                title={kind ? `No ${QUIZ_KIND_INFO[kind].label.toLowerCase()} questions yet` : "No lesson quizzes yet"}
                body="Lesson quizzes gain every question kind as course content is added."
              />
            );
          }
          return shown.map(({ course, modules }) => (
        <section key={course.id} aria-labelledby={`quiz-course-${course.id}`} className="space-y-6">
          <h3 id={`quiz-course-${course.id}`} className="text-lg font-semibold tracking-tight">
            {course.name}
          </h3>
          {modules.map(({ courseModule, lessons }) => (
            <section
              key={courseModule.id}
              aria-labelledby={`module-${courseModule.id}-quizzes`}
            >
              <h4
                id={`module-${courseModule.id}-quizzes`}
                className="mb-3 flex items-center gap-2 text-md font-semibold"
              >
                <span className="rounded-md bg-primary-subtle p-1.5 text-primary-text">
                  <BookOpen size={14} />
                </span>
                {courseModule.title}
              </h4>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 stagger-grid">
                {lessons.map((lesson) => {
                  const best = progress.quizzes[`lesson:${lesson.id}`];
                  const isLessonComplete = Boolean(progress.lessons[lesson.id]?.completed);
                  return (
                    <Card
                      key={lesson.id}
                      className="flex min-h-44 flex-col gap-3 p-5 transition-colors hover:border-primary-border hover:bg-primary-subtle"
                    >
                      <div className="flex items-start gap-3">
                        <span className="rounded-lg bg-accent p-2 text-primary-text">
                          <ListChecks size={15} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {lesson.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {kind
                              ? `${kindCount(lesson, kind)} of ${lesson.quizCount} questions: ${QUIZ_KIND_INFO[kind].label.toLowerCase()}`
                              : `${lesson.quizCount}-question practice quiz, ${Object.keys(lesson.quizKinds).length} ${Object.keys(lesson.quizKinds).length === 1 ? "kind" : "kinds"}`}
                          </p>
                        </div>
                      </div>
                      <div className="mt-auto flex items-center justify-between gap-2">
                        {best ? (
                          <Badge className="tabular-nums" tone="good">
                            Completed ({best.best}/{best.total})
                          </Badge>
                        ) : !user ? (
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Lock size={12} /> Sign-in required
                          </span>
                        ) : !isLessonComplete ? (
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Lock size={12} /> Lesson incomplete
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Not attempted
                          </span>
                        )}
                        {!user ? (
                          <ButtonLink
                            href={`/signin?next=${encodeURIComponent(`/quiz/${lesson.id}`)}`}
                            size="sm"
                            variant="outline"
                            className="shrink-0 gap-1.5"
                            title="Sign in to take this quiz"
                          >
                            <Lock size={13} /> Sign in
                          </ButtonLink>
                        ) : !isLessonComplete ? (
                          <ButtonLink
                            href={lessonHref(lesson.id)}
                            size="sm"
                            variant="outline"
                            className="shrink-0 gap-1.5"
                            title="Complete the lesson to unlock"
                          >
                            <Lock size={13} /> Locked
                          </ButtonLink>
                        ) : (
                          <ButtonLink
                            href={`/quiz/${lesson.id}`}
                            size="sm"
                            variant="outline"
                            className="shrink-0 gap-1.5"
                          >
                            {best ? "Review / Retake" : <><Play size={13} /> Start</>}
                          </ButtonLink>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </section>
          ));
        })()}
      </section>
    </div>
  );
}
