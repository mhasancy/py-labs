import { Badge, ButtonLink, Card, EmptyState } from "@/components/ui";
import { getLesson, getModule } from "@/content";
import { recentQuizAttempts } from "@/db/queries/analytics";
import { finalAttemptHref, finalAttemptLabel } from "@/lib/course-catalog";
import { formatDateTime } from "@/lib/date";
import {
  BookOpen,
  BookOpenCheck,
  History,
  Layers3,
  RotateCcw,
  Trophy,
} from "lucide-react";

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
      retake: `/exam/module/${targetId}`,
    };
  }
  return {
    Icon: BookOpen,
    label: "Lesson quiz",
    retake: `/quiz/${targetId}`,
  };
}

/** Bounded history fetch streams separately from the summary cards. */
export async function RecentQuizAttempts({ userId }: { userId: number }) {
  const recentQuizzes = await recentQuizAttempts(userId, 10);
  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <History size={18} className="text-primary-text" />
        <h2 className="text-xl font-semibold">Recent quiz attempts</h2>
      </div>
      {recentQuizzes.length ? (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-205 text-left text-sm">
              <caption className="sr-only">Your ten most recent quiz attempts</caption>
              <thead className="bg-muted text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Category</th>
                  <th scope="col" className="px-4 py-3 font-medium">Quiz</th>
                  <th scope="col" className="px-4 py-3 font-medium">Score</th>
                  <th scope="col" className="px-4 py-3 font-medium">Accuracy</th>
                  <th scope="col" className="px-4 py-3 font-medium">Date</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentQuizzes.map((quiz) => {
                  const { Icon, label, retake } = scopeMeta(
                    quiz.scope,
                    quiz.targetId,
                  );
                  return (
                    <tr key={quiz.id} className="border-t border-border row-sweep">
                      <td className="px-4 py-3">
                        <Badge className="inline-flex items-center gap-1.5">
                          <Icon size={12} className="text-muted-foreground" />
                          {label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {targetLabel(quiz.scope, quiz.targetId)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {quiz.score}/{quiz.total}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {percent(quiz.score, quiz.total)}%
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {formatDateTime(quiz.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <ButtonLink
                            href={retake}
                            size="sm"
                            variant="outline"
                            className="gap-1.5 whitespace-nowrap"
                          >
                            <RotateCcw size={13} />
                            Retake
                          </ButtonLink>
                          <ButtonLink
                            href="/review"
                            size="sm"
                            variant="ghost"
                            className="gap-1.5 whitespace-nowrap"
                          >
                            <BookOpenCheck size={13} />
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
        </Card>
      ) : (
        <EmptyState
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
