import { GuideLink } from "@/components/guide-link";
import type { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "@/components/link";
import { ClassJoinCard, PrintJoinCardButton } from "@/components/class-join-card";
import { PageHero } from "@/components/run-it";
import { Button } from "@/components/ui";
import { ClassAssignmentForm } from "@/components/class-assignment-form";
import { deleteClassAction, removeClassAssignmentAction, removeClassMemberAction, removeClassShareAction, setClassBoardAction, setShareCommentAction, renewClassCodeAction } from "@/app/actions/classes";
import { progressFor } from "@/db/queries/analytics";
import {
  ASSIGNMENT_KINDS,
  ASSIGNMENT_NOTE_MAX,
  SHARE_COMMENT_MAX,
  classBoard,
  listClassAssignments,
  shareCommentsFor,
  type ClassBoardRow,
  solvedLabTasks,
  type ClassAssignment,
} from "@/db/queries/classes";
import { utcDay } from "@/lib/ai-budget";
import { assignmentDone, formatDueDate, isOverdue, type AssignmentProgress } from "@/lib/class-assignment-status";
import { ASSIGNMENT_KIND_LABELS, assignmentOptions, assignmentProgressWant, assignmentTarget, labTaskIds } from "@/lib/class-assignment-targets";
import { classRoster, classSpace, type ClassRoster, type ClassSharedFile, type ClassSharedNote, type RosterMember } from "@/db/queries/classes";
import { LESSONS, getCourse, getLesson, getModule } from "@/content";
import { classSummary, WEAK_QUIZ_MIN_TAKERS } from "@/lib/class-summary";
import { formatDateTime } from "@/lib/date";
import { describeNoteKey } from "@/lib/note-context";
import { pathForLessonQuiz } from "@/lib/routes";
import { canonicalUrl } from "@/lib/seo";
import { publicName } from "@/lib/public-name";
import { currentSeason, seasonLabel } from "@/lib/xp/seasons";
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

/** The teacher's private comment on a learner's shared file (migration 0048): a form for the teacher, the text for that learner. */
function ShareComment({ file, classId, comment, canComment, isSharer }: { file: ClassSharedFile; classId: number; comment: string | undefined; canComment: boolean; isSharer: boolean }) {
  if (canComment) {
    return (
      <details className="w-full">
        <summary className="cursor-pointer text-sm font-medium" data-testid={`summary-share-comment-${file.id}`}>
          {comment ? "Edit your comment" : "Comment"} for {file.ownerName} (only they see it)
        </summary>
        <form action={setShareCommentAction} className="space-y-2 pt-2">
          <input type="hidden" name="classId" value={classId} />
          <input type="hidden" name="fileId" value={file.id} />
          <textarea
            name="body"
            rows={3}
            maxLength={SHARE_COMMENT_MAX}
            defaultValue={comment ?? ""}
            aria-label={`Comment on ${file.name}`}
            className="w-full rounded-md border border-input bg-popover p-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary"
            data-testid={`input-share-comment-${file.id}`}
          />
          <p className="text-sm text-muted-foreground">Up to {SHARE_COMMENT_MAX} characters. Save it empty to delete the comment.</p>
          <Button type="submit" size="sm" variant="outline" data-testid={`button-save-share-comment-${file.id}`}>
            Save comment
          </Button>
        </form>
      </details>
    );
  }
  if (isSharer && comment) {
    return (
      <div className="w-full space-y-1" data-testid={`text-share-comment-${file.id}`}>
        <p className="text-sm font-medium">Your teacher wrote:</p>
        <p className="whitespace-pre-wrap break-words text-base">{comment}</p>
      </div>
    );
  }
  return null;
}

function SharedFileRow({ file, classId, canRemove, comment }: { file: ClassSharedFile; classId: number; canRemove: boolean; comment?: ReactNode }) {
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
      {comment}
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

type AssignmentRow = { assignment: ClassAssignment; done: boolean; doneBy: number };

/** The progress shape assignmentDone reads, from what the page already has. */
function memberProgress(member: RosterMember, labSolved: Set<string> | undefined): AssignmentProgress {
  return {
    lessons: new Set(member.lessons),
    quizzes: new Map(member.quizzes.map((quiz) => [`${quiz.scope}:${quiz.targetId}`, { best: quiz.best, total: quiz.total }])),
    labSolved: labSolved ?? new Set(),
  };
}

/**
 * Each assignment with the viewer's done state (a learner) or how many learners
 * have done it (the teacher). The teacher's counts come from the roster plus one
 * chunked read of solved Lab tasks; a learner's state from one progressFor read.
 */
async function assignmentRows(userId: number, classId: number, assignments: ClassAssignment[], roster: ClassRoster | null): Promise<AssignmentRow[]> {
  if (!assignments.length) return [];
  if (roster) {
    const labIds = assignments.filter((a) => a.kind === "lab").flatMap((a) => labTaskIds(a.targetId));
    const solved = labIds.length ? await solvedLabTasks(userId, classId, labIds) : null;
    const progress = roster.members.map((member) => memberProgress(member, solved?.get(member.id)));
    return assignments.map((assignment) => ({
      assignment,
      done: false,
      doneBy: progress.filter((one) => assignmentDone(assignment, one, labTaskIds)).length,
    }));
  }
  const read = await progressFor(userId, assignmentProgressWant(assignments));
  const mine: AssignmentProgress = {
    lessons: new Set(Object.entries(read.lessons).filter(([, state]) => state.completed).map(([id]) => id)),
    quizzes: new Map(Object.entries(read.quizzes).map(([key, best]) => [key, { best: best.best, total: best.total }])),
    labSolved: new Set(Object.entries(read.exercises).filter(([, state]) => state.passed).map(([id]) => id)),
  };
  return assignments.map((assignment) => ({ assignment, done: assignmentDone(assignment, mine, labTaskIds), doneBy: 0 }));
}

function AssignmentItem({ row, classId, members, teaching, today }: { row: AssignmentRow; classId: number; members: number; teaching: boolean; today: string }) {
  const { assignment } = row;
  const target = assignmentTarget(assignment.kind, assignment.targetId);
  const overdue = isOverdue(assignment.dueOn, today);
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3" data-testid={`row-class-assignment-${assignment.id}`}>
      <div className="min-w-0 space-y-1">
        <p className="text-item">
          {!teaching ? (
            <span className={row.done ? "text-success-text" : "text-muted-foreground"} data-testid={`text-assignment-done-${assignment.id}`}>
              {row.done ? "Done: " : "To do: "}
            </span>
          ) : null}
          {target ? (
            <Link href={target.href} className="text-link">
              {target.title}
            </Link>
          ) : (
            <span className="text-muted-foreground">This item is no longer in the course</span>
          )}
        </p>
        <p className="text-sm text-muted-foreground">
          {ASSIGNMENT_KIND_LABELS[assignment.kind]}
          {target ? `, ${target.courseName}` : ""}
          {assignment.dueOn ? (
            <span className={overdue && !row.done ? "text-danger-text" : undefined}>
              {`, due ${formatDueDate(assignment.dueOn)}`}
              {overdue && !row.done ? " (overdue)" : ""}
            </span>
          ) : null}
        </p>
        {assignment.note ? <p className="text-base">{assignment.note}</p> : null}
      </div>
      {teaching ? (
        <div className="flex items-center gap-2">
          <span className="text-sm tabular-nums text-muted-foreground" data-testid={`text-assignment-done-by-${assignment.id}`}>
            Done by {row.doneBy} of {members}
          </span>
          <form action={removeClassAssignmentAction}>
            <input type="hidden" name="classId" value={classId} />
            <input type="hidden" name="assignmentId" value={assignment.id} />
            <Button type="submit" size="sm" variant="ghost" data-testid={`button-remove-assignment-${assignment.id}`}>
              Remove
            </Button>
          </form>
        </div>
      ) : null}
    </li>
  );
}

function ClassAssignments({ rows, classId, roster }: { rows: AssignmentRow[]; classId: number; roster: ClassRoster | null }) {
  const today = utcDay();
  const teaching = Boolean(roster);
  const options = teaching ? assignmentOptions() : null;
  return (
    <section aria-labelledby="class-assignments" className="space-y-block">
      <h2 id="class-assignments" className="text-title">
        Work set for the class
      </h2>
      {options ? (
        <ClassAssignmentForm
          classId={classId}
          kinds={ASSIGNMENT_KINDS.map((kind) => ({ value: kind, label: ASSIGNMENT_KIND_LABELS[kind] }))}
          targets={options}
          noteMax={ASSIGNMENT_NOTE_MAX}
        />
      ) : null}
      {rows.length ? (
        <ul className="divide-y divide-border-subtle" data-testid="list-class-assignments">
          {rows.map((row) => (
            <AssignmentItem key={row.assignment.id} row={row} classId={classId} members={roster?.members.length ?? 0} teaching={teaching} today={today} />
          ))}
        </ul>
      ) : (
        <p className="text-base text-muted-foreground">
          {teaching ? "Nothing set yet. Pick a lesson, quiz, exam or Lab above." : "Your teacher has not set any work yet."}
        </p>
      )}
    </section>
  );
}

/** The optional class board (migration 0049): season XP with short names, inside the class only. */
function ClassBoard({ board, classId, teaching }: { board: ClassBoardRow[] | null; classId: number; teaching: boolean }) {
  if (!board && !teaching) return null;
  const season = currentSeason();
  return (
    <section aria-labelledby="class-board" className="space-y-block">
      <h2 id="class-board" className="text-title">
        Class board
      </h2>
      {teaching ? (
        <form action={setClassBoardAction} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="classId" value={classId} />
          <input type="hidden" name="enabled" value={board ? "0" : "1"} />
          <p className="text-base text-muted-foreground">
            {board
              ? "The board is on. Learners in this class see it here, and nobody else does."
              : "Off. Turn it on to show this season's XP for the class, with short names, only on this page."}
          </p>
          <Button type="submit" size="sm" variant="outline" data-testid="button-toggle-class-board">
            {board ? "Turn off" : "Turn on"}
          </Button>
        </form>
      ) : null}
      {board ? (
        board.length ? (
          <>
            <p className="text-sm text-muted-foreground">{seasonLabel(season)}. Learners who hide themselves from the leaderboards are not shown.</p>
            <ol className="divide-y divide-border-subtle" data-testid="list-class-board">
              {board.map((row, index) => (
                <li key={row.userId} className="flex items-baseline justify-between gap-3 py-2">
                  <span className="min-w-0 text-base">
                    <span className="tabular-nums text-muted-foreground">{index + 1}. </span>
                    {publicName(row.name)}
                  </span>
                  <span className="text-sm tabular-nums text-muted-foreground">{row.xp} XP</span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="text-base text-muted-foreground">Nobody in the class is on the board yet.</p>
        )
      ) : null}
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
  const assignments = (await listClassAssignments(user.id, classId)) ?? [];
  const rows = await assignmentRows(user.id, classId, assignments, roster);
  const [comments, board] = await Promise.all([shareCommentsFor(user.id, classId), classBoard(user.id, classId, currentSeason().id)]);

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
      >
        {roster ? <GuideLink id="teach-class" label="How teaching a class works" /> : <GuideLink id="share-with-class" label="How sharing with a class works" />}
      </PageHero>

      <ClassAssignments rows={rows} classId={space.id} roster={roster} />

      <ClassBoard board={board} classId={space.id} teaching={space.teaching} />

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
              <SharedFileRow
                key={file.id}
                file={file}
                classId={space.id}
                canRemove={canRemove(file.sharedBy)}
                comment={
                  <ShareComment
                    file={file}
                    classId={space.id}
                    comment={comments.get(file.id)}
                    canComment={space.teaching && file.sharedBy !== user.id}
                    isSharer={file.sharedBy === user.id}
                  />
                }
              />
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
