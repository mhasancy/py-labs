/**
 * Server-only class codes for teachers (WI-9b, migration 0045). Any signed-in
 * learner can create a class; others join it with its code, and the teacher
 * sees each member's name, username, completed lessons and quiz bests.
 * Primary only: membership decides who may see a learner's progress, so it is
 * never read from a replica.
 */
import "server-only";
import { rawAll, rawGet, rawRun } from "@/db/client";
import { now } from "./shared";

/** Classes one teacher may own at a time. */
export const MAX_TEACHER_CLASSES = 10;
/** Members one class may hold; also bounds the rows a roster reads. */
export const MAX_CLASS_MEMBERS = 60;
/** Classes one learner may be a member of at a time. */
export const MAX_LEARNER_CLASSES = 10;
export const CLASS_NAME_MAX = 80;
export const CLASS_CODE_LENGTH = 8;
/** No 0/O, 1/I/L: a code read aloud or copied from a board stays unambiguous. */
export const CLASS_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** A random class code, uniform over the alphabet (rejection sampling). */
export function newClassCode(): string {
  const limit = 256 - (256 % CLASS_CODE_ALPHABET.length);
  let code = "";
  while (code.length < CLASS_CODE_LENGTH) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    for (const byte of bytes) {
      if (byte < limit && code.length < CLASS_CODE_LENGTH) code += CLASS_CODE_ALPHABET[byte % CLASS_CODE_ALPHABET.length];
    }
  }
  return code;
}

/** Upper-cases a typed code and drops spaces and dashes; null when it cannot be a code. */
export function normalizeClassCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== CLASS_CODE_LENGTH) return null;
  for (const char of code) if (!CLASS_CODE_ALPHABET.includes(char)) return null;
  return code;
}

/** Trims and collapses spaces; null when empty or too long. */
export function normalizeClassName(input: string): string | null {
  const name = input.replace(/\s+/g, " ").trim();
  return name && name.length <= CLASS_NAME_MAX ? name : null;
}

const isCodeClash = (error: unknown) => String((error as Error)?.message ?? error).includes("UNIQUE");

export type CreateClassResult = { ok: true; id: number; code: string } | { ok: false; error: "limit" };

/** Creates a class with a fresh code, unless the teacher already owns the most allowed. */
export async function createClass(teacherId: number, name: string): Promise<CreateClassResult> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const code = newClassCode();
    try {
      const row = await rawGet<{ id: number }>(
        `INSERT INTO classes (teacher_id, name, code, created_at)
         SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM classes WHERE teacher_id = ?) < ?
         RETURNING id`,
        teacherId, name, code, now(), teacherId, MAX_TEACHER_CLASSES,
      );
      if (!row) return { ok: false, error: "limit" };
      return { ok: true, id: row.id, code };
    } catch (error) {
      if (!isCodeClash(error)) throw error;
    }
  }
  throw new Error("class code clash");
}

/** Gives a class a new code so the old one stops working; members stay. */
export async function renewClassCode(teacherId: number, classId: number): Promise<string | null> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const code = newClassCode();
    try {
      const changed = await rawRun("UPDATE classes SET code = ? WHERE id = ? AND teacher_id = ?", code, classId, teacherId);
      return changed === 1 ? code : null;
    } catch (error) {
      if (!isCodeClash(error)) throw error;
    }
  }
  throw new Error("class code clash");
}

/** Deletes a teacher's class; its memberships go with it. */
export async function deleteClass(teacherId: number, classId: number): Promise<boolean> {
  return (await rawRun("DELETE FROM classes WHERE id = ? AND teacher_id = ?", classId, teacherId)) === 1;
}

export type TeacherClass = { id: number; name: string; code: string; createdAt: number; members: number };

export async function listTeacherClasses(teacherId: number): Promise<TeacherClass[]> {
  return rawAll<TeacherClass>(
    `SELECT c.id, c.name, c.code, c.created_at AS createdAt,
       (SELECT COUNT(*) FROM class_members m WHERE m.class_id = c.id) AS members
     FROM classes c WHERE c.teacher_id = ? ORDER BY c.created_at DESC, c.id DESC`,
    teacherId,
  );
}

export type JoinClassResult =
  | { ok: true; name: string; already: boolean }
  | { ok: false; error: "not_found" | "own" | "class_full" | "learner_limit" };

/** Joins the class with this code (already normalized), within the member and class limits. */
export async function joinClass(userId: number, code: string): Promise<JoinClassResult> {
  const found = await rawGet<{ id: number; name: string; teacherId: number }>(
    "SELECT id, name, teacher_id AS teacherId FROM classes WHERE code = ?",
    code,
  );
  if (!found) return { ok: false, error: "not_found" };
  if (found.teacherId === userId) return { ok: false, error: "own" };
  const counts = await rawGet<{ member: number; classSize: number; learnerClasses: number }>(
    `SELECT
       EXISTS (SELECT 1 FROM class_members WHERE class_id = ? AND user_id = ?) AS member,
       (SELECT COUNT(*) FROM class_members WHERE class_id = ?) AS classSize,
       (SELECT COUNT(*) FROM class_members WHERE user_id = ?) AS learnerClasses`,
    found.id, userId, found.id, userId,
  );
  if (counts?.member) return { ok: true, name: found.name, already: true };
  if ((counts?.learnerClasses ?? 0) >= MAX_LEARNER_CLASSES) return { ok: false, error: "learner_limit" };
  // The counts are checked again in the insert, so two joins at once cannot pass a limit.
  const joined = await rawGet<{ classId: number }>(
    `INSERT INTO class_members (class_id, user_id, joined_at)
     SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM class_members WHERE class_id = ?) < ?
       AND (SELECT COUNT(*) FROM class_members WHERE user_id = ?) < ?
       AND NOT EXISTS (SELECT 1 FROM class_members WHERE class_id = ? AND user_id = ?)
     RETURNING class_id AS classId`,
    found.id, userId, now(), found.id, MAX_CLASS_MEMBERS, userId, MAX_LEARNER_CLASSES, found.id, userId,
  );
  if (joined) return { ok: true, name: found.name, already: false };
  // Another request changed a count between the two reads: say which limit stopped this one.
  const after = await rawGet<{ member: number; learnerClasses: number }>(
    `SELECT EXISTS (SELECT 1 FROM class_members WHERE class_id = ? AND user_id = ?) AS member,
       (SELECT COUNT(*) FROM class_members WHERE user_id = ?) AS learnerClasses`,
    found.id, userId, userId,
  );
  if (after?.member) return { ok: true, name: found.name, already: true };
  if ((after?.learnerClasses ?? 0) >= MAX_LEARNER_CLASSES) return { ok: false, error: "learner_limit" };
  return { ok: false, error: "class_full" };
}

/** A learner leaves a class. */
export async function leaveClass(userId: number, classId: number): Promise<boolean> {
  return (await rawRun("DELETE FROM class_members WHERE class_id = ? AND user_id = ?", classId, userId)) === 1;
}

/** A teacher removes a member from one of their classes. */
export async function removeClassMember(teacherId: number, classId: number, memberId: number): Promise<boolean> {
  const removed = await rawRun(
    `DELETE FROM class_members WHERE class_id = ? AND user_id = ?
       AND EXISTS (SELECT 1 FROM classes WHERE id = ? AND teacher_id = ?)`,
    classId, memberId, classId, teacherId,
  );
  return removed === 1;
}

export type LearnerClass = { id: number; name: string; teacherName: string; joinedAt: number };

export async function listLearnerClasses(userId: number): Promise<LearnerClass[]> {
  return rawAll<LearnerClass>(
    `SELECT c.id, c.name, u.name AS teacherName, m.joined_at AS joinedAt
     FROM class_members m JOIN classes c ON c.id = m.class_id JOIN users u ON u.id = c.teacher_id
     WHERE m.user_id = ? ORDER BY m.joined_at DESC`,
    userId,
  );
}

export type RosterMember = {
  id: number;
  name: string;
  username: string | null;
  joinedAt: number;
  lessons: string[];
  quizzes: { scope: string; targetId: string; best: number; total: number }[];
  /** Lab tasks this learner solved, and tasks whose answer they chose to show. */
  lab: { solved: number; revealed: number };
};
export type ClassRoster = { id: number; name: string; code: string; members: RosterMember[] };

/**
 * One class with its members' progress, for its teacher only (null for anyone
 * else). Reads at most MAX_CLASS_MEMBERS learners' completed lessons, quiz
 * bests and Lab practice totals (one grouped row per learner, on the
 * exercise_records_user_idx index). Deactivated accounts are left out.
 */
export async function classRoster(teacherId: number, classId: number): Promise<ClassRoster | null> {
  const found = await rawGet<{ id: number; name: string; code: string }>(
    "SELECT id, name, code FROM classes WHERE id = ? AND teacher_id = ?",
    classId, teacherId,
  );
  if (!found) return null;
  const members = await rawAll<{ id: number; name: string; username: string | null; joinedAt: number }>(
    `SELECT u.id, u.name, u.username, m.joined_at AS joinedAt
     FROM class_members m JOIN users u ON u.id = m.user_id
     WHERE m.class_id = ? AND u.active = 1 ORDER BY lower(u.name), u.id`,
    classId,
  );
  const lessons = await rawAll<{ userId: number; lessonId: string }>(
    `SELECT p.user_id AS userId, p.lesson_id AS lessonId
     FROM class_members m JOIN lesson_progress p ON p.user_id = m.user_id
     WHERE m.class_id = ? AND p.completed = 1`,
    classId,
  );
  const quizzes = await rawAll<{ userId: number; scope: string; targetId: string; best: number; total: number }>(
    `SELECT q.user_id AS userId, q.scope, q.target_id AS targetId, q.best_score AS best, q.total
     FROM class_members m JOIN learning_quiz_best q ON q.user_id = m.user_id
     WHERE m.class_id = ?`,
    classId,
  );
  const labs = await rawAll<{ userId: number; solved: number; revealed: number }>(
    `SELECT r.user_id AS userId,
            SUM(CASE WHEN r.status = 'solved' THEN 1 ELSE 0 END) AS solved,
            SUM(CASE WHEN r.status = 'solution_revealed' THEN 1 ELSE 0 END) AS revealed
     FROM class_members m JOIN user_exercise_records r ON r.user_id = m.user_id
     WHERE m.class_id = ?
     GROUP BY r.user_id`,
    classId,
  );
  const byId = new Map<number, RosterMember>(
    members.map((member) => [member.id, { ...member, lessons: [], quizzes: [], lab: { solved: 0, revealed: 0 } }]),
  );
  for (const row of lessons) byId.get(row.userId)?.lessons.push(row.lessonId);
  for (const row of quizzes) byId.get(row.userId)?.quizzes.push({ scope: row.scope, targetId: row.targetId, best: row.best, total: row.total });
  for (const row of labs) {
    const member = byId.get(row.userId);
    if (member) member.lab = { solved: Number(row.solved), revealed: Number(row.revealed) };
  }
  return { ...found, members: [...byId.values()] };
}

/* -------------------------------------------------------- class shares */
// Migration 0046 (owner request 2026-12-12). The teacher, or a learner in the
// class, shares one of their own Drive files or notes with the whole class.
// Who may see a share is decided by membership, so every read is on primary.

/** Files one class may hold shares of; also bounds the rows the class page reads. */
export const MAX_CLASS_FILE_SHARES = 200;
/** Notes one class may hold shares of. */
export const MAX_CLASS_NOTE_SHARES = 200;

/** SQL that is true when user `?` teaches class `?` or is a member of it (two parameters each). */
const IN_CLASS = `(EXISTS (SELECT 1 FROM classes WHERE id = ? AND teacher_id = ?)
  OR EXISTS (SELECT 1 FROM class_members WHERE class_id = ? AND user_id = ?))`;
const inClassArgs = (classId: number, userId: number) => [classId, userId, classId, userId];

/** A class someone can share into: one they teach or one they are in. */
export type ShareTarget = { id: number; name: string; teaching: boolean };

/** Every class this person may share into, the ones they teach first. At most 20 rows (10 + 10). */
export async function listShareTargets(userId: number): Promise<ShareTarget[]> {
  const rows = await rawAll<{ id: number; name: string; teaching: number }>(
    `SELECT id, name, 1 AS teaching FROM classes WHERE teacher_id = ?
     UNION ALL
     SELECT c.id, c.name, 0 AS teaching FROM class_members m JOIN classes c ON c.id = m.class_id WHERE m.user_id = ?
     ORDER BY teaching DESC, name COLLATE NOCASE, id`,
    userId, userId,
  );
  return rows.map((row) => ({ id: row.id, name: row.name, teaching: row.teaching === 1 }));
}

export type ClassShareResult = { ok: true; already: boolean } | { ok: false; error: "not_allowed" | "full" };

async function shareWithClass(kind: "file" | "note", userId: number, itemId: number, classId: number): Promise<ClassShareResult> {
  const table = kind === "file" ? "class_file_shares" : "class_note_shares";
  const column = kind === "file" ? "file_id" : "note_id";
  const owned = kind === "file"
    ? "EXISTS (SELECT 1 FROM files WHERE id = ? AND user_id = ? AND quarantined = 0)"
    : "EXISTS (SELECT 1 FROM notes WHERE id = ? AND user_id = ?)";
  const limit = kind === "file" ? MAX_CLASS_FILE_SHARES : MAX_CLASS_NOTE_SHARES;
  const existing = await rawGet<{ one: number }>(
    `SELECT 1 AS one FROM ${table} WHERE class_id = ? AND ${column} = ? AND shared_by = ?`,
    classId, itemId, userId,
  );
  if (existing) return { ok: true, already: true };
  // Ownership, membership and the class limit are checked in the insert itself.
  const inserted = await rawGet<{ id: number }>(
    `INSERT INTO ${table} (class_id, ${column}, shared_by, created_at)
     SELECT ?, ?, ?, ? WHERE ${owned} AND ${IN_CLASS}
       AND (SELECT COUNT(*) FROM ${table} WHERE class_id = ?) < ?
     ON CONFLICT DO NOTHING
     RETURNING ${column} AS id`,
    classId, itemId, userId, now(), itemId, userId, ...inClassArgs(classId, userId), classId, limit,
  );
  if (inserted) return { ok: true, already: false };
  const after = await rawGet<{ shared: number; allowed: number }>(
    `SELECT EXISTS (SELECT 1 FROM ${table} WHERE class_id = ? AND ${column} = ? AND shared_by = ?) AS shared,
       (${owned} AND ${IN_CLASS}) AS allowed`,
    classId, itemId, userId, itemId, userId, ...inClassArgs(classId, userId),
  );
  if (after?.shared) return { ok: true, already: true };
  return { ok: false, error: after?.allowed ? "full" : "not_allowed" };
}

/** Shares one of the person's own files with a class they teach or are in. */
export function shareFileWithClass(userId: number, fileId: number, classId: number): Promise<ClassShareResult> {
  return shareWithClass("file", userId, fileId, classId);
}

/** Shares one of the person's own notes with a class they teach or are in. */
export function shareNoteWithClass(userId: number, noteId: number, classId: number): Promise<ClassShareResult> {
  return shareWithClass("note", userId, noteId, classId);
}

/** Stops a share. The person who shared it, or the class's teacher, may do this. */
export async function unshareFromClass(kind: "file" | "note", userId: number, itemId: number, classId: number): Promise<boolean> {
  const table = kind === "file" ? "class_file_shares" : "class_note_shares";
  const column = kind === "file" ? "file_id" : "note_id";
  const removed = await rawRun(
    `DELETE FROM ${table} WHERE class_id = ? AND ${column} = ?
       AND (shared_by = ? OR EXISTS (SELECT 1 FROM classes WHERE id = ? AND teacher_id = ?))`,
    classId, itemId, userId, classId, userId,
  );
  return removed === 1;
}

/** One person's own items shared into classes: which item, which class. */
export type OwnClassShare = { itemId: number; classId: number; className: string };

/** The classes each of this person's files is shared with. */
export async function listOwnClassFileShares(userId: number): Promise<OwnClassShare[]> {
  return rawAll<OwnClassShare>(
    `SELECT s.file_id AS itemId, s.class_id AS classId, c.name AS className
     FROM class_file_shares s JOIN classes c ON c.id = s.class_id
     WHERE s.shared_by = ? ORDER BY s.created_at LIMIT 1000`,
    userId,
  );
}

/** The classes each of this person's notes is shared with. */
export async function listOwnClassNoteShares(userId: number): Promise<OwnClassShare[]> {
  return rawAll<OwnClassShare>(
    `SELECT s.note_id AS itemId, s.class_id AS classId, c.name AS className
     FROM class_note_shares s JOIN classes c ON c.id = s.class_id
     WHERE s.shared_by = ? ORDER BY s.created_at LIMIT 1000`,
    userId,
  );
}

/** True when the file is shared with a class this person teaches or is in. */
export async function fileSharedWithClassOf(fileId: number, userId: number): Promise<boolean> {
  const row = await rawGet<{ one: number }>(
    `SELECT 1 AS one FROM class_file_shares s JOIN classes c ON c.id = s.class_id
     WHERE s.file_id = ? AND (c.teacher_id = ?
       OR EXISTS (SELECT 1 FROM class_members m WHERE m.class_id = s.class_id AND m.user_id = ?))
     LIMIT 1`,
    fileId, userId, userId,
  );
  return Boolean(row);
}

export type ClassSharedFile = {
  id: number; name: string; size: number; createdAt: number;
  sharedAt: number; sharedBy: number; ownerName: string; ownerUsername: string | null;
};
export type ClassSharedNote = {
  id: number; noteKey: string; body: string; updatedAt: number;
  sharedAt: number; sharedBy: number; ownerName: string; ownerUsername: string | null;
};
export type ClassSpace = {
  id: number; name: string; teacherId: number; teacherName: string; teaching: boolean;
  files: ClassSharedFile[]; notes: ClassSharedNote[];
};

/**
 * One class's shared files and notes, for its teacher and its members only
 * (null for anyone else). Quarantined files and deactivated sharers are left
 * out. Bounded by the per-class share limits.
 */
export async function classSpace(userId: number, classId: number): Promise<ClassSpace | null> {
  const found = await rawGet<{ id: number; name: string; teacherId: number; teacherName: string; member: number }>(
    `SELECT c.id, c.name, c.teacher_id AS teacherId, u.name AS teacherName,
       EXISTS (SELECT 1 FROM class_members WHERE class_id = c.id AND user_id = ?) AS member
     FROM classes c JOIN users u ON u.id = c.teacher_id WHERE c.id = ?`,
    userId, classId,
  );
  if (!found || (found.teacherId !== userId && !found.member)) return null;
  const files = await rawAll<ClassSharedFile>(
    `SELECT f.id, f.name, f.size, f.created_at AS createdAt, s.created_at AS sharedAt, s.shared_by AS sharedBy,
       u.name AS ownerName, u.username AS ownerUsername
     FROM class_file_shares s JOIN files f ON f.id = s.file_id JOIN users u ON u.id = s.shared_by
     WHERE s.class_id = ? AND f.quarantined = 0 AND u.active = 1
     ORDER BY s.created_at DESC LIMIT ?`,
    classId, MAX_CLASS_FILE_SHARES,
  );
  const notes = await rawAll<ClassSharedNote>(
    `SELECT n.id, n.lesson_id AS noteKey, n.body, n.updated_at AS updatedAt, s.created_at AS sharedAt, s.shared_by AS sharedBy,
       u.name AS ownerName, u.username AS ownerUsername
     FROM class_note_shares s JOIN notes n ON n.id = s.note_id JOIN users u ON u.id = s.shared_by
     WHERE s.class_id = ? AND u.active = 1
     ORDER BY s.created_at DESC LIMIT ?`,
    classId, MAX_CLASS_NOTE_SHARES,
  );
  return {
    id: found.id, name: found.name, teacherId: found.teacherId, teacherName: found.teacherName,
    teaching: found.teacherId === userId, files, notes,
  };
}

/* --------------------------------------------------- class assignments */
// Migration 0047 (feature showcase plan T8, 2026-12-14). A teacher points the
// class at a lesson, quiz, exam or Lab with an optional note and due date.
// Whether a learner has done it is worked out from their own progress when a
// page is shown (src/lib/class-assignment-status.ts); nothing per learner is
// stored here. Who may see a class's assignments is decided by membership, so
// every read is on primary.

/** Assignments one class may hold; also bounds the rows the class page reads. */
export const MAX_CLASS_ASSIGNMENTS = 100;
/** Longest note a teacher can add to an assignment. */
export const ASSIGNMENT_NOTE_MAX = 280;
/** How far ahead a learner's list looks for due work. */
export const ASSIGNMENT_LOOKAHEAD_DAYS = 14;
/** Most assignments one learner's list shows. */
export const LEARNER_ASSIGNMENTS_SHOWN = 20;

export const ASSIGNMENT_KINDS = ["lesson", "lesson_quiz", "module_exam", "final_exam", "lab"] as const;
export type AssignmentKind = (typeof ASSIGNMENT_KINDS)[number];
export const isAssignmentKind = (value: unknown): value is AssignmentKind =>
  typeof value === "string" && (ASSIGNMENT_KINDS as readonly string[]).includes(value);

export type ClassAssignment = {
  id: number;
  kind: AssignmentKind;
  targetId: string;
  note: string | null;
  dueOn: string | null;
  createdAt: number;
};

const ASSIGNMENT_COLUMNS = "a.id, a.kind, a.target_id AS targetId, a.note, a.due_on AS dueOn, a.created_at AS createdAt";

export type AddAssignmentResult = { ok: true; id: number } | { ok: false; reason: "not-teacher" | "full" | "duplicate" };

/**
 * Adds an assignment to a class the teacher owns, within MAX_CLASS_ASSIGNMENTS.
 * One conditional INSERT decides; when it adds nothing, one read says why.
 * The caller has already checked that the target exists in the curriculum.
 */
export async function addClassAssignment(
  teacherId: number,
  classId: number,
  input: { kind: AssignmentKind; targetId: string; note: string | null; dueOn: string | null },
): Promise<AddAssignmentResult> {
  const row = await rawGet<{ id: number }>(
    `INSERT INTO class_assignments (class_id, kind, target_id, note, due_on, created_at)
     SELECT ?, ?, ?, ?, ?, ?
     WHERE EXISTS (SELECT 1 FROM classes WHERE id = ? AND teacher_id = ?)
       AND (SELECT COUNT(*) FROM class_assignments WHERE class_id = ?) < ?
     ON CONFLICT (class_id, kind, target_id) DO NOTHING
     RETURNING id`,
    classId, input.kind, input.targetId, input.note, input.dueOn, now(),
    classId, teacherId, classId, MAX_CLASS_ASSIGNMENTS,
  );
  if (row) return { ok: true, id: row.id };
  const why = await rawGet<{ teaching: number; duplicate: number }>(
    `SELECT EXISTS (SELECT 1 FROM classes WHERE id = ? AND teacher_id = ?) AS teaching,
       EXISTS (SELECT 1 FROM class_assignments WHERE class_id = ? AND kind = ? AND target_id = ?) AS duplicate`,
    classId, teacherId, classId, input.kind, input.targetId,
  );
  if (!why?.teaching) return { ok: false, reason: "not-teacher" };
  return { ok: false, reason: why.duplicate ? "duplicate" : "full" };
}

/** Removes an assignment from a class; only that class's teacher can. */
export async function removeClassAssignment(teacherId: number, classId: number, assignmentId: number): Promise<boolean> {
  const removed = await rawRun(
    `DELETE FROM class_assignments WHERE id = ? AND class_id = ?
       AND EXISTS (SELECT 1 FROM classes WHERE id = ? AND teacher_id = ?)`,
    assignmentId, classId, classId, teacherId,
  );
  return removed === 1;
}

/** A class's assignments, soonest due first (undated last), for its teacher or a member; null for anyone else. */
export async function listClassAssignments(userId: number, classId: number): Promise<ClassAssignment[] | null> {
  const allowed = await rawGet<{ ok: number }>(`SELECT ${IN_CLASS} AS ok`, ...inClassArgs(classId, userId));
  if (!allowed?.ok) return null;
  return rawAll<ClassAssignment>(
    `SELECT ${ASSIGNMENT_COLUMNS} FROM class_assignments a WHERE a.class_id = ?
     ORDER BY a.due_on IS NULL, a.due_on, a.id LIMIT ?`,
    classId, MAX_CLASS_ASSIGNMENTS,
  );
}

export type LearnerAssignment = ClassAssignment & { classId: number; className: string };

/**
 * Assignments from the classes a learner is in that are overdue or due within
 * ASSIGNMENT_LOOKAHEAD_DAYS of `todayUtc` (YYYY-MM-DD), latest due first, at
 * most LEARNER_ASSIGNMENTS_SHOWN. Undated assignments are left out here; the
 * class page lists them.
 */
export async function assignmentsForLearner(userId: number, todayUtc: string): Promise<LearnerAssignment[]> {
  const until = new Date(Date.parse(`${todayUtc}T00:00:00Z`) + ASSIGNMENT_LOOKAHEAD_DAYS * 86_400_000).toISOString().slice(0, 10);
  return rawAll<LearnerAssignment>(
    `SELECT ${ASSIGNMENT_COLUMNS}, c.id AS classId, c.name AS className
     FROM class_members m JOIN classes c ON c.id = m.class_id JOIN class_assignments a ON a.class_id = c.id
     WHERE m.user_id = ? AND a.due_on IS NOT NULL AND a.due_on <= ?
     ORDER BY a.due_on DESC, a.id DESC LIMIT ?`,
    userId, until, LEARNER_ASSIGNMENTS_SHOWN,
  );
}

/**
 * For the class teacher only (null otherwise): the solved Lab task ids of each
 * active member, limited to `taskIds`. Used for Lab assignments in the teacher
 * table. IN lists are split so no statement binds more than 100 parameters.
 */
export async function solvedLabTasks(teacherId: number, classId: number, taskIds: readonly string[]): Promise<Map<number, Set<string>> | null> {
  const owns = await rawGet<{ id: number }>("SELECT id FROM classes WHERE id = ? AND teacher_id = ?", classId, teacherId);
  if (!owns) return null;
  const solved = new Map<number, Set<string>>();
  const unique = [...new Set(taskIds)];
  for (let start = 0; start < unique.length; start += 90) {
    const chunk = unique.slice(start, start + 90);
    const rows = await rawAll<{ userId: number; exerciseId: string }>(
      `SELECT r.user_id AS userId, r.exercise_id AS exerciseId
       FROM class_members m JOIN user_exercise_records r ON r.user_id = m.user_id
       WHERE m.class_id = ? AND r.status = 'solved' AND r.exercise_id IN (${chunk.map(() => "?").join(",")})`,
      classId, ...chunk,
    );
    for (const row of rows) {
      const set = solved.get(row.userId) ?? new Set<string>();
      set.add(row.exerciseId);
      solved.set(row.userId, set);
    }
  }
  return solved;
}

/* ------------------------------------------ teacher comments on shares */
// Migration 0048 (plan T9, owner answer Q8). One private comment per shared
// file, written by the class teacher on a file a learner shared. Only the
// teacher and that learner can read it; it goes with the share.

/** Longest teacher comment on a shared file. */
export const SHARE_COMMENT_MAX = 1000;

/**
 * Sets (or, with null, deletes) the teacher's comment on a file a learner
 * shared with the class. Only the class teacher can, and never on their own
 * share. True when a row was written or removed.
 */
export async function setShareComment(teacherId: number, classId: number, fileId: number, body: string | null): Promise<boolean> {
  if (body === null) {
    const removed = await rawRun(
      `DELETE FROM class_share_comments WHERE class_id = ? AND file_id = ?
         AND EXISTS (SELECT 1 FROM classes WHERE id = ? AND teacher_id = ?)`,
      classId, fileId, classId, teacherId,
    );
    return removed === 1;
  }
  const written = await rawGet<{ fileId: number }>(
    `INSERT INTO class_share_comments (class_id, file_id, body, updated_at)
     SELECT ?, ?, ?, ?
     WHERE EXISTS (SELECT 1 FROM classes WHERE id = ? AND teacher_id = ?)
       AND EXISTS (SELECT 1 FROM class_file_shares WHERE class_id = ? AND file_id = ? AND shared_by <> ?)
     ON CONFLICT (class_id, file_id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at
     RETURNING file_id AS fileId`,
    classId, fileId, body, now(), classId, teacherId, classId, fileId, teacherId,
  );
  return Boolean(written);
}

/**
 * Teacher comments in a class, by file id: every comment for the teacher, and
 * for a learner only the comments on files they shared. Empty for anyone else.
 */
export async function shareCommentsFor(userId: number, classId: number): Promise<Map<number, string>> {
  const rows = await rawAll<{ fileId: number; body: string }>(
    `SELECT k.file_id AS fileId, k.body
     FROM class_share_comments k JOIN class_file_shares s ON s.class_id = k.class_id AND s.file_id = k.file_id
     JOIN classes c ON c.id = k.class_id
     WHERE k.class_id = ? AND (c.teacher_id = ? OR s.shared_by = ?)
     LIMIT ?`,
    classId, userId, userId, MAX_CLASS_FILE_SHARES,
  );
  return new Map(rows.map((row) => [row.fileId, row.body]));
}

/* ------------------------------------------------------ class board */
// Migration 0049 (plan T10, owner answer Q6). Off by default. Season XP of the
// class's eligible members (active and on the leaderboards), with short names,
// shown only inside the class. Read on primary, never stored, no rank kept.

export type ClassBoardRow = { userId: number; name: string; xp: number };

/** Switches a class's board on or off; only the class teacher can. */
export async function setClassBoard(teacherId: number, classId: number, enabled: boolean): Promise<boolean> {
  return (await rawRun("UPDATE classes SET board_enabled = ? WHERE id = ? AND teacher_id = ?", enabled ? 1 : 0, classId, teacherId)) === 1;
}

/**
 * The class board for one season, for the teacher or a member while it is on
 * (null otherwise). Eligible members only, ordered like the season boards: XP,
 * then lessons completed, then earliest to reach it, then user id. Names are
 * the full stored names; the page shortens them with publicName.
 */
export async function classBoard(userId: number, classId: number, seasonId: string): Promise<ClassBoardRow[] | null> {
  const on = await rawGet<{ ok: number }>(
    `SELECT (EXISTS (SELECT 1 FROM classes WHERE id = ? AND board_enabled = 1) AND ${IN_CLASS}) AS ok`,
    classId, ...inClassArgs(classId, userId),
  );
  if (!on?.ok) return null;
  return rawAll<ClassBoardRow>(
    `SELECT u.user_id AS userId, u.name, COALESCE(s.xp, 0) AS xp
     FROM class_members m JOIN user_learning_stats u ON u.user_id = m.user_id
     LEFT JOIN user_season_xp s ON s.user_id = m.user_id AND s.season_id = ?
     WHERE m.class_id = ? AND u.eligible = 1
     ORDER BY COALESCE(s.xp, 0) DESC, COALESCE(s.lessons_completed, 0) DESC, COALESCE(s.reached_at, 9e18), u.user_id
     LIMIT ?`,
    seasonId, classId, MAX_CLASS_MEMBERS,
  );
}

/** Whether this user is in a class or teaches one: two indexed existence reads, display only. */
export async function userInAnyClass(userId: number): Promise<boolean> {
  const row = await rawGet(
    `SELECT (EXISTS (SELECT 1 FROM class_members WHERE user_id = ?) OR EXISTS (SELECT 1 FROM classes WHERE teacher_id = ?)) AS found`,
    userId,
    userId,
  ) as { found: number } | undefined;
  return Boolean(row?.found);
}
