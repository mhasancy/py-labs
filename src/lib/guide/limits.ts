/**
 * Server-side numbers for the guide's feature list (src/lib/guide/entries.ts).
 * Each value is read from the constant the app itself enforces, so the guide
 * changes when a limit changes. The guide page passes this object to the client.
 */
import "server-only";
import {
  ASSIGNMENT_NOTE_MAX,
  CLASS_NAME_MAX,
  MAX_CLASS_ASSIGNMENTS,
  SHARE_COMMENT_MAX,
  MAX_CLASS_FILE_SHARES,
  MAX_CLASS_MEMBERS,
  MAX_CLASS_NOTE_SHARES,
  MAX_LEARNER_CLASSES,
  MAX_TEACHER_CLASSES,
} from "@/db/queries/classes";
import { MAX_TOTAL_BYTES, MAX_UPLOADS_PER_USER_PER_HOUR } from "@/lib/storage";
import type { GuideLimits } from "./entries";

export function guideLimits(): GuideLimits {
  return {
    storageMb: Math.round(MAX_TOTAL_BYTES / (1024 * 1024)),
    uploadsPerHour: MAX_UPLOADS_PER_USER_PER_HOUR,
    classesTaught: MAX_TEACHER_CLASSES,
    classesJoined: MAX_LEARNER_CLASSES,
    classMembers: MAX_CLASS_MEMBERS,
    classNameMax: CLASS_NAME_MAX,
    classFileShares: MAX_CLASS_FILE_SHARES,
    classNoteShares: MAX_CLASS_NOTE_SHARES,
    classAssignments: MAX_CLASS_ASSIGNMENTS,
    assignmentNoteMax: ASSIGNMENT_NOTE_MAX,
    shareCommentMax: SHARE_COMMENT_MAX,
  };
}
