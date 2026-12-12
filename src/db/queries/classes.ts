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
};
export type ClassRoster = { id: number; name: string; code: string; members: RosterMember[] };

/**
 * One class with its members' progress, for its teacher only (null for anyone
 * else). Reads at most MAX_CLASS_MEMBERS learners' completed lessons and quiz
 * bests. Deactivated accounts are left out.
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
  const byId = new Map<number, RosterMember>(members.map((member) => [member.id, { ...member, lessons: [], quizzes: [] }]));
  for (const row of lessons) byId.get(row.userId)?.lessons.push(row.lessonId);
  for (const row of quizzes) byId.get(row.userId)?.quizzes.push({ scope: row.scope, targetId: row.targetId, best: row.best, total: row.total });
  return { ...found, members: [...byId.values()] };
}
