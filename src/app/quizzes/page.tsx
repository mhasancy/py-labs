import type { Metadata } from "next";
import { Award, GraduationCap, ListChecks } from "lucide-react";
import { ButtonLink, Card, Badge, PageHeader, Stat } from "@/components/ui";
import { FINAL_EXAM_SIZE, MODULE_EXAM_SIZE, MODULES, STATS } from "@/content";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/lib/queries";
import { EMPTY_PROGRESS } from "@/lib/scoring";

export const metadata: Metadata = {
  title: "Quizzes & Examinations",
  description:
    "Practice lesson quizzes, take module exams, and prepare for the final exam.",
};

export default async function QuizzesPage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const lessonQuizzesTaken = Object.keys(progress.quizzes).filter((key) =>
    key.startsWith("lesson:"),
  ).length;
  const finalBest = progress.quizzes["final:all"];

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
          value={finalBest ? `${finalBest.best}/${finalBest.total}` : "—"}
        />
      </section>

      <section className="rounded-xl border border-primary/30 bg-primary/5 p-5 sm:p-6 gradient-border-spin slide-up">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-primary">
              <GraduationCap size={18} /> Whole course
            </p>
            <h2 className="mt-2 text-xl font-semibold">Final exam</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-fg">
              {FINAL_EXAM_SIZE} questions drawn from the complete course.
              Answers stay hidden until the end.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {finalBest ? (
              <Badge tone="primary" className="tabular-nums">
                Best {finalBest.best}/{finalBest.total}
              </Badge>
            ) : null}
            <ButtonLink href="/certificate" variant="outline" data-testid="button-view-certificate">
              <Award size={15} className="mr-1.5 text-primary" /> Certificate
            </ButtonLink>
            <ButtonLink href="/exam/final" data-testid="button-final-exam" className="pulse-ring">
              Start final exam
            </ButtonLink>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Module exams</h2>
          <p className="mt-1 text-sm text-muted-fg">
            A shuffled exam for each module, with answers revealed only when you
            submit.
          </p>
        </div>
        <div className="space-y-3 stagger-grid">
          {MODULES.map((courseModule, index) => {
            const questionCount = courseModule.lessons.reduce(
              (sum, lesson) => sum + lesson.quiz.length,
              0,
            );
            const best = progress.quizzes[`module:${courseModule.id}`];
            return (
              <Card
                key={courseModule.id}
                className="flex flex-wrap items-center gap-3 p-4 transition-colors hover:border-primary/45 hover:bg-primary/5"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-sm font-semibold text-primary">
                  {index + 1}
                </span>
                <div className="min-w-52 flex-1">
                  <h3 className="font-medium">{courseModule.title}</h3>
                  <p className="mt-1 text-sm text-muted-fg">
                    {Math.min(MODULE_EXAM_SIZE, questionCount)} of{" "}
                    {questionCount} questions, shuffled
                  </p>
                </div>
                {best ? (
                  <Badge tone="primary" className="tabular-nums">
                    Best {best.best}/{best.total} · {best.attempts} attempts
                  </Badge>
                ) : null}
                <ButtonLink
                  href={`/exam/module/${courseModule.id}`}
                  size="sm"
                  variant="outline"
                >
                  Take exam
                </ButtonLink>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Lesson quizzes</h2>
          <p className="mt-1 text-sm text-muted-fg">
            Ten-question practice sets grouped by module.
          </p>
        </div>
        <div className="space-y-6">
          {MODULES.map((courseModule) => (
            <section
              key={courseModule.id}
              aria-labelledby={`module-${courseModule.id}-quizzes`}
            >
              <h3
                id={`module-${courseModule.id}-quizzes`}
                className="mb-3 text-lg font-semibold"
              >
                {courseModule.title}
              </h3>
              <div className="grid gap-2 sm:grid-cols-2 stagger-grid">
                {courseModule.lessons.map((lesson) => {
                  const best = progress.quizzes[`lesson:${lesson.id}`];
                  return (
                    <Card
                      key={lesson.id}
                      className="flex items-center gap-3 px-3 py-3 transition-colors hover:border-primary/45 hover:bg-primary/5"
                    >
                      <ListChecks size={16} className="shrink-0 text-primary" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {lesson.title}
                        </p>
                        <p className="text-xs text-muted-fg">Practice quiz</p>
                      </div>
                      {best ? (
                        <Badge className="shrink-0 tabular-nums" tone="good">
                          {best.best}/{best.total}
                        </Badge>
                      ) : (
                        <span className="shrink-0 text-xs text-muted-fg">
                          10 Q
                        </span>
                      )}
                      <ButtonLink
                        href={`/quiz/${lesson.id}`}
                        size="sm"
                        variant="ghost"
                      >
                        Open
                      </ButtonLink>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
