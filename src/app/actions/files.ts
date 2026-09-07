"use server";

import { revalidatePath } from "next/cache";
import {
  deleteFileRow,
  getUserByUsername,
  getFile,
  globalStorageStatus,
  insertFile,
  recentUserUploadsCount,
  recordStorageOperation,
  revokeFileShare,
  renameFile,
  shareFileWithAdmin,
  shareFileWithUser,
  storageUsed,
} from "@/lib/queries";
import { requireUser } from "@/lib/session";
import { normalizeUsername, USERNAME_PATTERN } from "@/lib/scoring";
import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_BYTES,
  MAX_TOTAL_BYTES,
  MAX_UPLOADS_PER_USER_PER_HOUR,
  deleteObject,
  describeExtension,
  formatBytes,
  putObject,
  sanitizeName,
} from "@/lib/storage";

type ActionResult = { ok: boolean; message?: string };

/**
 * Accepts one upload.
 *
 * Validation order matters and is deliberate: identity, then declared size, then
 * extension, then rate limit, then global safety capacity limit, then personal quota,
 * and only then are the bytes read into memory. A refused upload costs minimal resources.
 */
export async function uploadFile(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const entry = formData.get("file");

  if (!(entry instanceof File) || entry.size === 0) {
    return { ok: false, message: "Choose a file to upload." };
  }
  if (entry.size > MAX_FILE_BYTES) {
    return {
      ok: false,
      message: `That file is ${formatBytes(entry.size)}. The limit is ${formatBytes(MAX_FILE_BYTES)} per file.`,
    };
  }

  const name = sanitizeName(entry.name);
  const described = describeExtension(name);
  if (!described) {
    return {
      ok: false,
      message: `That file type is not accepted. Allowed: ${ALLOWED_EXTENSIONS.join(" ")}`,
    };
  }

  // Anti-spam upload rate limit (max 30 uploads per user per hour to protect Class A operations)
  const recentCount = await recentUserUploadsCount(user.id, 60 * 60 * 1000);
  if (recentCount >= MAX_UPLOADS_PER_USER_PER_HOUR) {
    return {
      ok: false,
      message: `Upload rate limit reached (max ${MAX_UPLOADS_PER_USER_PER_HOUR} uploads per hour). Please wait before uploading more files.`,
    };
  }

  // Global safety ceiling check: dual active/monthly cap (9.8 GB) & Class A operation limit
  const globalStatus = await globalStorageStatus(entry.size);
  if (globalStatus.wouldExceed || globalStatus.isExceeded) {
    return {
      ok: false,
      message:
        globalStatus.pauseReason ??
        `Data Volume Lifetime Limit (${globalStatus.maxLabel}) has been reached. All uploads from users and admins are blocked to protect storage capacity.`,
    };
  }

  const used = await storageUsed(user.id);
  if (used + entry.size > MAX_TOTAL_BYTES) {
    return {
      ok: false,
      message: `Not enough space. You have ${formatBytes(MAX_TOTAL_BYTES - used)} left of ${formatBytes(MAX_TOTAL_BYTES)}.`,
    };
  }

  const bytes = Buffer.from(await entry.arrayBuffer());
  if (
    bytes.byteLength > MAX_FILE_BYTES ||
    used + bytes.byteLength > MAX_TOTAL_BYTES
  ) {
    return { ok: false, message: "That file is larger than it reported." };
  }

  const storageKey = await putObject(bytes, described.mime);
  const created = await insertFile({
    userId: user.id,
    name,
    // The browser's Content-Type is a hint, not evidence. The extension decided
    // the type on the way in, so it decides what is served on the way out too.
    mimeType: described.mime,
    size: bytes.byteLength,
    storageKey,
    kind: described.kind,
  });
  await recordStorageOperation({
    userId: user.id,
    operation: "upload",
    bytes: bytes.byteLength,
    fileId: created?.id,
    storageKey,
  });

  revalidatePath("/files");
  return { ok: true, message: `${name} uploaded.` };
}

/** Deletes metadata and bytes, in that order, and only for the owner. */
export async function removeFile(fileId: number): Promise<ActionResult> {
  const user = await requireUser();
  const file = await getFile(fileId);
  // Same response whether the file is missing or owned by someone else, so the
  // endpoint cannot be used to probe which ids exist.
  if (!file || file.userId !== user.id) {
    return { ok: false, message: "That file is not available." };
  }
  await deleteFileRow(file.id);
  await deleteObject(file.storageKey);
  await recordStorageOperation({
    userId: user.id,
    operation: "delete",
    bytes: file.size,
    fileId: file.id,
    storageKey: file.storageKey,
  });
  revalidatePath("/files");
  return { ok: true };
}

/** Renames a file. The extension is pinned, since it decides the served type. */
export async function renameOwnFile(
  fileId: number,
  rawName: string,
): Promise<ActionResult> {
  const user = await requireUser();
  const file = await getFile(fileId);
  if (!file || file.userId !== user.id) {
    return { ok: false, message: "That file is not available." };
  }
  const name = sanitizeName(rawName);
  if (!name) return { ok: false, message: "Enter a name." };
  if (describeExtension(name)?.mime !== file.mimeType) {
    return {
      ok: false,
      message: "Keep the same file extension when renaming.",
    };
  }
  await renameFile(file.id, name);
  revalidatePath("/files");
  return { ok: true };
}

/** One-click grant to the administrator group; no recipient ID is required. */
export async function shareOwnFileWithAdmin(
  fileId: number,
): Promise<ActionResult> {
  const user = await requireUser();
  const file = await getFile(fileId);
  if (!file || file.userId !== user.id) {
    return { ok: false, message: "That file is not available." };
  }

  await shareFileWithAdmin(file.id);
  revalidatePath("/files");
  revalidatePath("/admin/files");
  revalidatePath(`/admin/users/${user.id}`);
  return { ok: true, message: "Shared with administrators." };
}

/** Grant download access to one active learner, addressed by their login ID. */
export async function shareOwnFileWithUser(
  fileId: number,
  rawUsername: string,
): Promise<ActionResult> {
  const user = await requireUser();
  const file = await getFile(fileId);
  if (!file || file.userId !== user.id) {
    return { ok: false, message: "That file is not available." };
  }

  const username = normalizeUsername(rawUsername);
  if (!USERNAME_PATTERN.test(username)) {
    return {
      ok: false,
      message:
        "Enter a valid learner ID: 5–12 letters, digits or underscores, starting with a letter.",
    };
  }
  const recipient = await getUserByUsername(username);
  if (!recipient || recipient.active !== 1) {
    return { ok: false, message: "No active learner has that ID." };
  }
  if (recipient.id === user.id) {
    return { ok: false, message: "You already own this file." };
  }
  if (recipient.role === "admin") {
    return {
      ok: false,
      message: "Use “Share with admin” to grant administrator access.",
    };
  }

  await shareFileWithUser(file.id, recipient.id);
  revalidatePath("/files");
  return { ok: true, message: `Shared with @${recipient.username}.` };
}

/** Revoke one grant without changing the file or any other recipient. */
export async function revokeOwnFileShare(
  fileId: number,
  shareKey: string,
): Promise<ActionResult> {
  const user = await requireUser();
  const file = await getFile(fileId);
  if (!file || file.userId !== user.id) {
    return { ok: false, message: "That file is not available." };
  }
  if (shareKey !== "admin" && !/^user:\d+$/.test(shareKey)) {
    return { ok: false, message: "That share is not available." };
  }

  await revokeFileShare(file.id, shareKey);
  revalidatePath("/files");
  if (shareKey === "admin") {
    revalidatePath("/admin/files");
    revalidatePath(`/admin/users/${user.id}`);
  }
  return { ok: true, message: "Sharing removed." };
}
