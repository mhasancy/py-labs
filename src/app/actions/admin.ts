"use server";

/**
 * Admin actions. Every one of them calls `requireAdmin()` first — authorisation
 * lives next to the mutation, not in the UI that triggers it, so a hand-crafted
 * request cannot skip the check by avoiding the admin page.
 */
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/scoring";
import {
  setUserRole,
  setUserActive,
  deleteUser,
  deleteFileRow,
  deleteSessionsForUser,
  getFile,
  fileIsSharedWithAdmin,
  logActivity,
  getUserById,
  listFiles,
  approveAdminRecoveryRequest,
  rejectAdminRecoveryRequest,
} from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { deleteObject } from "@/lib/storage";
import { ADMIN_APPROVAL_TTL_MS } from "@/lib/recovery";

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
  const blocked = guardSelf(me.id, userId, "delete");
  if (blocked) return { ok: false, message: blocked };
  if (!await getUserById(userId))
    return { ok: false, message: "That user no longer exists." };

  // ON DELETE CASCADE clears sessions, progress, attempts, notes, saves, review
  // cards, achievements and file rows. What it cannot do is reach the bytes on
  // disk, so those are collected before the row disappears and removed after.
  const orphanKeys = (await listFiles(userId)).map((file) => file.storageKey);
  await deleteUser(userId);
  await Promise.all(orphanKeys.map((key) => deleteObject(key)));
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
 * unlink fails the row is already gone, which is the safe ordering — an orphaned
 * blob wastes disk, an orphaned row would break every download link.
 */
export async function adminDeleteFile(fileId: number): Promise<ActionResult> {
  const me = await requireAdmin();
  const file = await getFile(fileId);
  if (!file || !await fileIsSharedWithAdmin(fileId)) {
    return { ok: false, message: "That file is not available to administrators." };
  }

  await deleteFileRow(file.id);
  await deleteObject(file.storageKey);
  await logActivity(me.id, "admin-file-delete", `${file.name} (user ${file.userId})`);
  revalidatePath("/admin/files");
  revalidatePath(`/admin/users/${file.userId}`);
  return { ok: true };
}

/**
 * Signs one learner out of every device without touching their account. Useful
 * after a shared password or a lost laptop, where banning would be too blunt.
 * Refused on self: an admin who logs themselves out mid-action loses the console.
 */
export async function revokeSessions(userId: number): Promise<ActionResult> {
  const me = await requireAdmin();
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
 * becomes eligible to reset; the administrator never handles a secret code.
 */
export async function approveRecovery(
  requestId: number,
): Promise<AdminRecoveryDecision> {
  const me = await requireAdmin();
  const approved = await approveAdminRecoveryRequest(
    requestId,
    me.id,
    ADMIN_APPROVAL_TTL_MS,
  );
  if (!approved) {
    return {
      ok: false,
      message: "That request is no longer pending. Refresh the queue.",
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
