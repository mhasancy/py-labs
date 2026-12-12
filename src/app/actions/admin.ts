"use server";

/**
 * Admin actions. Every one of them calls `requireAdmin()` first, authorisation
 * lives next to the mutation, not in the UI that triggers it, so a hand-crafted
 * request cannot skip the check by avoiding the admin page.
 */
import { leaderboardHiddenFor } from "@/db/queries/analytics";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/scoring";
import { setUserRole, setUserActive, deleteUser, getUserById, getUserByUsername, getUserByIdentity, setUserUsername, setUserName } from "@/db/queries/users";
import { deleteFileRow, getFile, fileIsSharedWithAdmin, listFiles, liftFileQuarantine } from "@/db/queries/files";
import { deleteFileWithReconciliation } from "@/lib/storage-accounting";
import { deleteSessionsForUser } from "@/db/queries/auth";
import { logActivity } from "@/db/queries/learning";
import { approveAdminRecoveryRequest, rejectAdminRecoveryRequest } from "@/db/queries/auth";
import { setLeaderboardOverride } from "@/db/queries/admin";
import { feedbackAuthor, sendMessage, sendMessageToAll } from "@/db/queries/messages";
import { parseMessageBody, parseRecordId } from "@/lib/message-validation";
import { normalizeDisplayName } from "@/lib/names";
import {
  USERNAME_PATTERN,
  USERNAME_MIN,
  USERNAME_MAX,
  normalizeUsername,
} from "@/lib/scoring";
import { requireAdmin, requireRecentAuthentication } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";

/** Distributed burst budget shared by every admin mutation below. */
async function adminBudget(meId: number): Promise<{ ok: false; message: string } | null> {
  if (!await enforceRateLimit("admin", String(meId))) {
    return { ok: false, message: "Too many admin updates. Please try again later." };
  }
  return null;
}
import { ADMIN_APPROVAL_TTL_MS, normalizeAdminRecoveryReference, placeholderEmail } from "@/lib/recovery";

/** Admins may not lock themselves out of their own console. */
function guardSelf(
  meId: number,
  targetId: number,
  verb: string,
): string | null {
  return meId === targetId ? `You cannot ${verb} your own account.` : null;
}

export async function updateRole(
  userId: number,
  role: "learner" | "admin",
): Promise<ActionResult> {
  const me = await requireAdmin();
  await requireRecentAuthentication();
  const limited = await adminBudget(me.id);
  if (limited) return limited;
  const blocked = guardSelf(me.id, userId, "change the role of");
  if (blocked) return { ok: false, message: blocked };
  if (!await getUserById(userId))
    return { ok: false, message: "That user no longer exists." };

  await setUserRole(userId, role);
  await logActivity(me.id, "admin-role", `${userId} → ${role}`);
  revalidatePath("/admin");
  return { ok: true };
}

export async function updateActive(
  userId: number,
  active: boolean,
): Promise<ActionResult> {
  const me = await requireAdmin();
  await requireRecentAuthentication();
  const limited = await adminBudget(me.id);
  if (limited) return limited;
  const blocked = guardSelf(me.id, userId, "disable");
  if (blocked) return { ok: false, message: blocked };
  if (!await getUserById(userId))
    return { ok: false, message: "That user no longer exists." };

  await setUserActive(userId, active);
  // Disabling must take effect immediately, not at cookie expiry.
  if (!active) await deleteSessionsForUser(userId);
  await logActivity(
    me.id,
    "admin-active",
    `${userId} → ${active ? "enabled" : "disabled"}`,
  );
  revalidatePath("/admin");
  return { ok: true };
}

export async function removeUser(userId: number): Promise<ActionResult> {
  const me = await requireAdmin();
  await requireRecentAuthentication();
  const limited = await adminBudget(me.id);
  if (limited) return limited;
  const blocked = guardSelf(me.id, userId, "delete");
  if (blocked) return { ok: false, message: blocked };
  if (!await getUserById(userId))
    return { ok: false, message: "That user no longer exists." };

  // ON DELETE CASCADE clears sessions, progress, attempts, notes, saves, review
  // cards, achievements and file rows. What it cannot do is reach the bytes on
  // disk. Migration 0010 queues every object before cascades; maintenance retries deletion.
  // listFiles is bounded per call, so page through every key: missing one would
  // leak its bytes permanently.
  const orphanKeys: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await listFiles(userId, { limit: 1000, offset });
    for (const file of page) orphanKeys.push(file.storageKey);
    if (page.length < 1000) break;
  }
  await deleteUser(userId);
  await logActivity(
    me.id,
    "admin-delete",
    `${userId} (${orphanKeys.length} file${orphanKeys.length === 1 ? "" : "s"})`,
  );
  revalidatePath("/admin");
  revalidatePath("/admin/files");
  revalidatePath("/leaderboard");
  return { ok: true };
}

/**
 * Removes a stored file for good: metadata row first, then the bytes. If the
 * unlink fails the row is already gone, which is the safe ordering, an orphaned
 * blob wastes disk, an orphaned row would break every download link.
 */
export async function adminDeleteFile(fileId: number): Promise<ActionResult> {
  const me = await requireAdmin();
  await requireRecentAuthentication();
  const limited = await adminBudget(me.id);
  if (limited) return limited;
  const file = await getFile(fileId);
  if (!file || !await fileIsSharedWithAdmin(fileId)) {
    return { ok: false, message: "That file is not available to administrators." };
  }

  await deleteFileRow(file.id);
  await logActivity(me.id, "admin-file-delete", `file ${file.id} removed`);
  revalidatePath("/admin/files");
  revalidatePath(`/admin/users/${file.userId}`);
  return { ok: true };
}

/**
 * Permanently deletes any file (including quarantined/reported files),
 * purging the storage blob from R2, reconciling quotas, and removing the database row.
 */
export async function adminDeleteFileCompletely(fileId: number): Promise<ActionResult> {
  const me = await requireAdmin();
  await requireRecentAuthentication();
  const limited = await adminBudget(me.id);
  if (limited) return limited;
  const file = await getFile(fileId);
  if (!file) {
    return { ok: false, message: "File not found." };
  }

  const ok = await deleteFileWithReconciliation(file.userId, file.id);
  if (!ok) {
    return { ok: false, message: "Could not completely purge the file." };
  }

  await logActivity(me.id, "admin-file-delete-quarantined", `file ${fileId} (${file.name}) permanently purged`);
  revalidatePath("/admin/reports");
  revalidatePath("/admin/files");
  revalidatePath(`/admin/users/${file.userId}`);
  return { ok: true, message: `File "${file.name}" permanently deleted.` };
}

/**
 * Lifts quarantine from a file, restoring access and downloadability.
 */
export async function adminLiftQuarantine(fileId: number): Promise<ActionResult> {
  const me = await requireAdmin();
  await requireRecentAuthentication();
  const limited = await adminBudget(me.id);
  if (limited) return limited;
  const file = await getFile(fileId);
  if (!file) {
    return { ok: false, message: "File not found." };
  }

  await liftFileQuarantine(fileId);
  await logActivity(me.id, "admin-file-quarantine-lifted", `file ${fileId} (${file.name}) quarantine lifted`);
  revalidatePath("/admin/reports");
  revalidatePath("/admin/files");
  revalidatePath(`/admin/users/${file.userId}`);
  return { ok: true, message: `Quarantine lifted for "${file.name}". Access restored.` };
}

/**
 * Signs one learner out of every device without touching their account. Useful
 * after a shared password or a lost laptop, where banning would be too blunt.
 * Refused on self: an admin who logs themselves out mid-action loses the console.
 */
export async function revokeSessions(userId: number): Promise<ActionResult> {
  const me = await requireAdmin();
  await requireRecentAuthentication();
  const limited = await adminBudget(me.id);
  if (limited) return limited;
  const blocked = guardSelf(me.id, userId, "sign out every session for");
  if (blocked) return { ok: false, message: blocked };
  if (!await getUserById(userId))
    return { ok: false, message: "That user no longer exists." };

  await deleteSessionsForUser(userId);
  await logActivity(me.id, "admin-revoke-sessions", String(userId));
  revalidatePath("/admin");
  revalidatePath(`/admin/users/${userId}`);
  return { ok: true };
}

export type AdminRecoveryDecision =
  | { ok: true; message: string }
  | { ok: false; message: string };

/**
 * Approves one pending browser-bound request. The learner's requesting browser
 * becomes eligible to reset. The reference is not secret; it binds approval to
 * the browser of the person the administrator actually verified, because anyone
 * can file a request for a username.
 */
export async function approveRecovery(
  requestId: number,
  reference: string,
): Promise<AdminRecoveryDecision> {
  const me = await requireAdmin();
  await requireRecentAuthentication();
  const limited = await adminBudget(me.id);
  if (limited) return limited;
  const referencePrefix = normalizeAdminRecoveryReference(String(reference ?? ""));
  if (!referencePrefix) {
    return {
      ok: false,
      message: "Enter the 8-character reference code shown in the learner's browser.",
    };
  }
  const approved = await approveAdminRecoveryRequest(
    requestId,
    me.id,
    ADMIN_APPROVAL_TTL_MS,
    referencePrefix,
  );
  if (!approved) {
    return {
      ok: false,
      message: "Not approved: the request is no longer pending or the reference code does not match. Ask the learner for the code in their browser and refresh the queue.",
    };
  }
  await logActivity(me.id, "admin-recovery-approve", String(requestId));
  revalidatePath("/admin");
  revalidatePath("/admin/recovery");
  return {
    ok: true,
    message:
      "Approved for 24 hours. The learner can now reset from the browser that sent the request.",
  };
}

export async function rejectRecovery(
  requestId: number,
): Promise<AdminRecoveryDecision> {
  const me = await requireAdmin();
  await requireRecentAuthentication();
  const limited = await adminBudget(me.id);
  if (limited) return limited;
  const rejected = await rejectAdminRecoveryRequest(requestId, me.id);
  if (!rejected) {
    return {
      ok: false,
      message: "That request is no longer pending. Refresh the queue.",
    };
  }
  await logActivity(me.id, "admin-recovery-reject", String(requestId));
  revalidatePath("/admin");
  revalidatePath("/admin/recovery");
  return { ok: true, message: "Request rejected." };
}

export type UsernameAvailabilityResult = {
  ok: boolean;
  available: boolean;
  isCurrent?: boolean;
  message: string;
};

/**
 * Validates a username and checks availability in realtime for an administrator.
 */
export async function checkUsernameAvailability(
  rawUsername: string,
  currentUserId?: number,
): Promise<UsernameAvailabilityResult> {
  try {
    await requireAdmin();
  } catch {
    return {
      ok: false,
      available: false,
      message: "You must be an administrator to perform this check.",
    };
  }

  const username = normalizeUsername(rawUsername);
  if (!username || !USERNAME_PATTERN.test(username)) {
    return {
      ok: false,
      available: false,
      message:
        `Usernames are ${USERNAME_MIN}–${USERNAME_MAX} characters: lowercase letters, digits, dots, hyphens and underscores, starting with a letter.`,
    };
  }

  if (currentUserId) {
    const target = await getUserById(currentUserId);
    if (target?.username && normalizeUsername(target.username) === username) {
      return {
        ok: true,
        available: true,
        isCurrent: true,
        message: "This is the learner's current username.",
      };
    }
  }

  const existing = await getUserByUsername(username);
  if (existing && existing.id !== currentUserId) {
    return {
      ok: true,
      available: false,
      message: "That username is already taken by another user.",
    };
  }

  const userWithPlaceholder = await getUserByIdentity(placeholderEmail(username));
  if (userWithPlaceholder && userWithPlaceholder.id !== currentUserId) {
    return {
      ok: true,
      available: false,
      message: "That username is already taken.",
    };
  }

  return {
    ok: true,
    available: true,
    message: "Username is available.",
  };
}

/**
 * Updates a learner's username, keeping placeholder emails in sync and logging the change.
 */
export async function updateUserUsername(
  userId: number,
  newUsername: string,
): Promise<{ ok: boolean; message?: string; username?: string }> {
  const me = await requireAdmin();
  await requireRecentAuthentication();
  const limited = await adminBudget(me.id);
  if (limited) return limited;

  const target = await getUserById(userId);
  if (!target) {
    return { ok: false, message: "That user no longer exists." };
  }

  const normalized = normalizeUsername(newUsername);
  if (!normalized || !USERNAME_PATTERN.test(normalized)) {
    return {
      ok: false,
      message:
        `Usernames are ${USERNAME_MIN}–${USERNAME_MAX} characters: lowercase letters, digits, dots, hyphens and underscores, starting with a letter.`,
    };
  }

  if (target.username && normalizeUsername(target.username) === normalized) {
    return { ok: true, message: "Username is unchanged.", username: normalized };
  }

  const existing = await getUserByUsername(normalized);
  if (existing && existing.id !== userId) {
    return {
      ok: false,
      message: "That username is already taken by another user.",
    };
  }

  const userWithPlaceholder = await getUserByIdentity(placeholderEmail(normalized));
  if (userWithPlaceholder && userWithPlaceholder.id !== userId) {
    return {
      ok: false,
      message: "That username is already taken.",
    };
  }

  await setUserUsername(userId, normalized);
  await logActivity(
    me.id,
    "admin-username",
    `${userId} (${target.username ?? "none"}) → ${normalized}`,
  );

  revalidatePath("/admin");
  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/leaderboard");

  return {
    ok: true,
    message: `Username updated to @${normalized}.`,
    username: normalized,
  };
}

export async function toggleLeaderboardVisibility(
  userId: number,
  included: boolean,
): Promise<{ ok: boolean; message?: string; included: boolean }> {
  const me = await requireAdmin();
  await requireRecentAuthentication();
  const limited = await adminBudget(me.id);
  if (limited) return { ...limited, included };
  const target = await getUserById(userId);
  if (!target) {
    return { ok: false, message: "That user no longer exists.", included: !included };
  }

  await setLeaderboardOverride(userId, included ? 1 : 0);
  await logActivity(
    me.id,
    "admin-leaderboard-toggle",
    `${userId} (${target.name}) → ${included ? "included" : "hidden"}`,
  );

  revalidatePath("/admin");
  revalidatePath("/admin/learners");
  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/leaderboard");

  // A learner who left the board themselves stays off it (WI-22); say so.
  if (included && await leaderboardHiddenFor(userId)) {
    return { ok: true, message: `${target.name} has turned off "Show me on the leaderboard", so they stay off the board.`, included: false };
  }

  return {
    ok: true,
    message: included
      ? `${target.name} is now enabled for the leaderboard.`
      : `${target.name} is now hidden from the leaderboard.`,
    included,
  };
}

/**
 * Allows an administrator to set a learner's full name (first name and last name).
 */
export async function adminUpdateUserName(
  userId: number,
  firstName: string,
  lastName: string,
): Promise<{ ok: boolean; message: string; name?: string }> {
  const me = await requireAdmin();
  await requireRecentAuthentication();
  const limited = await adminBudget(me.id);
  if (limited) return limited;
  const target = await getUserById(userId);
  if (!target) {
    return { ok: false, message: "That user no longer exists." };
  }

  const cleanFirst = normalizeDisplayName(firstName);
  const cleanLast = normalizeDisplayName(lastName);
  const fullName = cleanLast ? `${cleanFirst} ${cleanLast}` : cleanFirst;

  if (!fullName || fullName.length < 2 || fullName.length > 80) {
    return {
      ok: false,
      message: "Please enter a valid full name between 2 and 80 characters.",
    };
  }

  await setUserName(userId, fullName);
  await logActivity(
    me.id,
    "admin-name-update",
    `${userId} (${target.name}) → ${fullName}`,
  );

  revalidatePath("/admin");
  revalidatePath("/admin/learners");
  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/leaderboard");

  return {
    ok: true,
    message: `Name updated to "${fullName}".`,
    name: fullName,
  };
}

/**
 * Replies to a learner's feedback with a one-time message (migration 0037). It
 * is shown once, in a dialog on their next page load; there is no inbox. The
 * feedback must still exist and still belong to an active learner.
 */
export async function adminReplyToFeedback(formData: FormData): Promise<ActionResult> {
  const me = await requireAdmin();
  await requireRecentAuthentication("/admin/feedback");
  const limited = await adminBudget(me.id);
  if (limited) return limited;
  if (!(formData instanceof FormData)) return { ok: false, message: "The reply could not be read. Please try again." };
  const feedbackId = parseRecordId(formData.get("feedbackId"));
  const body = parseMessageBody(formData.get("body"));
  if (!feedbackId) return { ok: false, message: "That feedback no longer exists." };
  if (!body) return { ok: false, message: "Write a reply of 1 to 2,000 characters, as plain text." };
  const userId = await feedbackAuthor(feedbackId);
  if (!userId) return { ok: false, message: "This feedback has no learner to reply to: it was sent signed out, or the account was deleted." };
  if (!await sendMessage({ userId, body, feedbackId })) return { ok: false, message: "That learner's account is no longer active." };
  await logActivity(me.id, "admin-feedback-reply", String(feedbackId));
  revalidatePath("/admin/feedback");
  return { ok: true, message: "Reply sent. The learner sees it once, on their next page." };
}

/**
 * Sends a one-time message (migration 0037) to every active learner or to one
 * learner by username, the same message a feedback reply sends: shown once, in
 * a dialog on the learner's next page load. No bell, inbox or page.
 */
export async function adminSendMessage(formData: FormData): Promise<ActionResult> {
  const me = await requireAdmin();
  await requireRecentAuthentication("/admin/notifications");
  const limited = await adminBudget(me.id);
  if (limited) return limited;
  if (!(formData instanceof FormData)) return { ok: false, message: "The message could not be read. Please try again." };
  const body = parseMessageBody(formData.get("body"));
  if (!body) return { ok: false, message: "Write a message of 1 to 2,000 characters, as plain text." };
  if (formData.get("audience") === "one") {
    const username = formData.get("username");
    const target = typeof username === "string" && username.trim() ? await getUserByUsername(username.trim().replace(/^@/, "")) : undefined;
    if (!target) return { ok: false, message: "No learner has that username." };
    if (!await sendMessage({ userId: target.id, body })) return { ok: false, message: "That learner's account is not active." };
    await logActivity(me.id, "admin-message-one", String(target.id));
    return { ok: true, message: `Sent to @${target.username}. They see it once, on their next page.` };
  }
  const count = await sendMessageToAll(body);
  await logActivity(me.id, "admin-message-all", String(count));
  return { ok: true, message: `Sent to ${count} ${count === 1 ? "learner" : "learners"}. Each sees it once, on their next page.` };
}
