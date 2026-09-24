"use server";

import { revalidatePath } from "next/cache";
import { getUserByUsername } from "@/db/queries/users";
import { getFile, revokeFileShare, renameFile, shareFileWithAdmin, shareFileWithUser } from "@/db/queries/files";
import { deleteFileWithReconciliation, writeFileWithReservation, storageErrorMessage } from "@/lib/storage-accounting";
import { requireUser } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";

/** Distributed burst budget shared by every file mutation below (quotas cap volume; this caps rate). */
async function filesBudget(userId: number): Promise<{ ok: false; message: string } | null> {
  if (!await enforceRateLimit("files", String(userId))) {
    return { ok: false, message: "Too many file updates. Please try again later." };
  }
  return null;
}
import { boundedUploadStream, type UploadRefused } from "@/lib/upload-stream";
import { normalizeUsername, USERNAME_PATTERN } from "@/lib/scoring";
import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_BYTES,
  describeExtension,
  formatBytes,
  sanitizeName,
  uploadPolicy,
} from "@/lib/storage";
import { awardOneTimeReward } from "@/lib/xp/service";
import { ONE_TIME_REWARDS } from "@/lib/xp/contracts";

type ActionResult = { ok: boolean; message?: string };

/**
 * Accepts one upload.
 *
 * Validation order matters and is deliberate: identity, then declared size, then
 * extension, then rate limit, then global safety capacity limit, then personal quota,
 * and only then is the body consumed by storage. Next has already parsed this
 * compatibility action's bounded multipart request; Drive uses the raw upload route.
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

  const policy = uploadPolicy(name);
  if (!policy.allowed) return { ok: false, message: policy.reason };
  const uploadLimited = await filesBudget(user.id);
  if (uploadLimited) return uploadLimited;
  let refusal: UploadRefused | undefined;
  try {
    await writeFileWithReservation({ userId: user.id, name, mimeType: described.mime, size: entry.size, kind: described.kind, body: () => boundedUploadStream(entry.stream(), entry.size, (refused) => { refusal = refused; }) });
    try {
      await awardOneTimeReward(user.id, ONE_TIME_REWARDS.FIRST_FILE_UPLOAD, 5, "First file uploaded");
    } catch {
      // Ancillary reward failure must not abort file upload
    }
  } catch (error) {
    // A refused body is the learner's file, not a storage fault.
    return { ok: false, message: refusal?.userMessage ?? storageErrorMessage(error) };
  }

  revalidatePath("/files");
  return { ok: true, message: `${name} uploaded.` };
}

/** Atomically remove access and queue physical deletion; retain capacity until confirmed cleanup. */
export async function removeFile(fileId: number): Promise<ActionResult> {
  const user = await requireUser();
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  const file = await getFile(fileId);
  // Same response whether the file is missing or owned by someone else, so the
  // endpoint cannot be used to probe which ids exist.
  if (!file || file.userId !== user.id) {
    return { ok: false, message: "That file is not available." };
  }
  try { await deleteFileWithReconciliation(user.id, file.id); }
  catch (error) { return { ok: false, message: storageErrorMessage(error) }; }
  revalidatePath("/files");
  return { ok: true };
}

/** Renames a file. The extension is pinned, since it decides the served type. */
export async function renameOwnFile(
  fileId: number,
  rawName: string,
): Promise<ActionResult> {
  const user = await requireUser();
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  if (typeof rawName !== "string" || !rawName.trim()) return { ok: false, message: "Enter a name." };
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
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  const file = await getFile(fileId);
  if (!file || file.userId !== user.id || file.quarantined) {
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
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  const file = await getFile(fileId);
  if (!file || file.userId !== user.id || file.quarantined) {
    return { ok: false, message: "That file is not available." };
  }

  const username = normalizeUsername(rawUsername);
  if (!USERNAME_PATTERN.test(username)) {
    return {
      ok: false,
      message:
        "Enter a valid learner ID: 4–15 letters, digits, dots, hyphens or underscores, starting with a letter.",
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
  const limited = await filesBudget(user.id);
  if (limited) return limited;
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

/** A report can be filed only by an owner or a current recipient, never by guessing IDs. */
export async function reportFile(fileId: number, reason: string): Promise<ActionResult> {
  const user = await requireUser();
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  if (!Number.isSafeInteger(fileId) || typeof reason !== "string" || reason.trim().length < 10 || reason.length > 500) return {ok:false,message:"Describe the concern in 10–500 characters."};
  const { canDownloadFile } = await import("@/db/queries/files");
  const { rawRun } = await import("@/db/client");
  const file = await getFile(fileId);
  if (!file || !await canDownloadFile(file,user)) return {ok:false,message:"That file is not available."};
  try {
    await rawRun("INSERT INTO file_reports(file_id,reporter_id,reason,created_at) VALUES(?,?,?,?) ON CONFLICT(file_id,reporter_id) DO NOTHING",fileId,user.id,reason.trim(),Date.now());
    revalidatePath("/admin/reports");
    return {ok:true,message:"Report received. An administrator will review it."};
  } catch { return {ok:false,message:"The report could not be saved. Try again later."}; }
}

/** Moderation changes access without exposing unshared contents to administrators. */
export async function setFileQuarantine(fileId: number, quarantined: boolean): Promise<ActionResult> {
  const { requireAdmin, requireRecentAuthentication } = await import("@/lib/session");
  const admin = await requireAdmin();
  await requireRecentAuthentication();
  if (!await enforceRateLimit("admin", String(admin.id))) {
    return {ok:false,message:"Too many admin updates. Please try again later."};
  }
  if (!Number.isSafeInteger(fileId) || typeof quarantined !== "boolean") return {ok:false,message:"Invalid file."};
  const { rawRun } = await import("@/db/client");
  try {
    await rawRun("UPDATE files SET quarantined=?,version=version+1 WHERE id=? AND EXISTS(SELECT 1 FROM file_reports WHERE file_id=?)",quarantined?1:0,fileId,fileId);
    await rawRun("UPDATE file_reports SET resolved_at=? WHERE file_id=?",Date.now(),fileId);
    const { logActivity } = await import("@/db/queries/learning");
    await logActivity(admin.id,"file-moderation",`file ${fileId}: ${quarantined ? "quarantined" : "released"}`);
    revalidatePath("/admin/reports"); revalidatePath("/files");
    return {ok:true,message:quarantined?"File quarantined. Downloads and sharing are blocked.":"Quarantine lifted after review."};
  } catch { return {ok:false,message:"Moderation could not be saved. Try again later."}; }
}
