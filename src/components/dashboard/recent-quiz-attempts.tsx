import { ButtonLink, EmptyState } from "@/components/ui";
import { getLesson, getModule } from "@/content";
import { recentQuizAttempts } from "@/db/queries/analytics";
import { finalAttemptHref, finalAttemptLabel } from "@/lib/course-catalog";
import { formatDateTime } from "@/lib/date";
import { pathForLessonQuiz, pathForModuleExam } from "@/lib/routes";
import { BookOpen, BookOpenCheck, Layers3, ListChecks, RotateCcw, Trophy } from "lucide-react";

const percent = (part: number, total: number) =>
  total ? Math.round((part / total) * 100) : 0;

function targetLabel(scope: string, targetId: string) {
  if (scope === "final") return finalAttemptLabel(targetId);
  return scope === "module"
    ? (getModule(targetId)?.title ?? targetId)
    : (getLesson(targetId)?.title ?? targetId);
}

/** Category icon and retake destination for each quiz scope. */
function scopeMeta(scope: string, targetId: string) {
  if (scope === "final") {
    return { Icon: Trophy, label: "Final exam", retake: finalAttemptHref(targetId) };
  }
  if (scope === "module") {
    return {
      Icon: Layers3,
      label: "Module exam",
      retake: pathForModuleExam(targetId),
    };
  }
  return {
    Icon: BookOpen,
    label: "Lesson quiz",
    retake: pathForLessonQuiz(targetId),
  };
}

/** Bounded history fetch streams separately from the summary cards. */
export async function RecentQuizAttempts({ userId }: { userId: number }) {
  const recentQuizzes = await recentQuizAttempts(userId, 10);
  return (
    <section>
      <h2 className="pb-4 text-title">Recent quiz attempts</h2>
      {recentQuizzes.length ? (
          <div className="scroll-cue">
            <table className="w-full border-b lg:min-w-205 border-border-subtle text-left text-base">
              <caption className="sr-only">Your ten most recent quiz attempts</caption>
              <thead className="text-sm text-muted-foreground">
                <tr>
                  <th scope="col" className="py-3 pr-block font-medium max-lg:hidden">Category</th>
                  <th scope="col" className="py-3 pr-block font-medium">Quiz</th>
                  <th scope="col" className="py-3 pr-block text-right font-medium">Score</th>
                  <th scope="col" className="py-3 pr-block text-right font-medium max-sm:hidden">Accuracy</th>
                  <th scope="col" className="py-3 pr-block font-medium max-sm:hidden">Date</th>
                  <th scope="col" className="py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentQuizzes.map((quiz) => {
                  const { Icon, label, retake } = scopeMeta(
                    quiz.scope,
                    quiz.targetId,
                  );
                  return (
                    <tr key={quiz.id} className="row-sweep border-t border-border-subtle">
                      <td className="py-3 pr-block max-lg:hidden">
                        <span className="inline-flex items-center gap-2 whitespace-nowrap text-muted-foreground">
                          <Icon aria-hidden="true" className="size-3.5" />
                          {label}
                        </span>
                      </td>
                      <td className="py-3 pr-block font-medium">
                        {targetLabel(quiz.scope, quiz.targetId)}
                      </td>
                      <td className="py-3 pr-block text-right tabular-nums">
                        {quiz.score}/{quiz.total}
                      </td>
                      <td className="py-3 pr-block text-right tabular-nums max-sm:hidden">
                        {percent(quiz.score, quiz.total)}%
                      </td>
                      <td className="whitespace-nowrap py-3 pr-block text-muted-foreground max-sm:hidden">
                        {formatDateTime(quiz.createdAt)}
                      </td>
                      <td className="py-2">
                        <div className="flex items-center justify-end gap-2 max-sm:flex-col max-sm:items-end">
                          <ButtonLink
                            href={retake}
                            size="sm"
                            variant="outline"
                            className="gap-1.5 whitespace-nowrap"
                          >
                            <RotateCcw className="size-3.5" />
                            Retake
                          </ButtonLink>
                          <ButtonLink
                            href="/review"
                            size="sm"
                            variant="ghost"
                            className="gap-1.5 whitespace-nowrap"
                          >
                            <BookOpenCheck className="size-3.5" />
                            Review
                          </ButtonLink>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
      ) : (
        <EmptyState
          icon={ListChecks}
          title="No quiz attempts yet"
          body="Finish a lesson quiz and your recent results will appear here."
          action={
            <ButtonLink href="/quizzes" size="sm">
              Browse quizzes
            </ButtonLink>
          }
        />
      )}
    </section>
  );
}
