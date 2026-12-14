"use server";

import { revalidatePath } from "next/cache";
import {
  createClass,
  deleteClass,
  joinClass,
  leaveClass,
  normalizeClassCode,
  normalizeClassName,
  removeClassMember,
  renewClassCode,
  MAX_CLASS_MEMBERS,
  MAX_LEARNER_CLASSES,
  MAX_TEACHER_CLASSES,
  CLASS_NAME_MAX,
  MAX_CLASS_NOTE_SHARES,
  shareNoteWithClass,
  unshareFromClass,
  addClassAssignment,
  removeClassAssignment,
  isAssignmentKind,
  ASSIGNMENT_NOTE_MAX,
  MAX_CLASS_ASSIGNMENTS,
  SHARE_COMMENT_MAX,
  setClassBoard,
  setShareComment,
} from "@/db/queries/classes";
import { assignmentTarget } from "@/lib/class-assignment-targets";
import { enforceRateLimit } from "@/lib/rate-limit";
import { currentUser } from "@/lib/session";

/** What a class form shows after it is sent: a message, and whether it worked. */
export type ClassFormState = { ok: boolean; message: string };

const BUSY = "Too many class changes in the last hour. Try again later.";
const SIGN_IN = "Sign in to use classes.";
const FAILED = "That did not save. Try again.";

const classId = (value: FormDataEntryValue | null) => {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

/** Creates a class for the signed-in learner, who becomes its teacher. */
export async function createClassAction(_previous: ClassFormState | null, form: FormData): Promise<ClassFormState> {
  const user = await currentUser();
  if (!user) return { ok: false, message: SIGN_IN };
  const name = normalizeClassName(String(form.get("name") ?? ""));
  if (!name) return { ok: false, message: `Give the class a name of 1 to ${CLASS_NAME_MAX} characters.` };
  if (!await enforceRateLimit("classes", String(user.id))) return { ok: false, message: BUSY };
  try {
    const result = await createClass(user.id, name);
    if (!result.ok) return { ok: false, message: `You can have up to ${MAX_TEACHER_CLASSES} classes. Delete one to make another.` };
    revalidatePath("/classes");
    return { ok: true, message: `Class created. Its code is ${result.code}.` };
  } catch {
    console.warn(JSON.stringify({ event: "class_create_failed" }));
    return { ok: false, message: FAILED };
  }
}

/** Joins the class with the typed code. */
export async function joinClassAction(_previous: ClassFormState | null, form: FormData): Promise<ClassFormState> {
  const user = await currentUser();
  if (!user) return { ok: false, message: SIGN_IN };
  const code = normalizeClassCode(String(form.get("code") ?? ""));
  if (!code) return { ok: false, message: "A class code has 8 letters and numbers." };
  if (!await enforceRateLimit("classes", String(user.id))) return { ok: false, message: BUSY };
  try {
    const result = await joinClass(user.id, code);
    if (result.ok) {
      revalidatePath("/classes");
      return { ok: true, message: result.already ? `You are already in ${result.name}.` : `You joined ${result.name}.` };
    }
    const messages = {
      not_found: "No class has that code. Check it with your teacher.",
      own: "This is your own class.",
      class_full: `That class is full: a class holds up to ${MAX_CLASS_MEMBERS} learners.`,
      learner_limit: `You can be in up to ${MAX_LEARNER_CLASSES} classes. Leave one to join another.`,
    } as const;
    return { ok: false, message: messages[result.error] };
  } catch {
    console.warn(JSON.stringify({ event: "class_join_failed" }));
    return { ok: false, message: FAILED };
  }
}

/** Leaves a class the signed-in learner is a member of. */
export async function leaveClassAction(form: FormData): Promise<void> {
  const user = await currentUser();
  const id = classId(form.get("classId"));
  if (!user || !id || !await enforceRateLimit("classes", String(user.id))) return;
  await leaveClass(user.id, id);
  revalidatePath("/classes");
}

/** Removes a member from one of the signed-in teacher's classes. */
export async function removeClassMemberAction(form: FormData): Promise<void> {
  const user = await currentUser();
  const id = classId(form.get("classId"));
  const memberId = classId(form.get("memberId"));
  if (!user || !id || !memberId || !await enforceRateLimit("classes", String(user.id))) return;
  await removeClassMember(user.id, id, memberId);
  revalidatePath(`/classes/${id}`);
}

/** Gives one of the signed-in teacher's classes a new code; the old one stops working. */
export async function renewClassCodeAction(form: FormData): Promise<void> {
  const user = await currentUser();
  const id = classId(form.get("classId"));
  if (!user || !id || !await enforceRateLimit("classes", String(user.id))) return;
  await renewClassCode(user.id, id);
  revalidatePath(`/classes/${id}`);
  revalidatePath("/classes");
}

/** Deletes one of the signed-in teacher's classes and all its memberships. */
export async function deleteClassAction(form: FormData): Promise<void> {
  const user = await currentUser();
  const id = classId(form.get("classId"));
  if (!user || !id || !await enforceRateLimit("classes", String(user.id))) return;
  await deleteClass(user.id, id);
  revalidatePath("/classes");
}

/**
 * Shares one of the signed-in person's own notes with a class they teach or
 * are in (migration 0046). Everyone in the class and its teacher can read it
 * on the class page; it always shows the latest version of the note.
 */
export async function shareNoteWithClassAction(noteId: number, targetClassId: number): Promise<ClassFormState> {
  const user = await currentUser();
  if (!user) return { ok: false, message: SIGN_IN };
  const note = classId(String(noteId));
  const id = classId(String(targetClassId));
  if (!note || !id) return { ok: false, message: "That note or class is not available." };
  if (!await enforceRateLimit("classes", String(user.id))) return { ok: false, message: BUSY };
  try {
    const result = await shareNoteWithClass(user.id, note, id);
    if (!result.ok) {
      return {
        ok: false,
        message: result.error === "full"
          ? `This class already has ${MAX_CLASS_NOTE_SHARES} shared notes. Ask the teacher to remove some first.`
          : "That note or class is not available.",
      };
    }
    revalidatePath("/notes");
    revalidatePath(`/classes/${id}`);
    return { ok: true, message: result.already ? "Already shared with this class." : "Shared with the class." };
  } catch {
    console.warn(JSON.stringify({ event: "class_note_share_failed" }));
    return { ok: false, message: FAILED };
  }
}

/** Stops sharing one of the signed-in person's notes with a class. */
export async function unshareNoteFromClassAction(noteId: number, targetClassId: number): Promise<ClassFormState> {
  const user = await currentUser();
  if (!user) return { ok: false, message: SIGN_IN };
  const note = classId(String(noteId));
  const id = classId(String(targetClassId));
  if (!note || !id) return { ok: false, message: "That note or class is not available." };
  if (!await enforceRateLimit("classes", String(user.id))) return { ok: false, message: BUSY };
  await unshareFromClass("note", user.id, note, id);
  revalidatePath("/notes");
  revalidatePath(`/classes/${id}`);
  return { ok: true, message: "No longer shared with the class." };
}

/** Removes a shared file or note from a class page: the person who shared it, or the teacher. */
export async function removeClassShareAction(form: FormData): Promise<void> {
  const user = await currentUser();
  const id = classId(form.get("classId"));
  const itemId = classId(form.get("itemId"));
  const kind = form.get("kind");
  if (!user || !id || !itemId || (kind !== "file" && kind !== "note")) return;
  if (!await enforceRateLimit("classes", String(user.id))) return;
  await unshareFromClass(kind, user.id, itemId, id);
  revalidatePath(`/classes/${id}`);
  revalidatePath(kind === "file" ? "/files" : "/notes");
}

/** A due date from a date field: YYYY-MM-DD for a real calendar day, null when empty, undefined when malformed. */
function dueDate(value: FormDataEntryValue | null): string | null | undefined {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return undefined;
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === text ? text : undefined;
}

/**
 * Sets an assignment for one of the signed-in teacher's classes (migration
 * 0047): a lesson, lesson quiz, module exam, course final or lesson Lab, with
 * an optional note and due date. The target must be in a released course.
 */
export async function addClassAssignmentAction(_previous: ClassFormState | null, form: FormData): Promise<ClassFormState> {
  const user = await currentUser();
  if (!user) return { ok: false, message: SIGN_IN };
  const id = classId(form.get("classId"));
  const kind = form.get("kind");
  const targetId = String(form.get("targetId") ?? "").trim();
  if (!id || !isAssignmentKind(kind) || !targetId || targetId.length > 120 || !assignmentTarget(kind, targetId)) {
    return { ok: false, message: "Choose what to set from the list." };
  }
  const note = String(form.get("note") ?? "").trim();
  if (note.length > ASSIGNMENT_NOTE_MAX) return { ok: false, message: `Keep the note to ${ASSIGNMENT_NOTE_MAX} characters.` };
  const dueOn = dueDate(form.get("dueOn"));
  if (dueOn === undefined) return { ok: false, message: "Pick a due date from the calendar, or leave it empty." };
  if (!await enforceRateLimit("classes", String(user.id))) return { ok: false, message: BUSY };
  try {
    const result = await addClassAssignment(user.id, id, { kind, targetId, note: note || null, dueOn });
    if (!result.ok) {
      if (result.reason === "duplicate") return { ok: false, message: "That is already set for this class." };
      if (result.reason === "full") return { ok: false, message: `A class can have up to ${MAX_CLASS_ASSIGNMENTS} assignments. Remove one first.` };
      return { ok: false, message: "Only the class teacher can set work." };
    }
    revalidatePath(`/classes/${id}`);
    return { ok: true, message: "Assignment set." };
  } catch {
    console.warn(JSON.stringify({ event: "class_assignment_add_failed" }));
    return { ok: false, message: FAILED };
  }
}

/** Removes an assignment from one of the signed-in teacher's classes. */
export async function removeClassAssignmentAction(form: FormData): Promise<void> {
  const user = await currentUser();
  const id = classId(form.get("classId"));
  const assignmentId = classId(form.get("assignmentId"));
  if (!user || !id || !assignmentId || !await enforceRateLimit("classes", String(user.id))) return;
  await removeClassAssignment(user.id, id, assignmentId);
  revalidatePath(`/classes/${id}`);
}

/**
 * The teacher's private comment on a file a learner shared with the class
 * (migration 0048). Empty text deletes it. Only that learner and the teacher
 * can read it.
 */
export async function setShareCommentAction(form: FormData): Promise<void> {
  const user = await currentUser();
  const id = classId(form.get("classId"));
  const fileId = classId(form.get("fileId"));
  const body = String(form.get("body") ?? "").trim();
  if (!user || !id || !fileId || body.length > SHARE_COMMENT_MAX) return;
  if (!await enforceRateLimit("classes", String(user.id))) return;
  await setShareComment(user.id, id, fileId, body || null);
  revalidatePath(`/classes/${id}`);
}

/** Switches the class board on or off (migration 0049); the class teacher only. */
export async function setClassBoardAction(form: FormData): Promise<void> {
  const user = await currentUser();
  const id = classId(form.get("classId"));
  const enabled = form.get("enabled") === "1";
  if (!user || !id || !await enforceRateLimit("classes", String(user.id))) return;
  await setClassBoard(user.id, id, enabled);
  revalidatePath(`/classes/${id}`);
}
