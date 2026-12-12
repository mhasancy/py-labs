import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "@/components/link";
import { PageHero } from "@/components/run-it";
import { Button } from "@/components/ui";
import { deleteClassAction, removeClassMemberAction, renewClassCodeAction } from "@/app/actions/classes";
import { classRoster, type RosterMember } from "@/db/queries/classes";
import { LESSONS, getCourse, getLesson, getModule } from "@/content";
import { currentUser, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Class",
  description: "Your class's code and its learners' progress.",
};

/** The name of a quiz target, for the roster: a lesson, a module exam or a course final. */
function quizName(scope: string, targetId: string): string {
  if (scope === "module") return `${getModule(targetId)?.title ?? targetId} exam`;
  if (scope === "final") return `${getCourse(targetId)?.name ?? targetId} final exam`;
  return `${getLesson(targetId)?.title ?? targetId} quiz`;
}

function MemberRow({ member, classId }: { member: RosterMember; classId: number }) {
  const lessons = member.lessons.filter((id) => getLesson(id)).length;
  const quizzes = [...member.quizzes].sort((a, b) => quizName(a.scope, a.targetId).localeCompare(quizName(b.scope, b.targetId)));
  return (
    <li className="space-y-2 py-3" data-testid={`row-class-member-${member.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-item">{member.name}</p>
          {member.username ? <p className="text-sm text-muted-foreground">@{member.username}</p> : null}
        </div>
        <form action={removeClassMemberAction}>
          <input type="hidden" name="classId" value={classId} />
          <input type="hidden" name="memberId" value={member.id} />
          <Button type="submit" size="sm" variant="ghost" data-testid={`button-remove-member-${member.id}`}>
            Remove
          </Button>
        </form>
      </div>
      <p className="text-sm text-muted-foreground" data-testid={`text-member-lessons-${member.id}`}>
        {lessons} of {LESSONS.length} lessons completed
      </p>
      {quizzes.length ? (
        <details>
          <summary className="cursor-pointer text-sm font-medium">
            Best quiz scores ({quizzes.length})
          </summary>
          <ul className="space-y-1 pt-2 text-sm">
            {quizzes.map((quiz) => (
              <li key={`${quiz.scope}:${quiz.targetId}`} className="flex justify-between gap-2">
                <span className="min-w-0">{quizName(quiz.scope, quiz.targetId)}</span>
                <span className="tabular-nums text-muted-foreground">
                  {quiz.best} / {quiz.total}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <p className="text-sm text-muted-foreground">No quizzes taken yet.</p>
      )}
    </li>
  );
}

export default async function ClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) redirect(await signInPath(`/classes/${encodeURIComponent(id)}`));
  const classId = Number(id);
  if (!Number.isSafeInteger(classId) || classId <= 0) notFound();
  const roster = await classRoster(user.id, classId);
  if (!roster) notFound();

  return (
    <div className="page-stack">
      <PageHero
        id="class-title"
        title={roster.name}
        lede={
          <p>
            Share the code <span className="font-mono text-foreground" data-testid="text-class-code">{roster.code}</span> with
            your learners. They join on the <Link href="/classes" className="text-link">Classes</Link> page.
          </p>
        }
        actions={
          <form action={renewClassCodeAction}>
            <input type="hidden" name="classId" value={roster.id} />
            <Button type="submit" size="sm" variant="outline" data-testid="button-renew-class-code">
              New code
            </Button>
          </form>
        }
      />

      <section aria-labelledby="class-members" className="space-y-block">
        <h2 id="class-members" className="text-title">
          Learners ({roster.members.length})
        </h2>
        {roster.members.length ? (
          <ul className="divide-y divide-border-subtle" data-testid="list-class-members">
            {roster.members.map((member) => (
              <MemberRow key={member.id} member={member} classId={roster.id} />
            ))}
          </ul>
        ) : (
          <p className="text-base text-muted-foreground">Nobody has joined yet. A new code stops the old one working.</p>
        )}
      </section>

      <section aria-labelledby="class-delete" className="space-y-block">
        <h2 id="class-delete" className="text-title text-danger-text">
          Delete this class
        </h2>
        <details>
          <summary className="cursor-pointer text-sm font-medium">Delete the class and remove every learner from it</summary>
          <form action={deleteClassAction} className="space-y-2 pt-2">
            <input type="hidden" name="classId" value={roster.id} />
            <p className="text-sm text-muted-foreground">Learners keep their own progress. The code stops working.</p>
            <Button type="submit" size="sm" variant="danger" data-testid="button-delete-class">
              Delete class
            </Button>
          </form>
        </details>
      </section>
    </div>
  );
}
