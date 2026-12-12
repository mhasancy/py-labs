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
} from "@/db/queries/classes";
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
