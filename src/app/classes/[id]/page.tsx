import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "@/components/link";
import { ClassJoinCard, PrintJoinCardButton } from "@/components/class-join-card";
import { PageHero } from "@/components/run-it";
import { Button } from "@/components/ui";
import { deleteClassAction, removeClassMemberAction, removeClassShareAction, renewClassCodeAction } from "@/app/actions/classes";
import { classRoster, classSpace, type ClassRoster, type ClassSharedFile, type ClassSharedNote, type RosterMember } from "@/db/queries/classes";
import { LESSONS, getCourse, getLesson, getModule } from "@/content";
import { classSummary, WEAK_QUIZ_MIN_TAKERS } from "@/lib/class-summary";
import { formatDateTime } from "@/lib/date";
import { describeNoteKey } from "@/lib/note-context";
import { pathForLessonQuiz } from "@/lib/routes";
import { canonicalUrl } from "@/lib/seo";
import { currentUser, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Class",
  description: "Your class's shared files and notes, and for its teacher, the code and the learners' progress.",
};

function sharer(item: { ownerName: string; ownerUsername: string | null }): string {
  return item.ownerUsername ? `${item.ownerName} (@${item.ownerUsername})` : item.ownerName;
}

function RemoveShare({ classId, itemId, kind, label }: { classId: number; itemId: number; kind: "file" | "note"; label: string }) {
  return (
    <form action={removeClassShareAction}>
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="kind" value={kind} />
      <Button type="submit" size="sm" variant="ghost" aria-label={`Remove ${label} from the class`} data-testid={`button-remove-class-${kind}-${itemId}`}>
        Remove
      </Button>
    </form>
  );
}

function SharedFileRow({ file, classId, canRemove }: { file: ClassSharedFile; classId: number; canRemove: boolean }) {
  const python = file.name.toLowerCase().endsWith(".py");
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2" data-testid={`row-class-file-${file.id}`}>
      <div className="min-w-0">
        <p className="text-item break-words">{file.name}</p>
        <p className="text-sm text-muted-foreground">
          Shared by {sharer(file)} on {formatDateTime(file.sharedAt)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {python ? (
          <Button asChild size="sm" variant="outline">
            <Link href={`/playground?fileId=${file.id}`} data-testid={`link-class-file-open-${file.id}`}>
              Open in Playground
            </Link>
          </Button>
        ) : null}
        <Button asChild size="sm" variant="outline">
          {/* A plain link: the file is a download, so it must not be prefetched or routed client-side. */}
          <a href={`/api/files/${file.id}`} download data-testid={`link-class-file-download-${file.id}`}>
            Download
          </a>
        </Button>
        {canRemove ? <RemoveShare classId={classId} itemId={file.id} kind="file" label={file.name} /> : null}
      </div>
    </li>
  );
}

function SharedNoteRow({ note, classId, canRemove }: { note: ClassSharedNote; classId: number; canRemove: boolean }) {
  const { label } = describeNoteKey(note.noteKey);
  return (
    <li className="space-y-1 py-2" data-testid={`row-class-note-${note.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-item">Note: {label}</p>
          <p className="text-sm text-muted-foreground">
            By {sharer(note)}, changed {formatDateTime(note.updatedAt)}
          </p>
        </div>
        {canRemove ? <RemoveShare classId={classId} itemId={note.id} kind="note" label={`the note for ${label}`} /> : null}
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-medium">Read the note</summary>
        <p className="whitespace-pre-wrap break-words pt-2 text-base">{note.body}</p>
      </details>
    </li>
  );
}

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
      <p className="text-sm text-muted-foreground" data-testid={`text-member-lab-${member.id}`}>
        {member.lab.solved} Lab {member.lab.solved === 1 ? "task" : "tasks"} solved
        {member.lab.revealed ? `, ${member.lab.revealed} with the answer shown` : ""}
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

/** The teacher's overview, built from the roster already read (plan T6). */
function ClassOverview({ roster }: { roster: ClassRoster }) {
  const summary = classSummary(roster, LESSONS);
  const finished = summary.lessonsDone.filter((lesson) => lesson.done > 0);
  const members = roster.members.length;
  return (
    <section aria-labelledby="class-overview" className="space-y-block">
      <h2 id="class-overview" className="text-title">
        How the class is doing
      </h2>
      <h3 className="text-subtitle">Needs another look</h3>
      {summary.weakQuizzes.length ? (
        <ul className="divide-y divide-border-subtle" data-testid="list-class-weak-quizzes">
          {summary.weakQuizzes.map((quiz) => (
            <li key={quiz.targetId} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <Link href={pathForLessonQuiz(quiz.targetId)} className="text-item text-link">
                {quiz.title} quiz
              </Link>
              <span className="text-sm tabular-nums text-muted-foreground">Average best score {Math.round(quiz.average * 100)}%</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-base text-muted-foreground">
          The lesson quizzes with the lowest average appear here once {WEAK_QUIZ_MIN_TAKERS} or more learners have taken them.
        </p>
      )}
      <details>
        <summary className="cursor-pointer text-sm font-medium">
          Lessons finished by the class ({finished.length} of {LESSONS.length})
        </summary>
        {finished.length ? (
          <ul className="space-y-1 pt-2 text-sm" data-testid="list-class-lessons-done">
            {finished.map((lesson) => (
              <li key={lesson.lessonId} className="flex justify-between gap-2">
                <span className="min-w-0">{lesson.title}</span>
                <span className="tabular-nums text-muted-foreground">
                  {lesson.done} of {members}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pt-2 text-sm text-muted-foreground">No lesson finished yet.</p>
        )}
      </details>
      <p className="text-base">
        {/* A plain link: the CSV is a download, so it must not be prefetched or routed client-side. */}
        <a href={`/api/classes/${roster.id}/export`} download className="text-link" data-testid="link-class-export">
          Download progress (CSV)
        </a>
        <span className="text-muted-foreground"> for your own records. It has names, never usernames.</span>
      </p>
    </section>
  );
}

export default async function ClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) redirect(await signInPath(`/classes/${encodeURIComponent(id)}`));
  const classId = Number(id);
  if (!Number.isSafeInteger(classId) || classId <= 0) notFound();
  const space = await classSpace(user.id, classId);
  if (!space) notFound();
  // Only the teacher sees the code and the roster.
  const roster = space.teaching ? await classRoster(user.id, classId) : null;
  const canRemove = (sharedBy: number) => space.teaching || sharedBy === user.id;

  return (
    <div className={roster ? "page-stack class-page" : "page-stack"}>
      {roster ? <ClassJoinCard name={roster.name} code={roster.code} classesUrl={canonicalUrl("/classes")} /> : null}
      <PageHero
        id="class-title"
        title={space.name}
        lede={
          roster ? (
            <p>
              Share the code <span className="font-mono text-foreground" data-testid="text-class-code">{roster.code}</span> with
              your learners. They join on the <Link href="/classes" className="text-link">Classes</Link> page.
            </p>
          ) : (
            <p data-testid="text-class-teacher">Teacher: {space.teacherName}</p>
          )
        }
        actions={
          roster ? (
            <div className="flex flex-wrap items-center gap-2">
              <PrintJoinCardButton />
              <form action={renewClassCodeAction}>
                <input type="hidden" name="classId" value={roster.id} />
                <Button type="submit" size="sm" variant="outline" data-testid="button-renew-class-code">
                  New code
                </Button>
              </form>
            </div>
          ) : null
        }
      />

      <section aria-labelledby="class-shared" className="space-y-block">
        <h2 id="class-shared" className="text-title">
          Shared with the class
        </h2>
        <p className="text-base text-muted-foreground">
          Everyone in the class and the teacher can see what is shared here. Share a file from{" "}
          <Link href="/files" className="text-link">Files</Link>, your code from the{" "}
          <Link href="/playground" className="text-link">Playground</Link> with its Share button, or a note from{" "}
          <Link href="/notes" className="text-link">Notes</Link>. The person who shared an item, or the teacher, can remove it.
        </p>
        <h3 className="text-subtitle">Files ({space.files.length})</h3>
        {space.files.length ? (
          <ul className="divide-y divide-border-subtle" data-testid="list-class-files">
            {space.files.map((file) => (
              <SharedFileRow key={file.id} file={file} classId={space.id} canRemove={canRemove(file.sharedBy)} />
            ))}
          </ul>
        ) : (
          <p className="text-base text-muted-foreground">No files shared yet.</p>
        )}
        <h3 className="text-subtitle">Notes ({space.notes.length})</h3>
        {space.notes.length ? (
          <ul className="divide-y divide-border-subtle" data-testid="list-class-notes">
            {space.notes.map((note) => (
              <SharedNoteRow key={note.id} note={note} classId={space.id} canRemove={canRemove(note.sharedBy)} />
            ))}
          </ul>
        ) : (
          <p className="text-base text-muted-foreground">No notes shared yet.</p>
        )}
      </section>

      {roster ? (
        <>
          <ClassOverview roster={roster} />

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
                <p className="text-sm text-muted-foreground">Learners keep their own progress and files. Everything shared with the class stops being shared. The code stops working.</p>
                <Button type="submit" size="sm" variant="danger" data-testid="button-delete-class">
                  Delete class
                </Button>
              </form>
            </details>
          </section>
        </>
      ) : null}
    </div>
  );
}
