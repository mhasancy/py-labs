"use server";

import { revalidatePath } from "next/cache";
import { getUserByUsername } from "@/db/queries/users";
import { createFolder, deleteEmptyFolder, listFolders, moveFileToFolder } from "@/db/queries/files";
import { MAX_FOLDERS, normalizeFolder } from "@/lib/drive-folders";
import { activePublicLinkCount, activePublicLinkForFile, createPublicCodeLink, requestGallery, setGalleryState, withdrawGallery, getFile, listSharesForFile, revokeFileShare, revokePublicCodeLinks, renameFile, shareFileWithAdmin, shareFileWithUser } from "@/db/queries/files";
import { MAX_CLASS_FILE_SHARES, listOwnClassFileShares, listShareTargets, shareFileWithClass, unshareFromClass } from "@/db/queries/classes";
import { GALLERY_TITLE_MAX, PUBLIC_LINK_MAX_ACTIVE, PUBLIC_LINK_MAX_BYTES, cleanGalleryTitle, isPublicLinkId, isPublishableName, newPublicLinkId, publicLinkPath, type GalleryInfo } from "@/lib/public-links";
import { deleteFileWithReconciliation, storageErrorMessage } from "@/lib/storage-accounting";
import { requireUser } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";

/** Distributed burst budget shared by every file mutation below (quotas cap volume; this caps rate). */
async function filesBudget(userId: number): Promise<{ ok: false; message: string } | null> {
  if (!await enforceRateLimit("files", String(userId))) {
    return { ok: false, message: "Too many file updates. Please try again later." };
  }
  return null;
}
import { normalizeUsername, USERNAME_PATTERN } from "@/lib/scoring";
import { describeExtension, sanitizeName } from "@/lib/storage";

type ActionResult = { ok: boolean; message?: string };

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

/** Makes a Drive folder (and the folders on its way) inside `parent`. */
export async function createOwnFolder(parent: string, name: string): Promise<ActionResult & { path?: string }> {
  const user = await requireUser();
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  if (typeof parent !== "string" || typeof name !== "string" || !name.trim()) return { ok: false, message: "Enter a folder name." };
  const path = normalizeFolder(`${parent}/${name}`);
  const base = normalizeFolder(parent);
  if (!path || base === null || path === base) return { ok: false, message: "That folder name cannot be used. Use letters, numbers, spaces, dots or dashes, and keep folders at most 6 deep." };
  if (await createFolder(user.id, path) === "limit") return { ok: false, message: `You already have ${MAX_FOLDERS} folders. Delete an empty one first.` };
  revalidatePath("/files");
  return { ok: true, path };
}

/** Deletes an empty folder. A folder that still holds files stays. */
export async function deleteOwnFolder(path: string): Promise<ActionResult> {
  const user = await requireUser();
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  const folder = typeof path === "string" ? normalizeFolder(path) : null;
  if (!folder) return { ok: false, message: "That folder is not available." };
  if (!await deleteEmptyFolder(user.id, folder)) return { ok: false, message: "Move or delete the files inside this folder first." };
  revalidatePath("/files");
  return { ok: true };
}

/** Moves one of the learner's files into a folder they have ('' is the top of the Drive). */
export async function moveOwnFile(fileId: number, path: string): Promise<ActionResult> {
  const user = await requireUser();
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  const folder = typeof path === "string" ? normalizeFolder(path) : null;
  if (folder === null || !Number.isSafeInteger(fileId)) return { ok: false, message: "That folder is not available." };
  if (folder && !(await listFolders(user.id)).includes(folder)) return { ok: false, message: "That folder is not available." };
  if (!await moveFileToFolder(user.id, fileId, folder)) return { ok: false, message: "That file is not available." };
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

/**
 * Who can open one of the caller's own files, for the Playground's Share
 * dialog (WI-19). Read on primary: it shows the grants the owner can revoke.
 */
export async function listOwnFileShares(
  fileId: number,
): Promise<{
  ok: true;
  shares: { shareKey: string; recipientUsername: string | null; className?: string }[];
  publicLinkId: string | null;
  publicLinkGallery: GalleryInfo | null;
  classes: { id: number; name: string }[];
} | { ok: false; message: string }> {
  const user = await requireUser();
  if (!Number.isSafeInteger(fileId) || fileId < 1) return { ok: false, message: "That file is not available." };
  const file = await getFile(fileId);
  if (!file || file.userId !== user.id || file.quarantined) {
    return { ok: false, message: "That file is not available." };
  }
  const [shares, link, classShares, classes] = await Promise.all([
    listSharesForFile(file.id),
    activePublicLinkForFile(file.id),
    listOwnClassFileShares(user.id),
    listShareTargets(user.id),
  ]);
  return {
    ok: true,
    shares: [
      ...shares.map(({ shareKey, recipientUsername }) => ({ shareKey, recipientUsername })),
      ...classShares
        .filter((share) => share.itemId === file.id)
        .map((share) => ({ shareKey: `class:${share.classId}`, recipientUsername: null, className: share.className })),
    ],
    publicLinkId: link?.id ?? null,
    publicLinkGallery: link?.gallery ?? null,
    classes: classes.map(({ id, name }) => ({ id, name })),
  };
}

/**
 * Shares one of the caller's own files with a class they teach or are in
 * (migration 0046). Everyone in the class and its teacher can then download
 * it from the class page, and open it read-only in the Playground when it is
 * Python. Charged to the file budget.
 */
export async function shareOwnFileWithClass(fileId: number, classId: number): Promise<ActionResult> {
  const user = await requireUser();
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  if (!Number.isSafeInteger(fileId) || fileId < 1 || !Number.isSafeInteger(classId) || classId < 1) {
    return { ok: false, message: "That file is not available." };
  }
  const result = await shareFileWithClass(user.id, fileId, classId);
  if (!result.ok) {
    return {
      ok: false,
      message: result.error === "full"
        ? `This class already has ${MAX_CLASS_FILE_SHARES} shared files. Ask the teacher to remove some first.`
        : "That file or class is not available.",
    };
  }
  revalidatePath("/files");
  revalidatePath(`/classes/${classId}`);
  return { ok: true, message: result.already ? "Already shared with this class." : "Shared with the class." };
}

type PublicLinkResult = { ok: true; message: string; id: string; path: string } | { ok: false; message: string };

/**
 * Publishes one of the caller's own Python files at a public read-only link
 * (WI-19 step 2). The link exists only after this press. Python files of at
 * most 20 KB, at most 20 active links per learner, one per file: pressing
 * again returns the file's existing link. Charged to the file budget.
 */
export async function createOwnPublicLink(fileId: number): Promise<PublicLinkResult> {
  const user = await requireUser();
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  if (!Number.isSafeInteger(fileId) || fileId < 1) return { ok: false, message: "That file is not available." };
  const file = await getFile(fileId);
  if (!file || file.userId !== user.id || file.quarantined) {
    return { ok: false, message: "That file is not available." };
  }
  if (!isPublishableName(file.name)) return { ok: false, message: "Only Python (.py) files can have a public link." };
  if (file.size > PUBLIC_LINK_MAX_BYTES) {
    return { ok: false, message: `A public link shows files up to ${PUBLIC_LINK_MAX_BYTES / 1024} KB. This file is larger.` };
  }
  const made = "Public link made. Anyone with it can read this code. You can turn it off at any time.";
  const existing = await activePublicLinkForFile(file.id);
  if (existing) return { ok: true, message: made, id: existing.id, path: publicLinkPath(existing.id) };
  const created = await createPublicCodeLink({ id: newPublicLinkId(), fileId: file.id, userId: user.id, maxActive: PUBLIC_LINK_MAX_ACTIVE });
  if (created) {
    revalidatePath("/files");
    return { ok: true, message: made, id: created.id, path: publicLinkPath(created.id) };
  }
  // Another press may have made it at the same moment; otherwise the limit stopped it.
  const raced = await activePublicLinkForFile(file.id);
  if (raced) return { ok: true, message: made, id: raced.id, path: publicLinkPath(raced.id) };
  if (await activePublicLinkCount(user.id) >= PUBLIC_LINK_MAX_ACTIVE) {
    return { ok: false, message: `You have ${PUBLIC_LINK_MAX_ACTIVE} public links. Turn one off to make another.` };
  }
  return { ok: false, message: "The link could not be made. Please try again." };
}

/** Turns off the public link of one of the caller's own files. The page then answers 404. */
export async function revokeOwnPublicLink(fileId: number): Promise<{ ok: boolean; message: string }> {
  const user = await requireUser();
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  if (!Number.isSafeInteger(fileId) || fileId < 1) return { ok: false, message: "That file is not available." };
  const file = await getFile(fileId);
  if (!file || file.userId !== user.id) return { ok: false, message: "That file is not available." };
  await revokePublicCodeLinks(file.id, user.id);
  revalidatePath("/files");
  return { ok: true, message: "Public link turned off. It no longer opens." };
}

type GalleryResult = { ok: true; message: string; gallery: GalleryInfo } | { ok: false; message: string };

/**
 * The owner asks for one of their public links to be shown in the "Made by
 * learners" gallery (plan T12, migration 0050). Nothing is listed until the
 * administrator approves it; the gallery shows the title and never a name.
 * Charged to the file budget.
 */
export async function requestGalleryAction(linkId: string, title: string): Promise<GalleryResult> {
  const user = await requireUser();
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  if (!isPublicLinkId(linkId)) return { ok: false, message: "That link is not available." };
  const clean = cleanGalleryTitle(title);
  if (!clean) return { ok: false, message: `Give it a title of 1 to ${GALLERY_TITLE_MAX} characters.` };
  const gallery = await requestGallery(user.id, linkId, clean);
  if (!gallery) return { ok: false, message: "That link is not available." };
  revalidatePath("/admin/files");
  return { ok: true, message: "Sent for review. An administrator checks it before it appears in the gallery.", gallery };
}

/** The owner takes their program out of the gallery or out of the review queue. */
export async function withdrawGalleryAction(linkId: string): Promise<GalleryResult> {
  const user = await requireUser();
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  if (!isPublicLinkId(linkId) || !await withdrawGallery(user.id, linkId)) return { ok: false, message: "That link is not available." };
  revalidatePath("/admin/files");
  revalidatePath("/playground");
  return { ok: true, message: "Taken out of the gallery. The public link still works.", gallery: { state: null, title: null, current: false } };
}

/**
 * The exact administrator approves or rejects a gallery request. Approval
 * names the file version the administrator read, so an edit made during the
 * review is never approved unseen.
 */
export async function adminSetGalleryState(linkId: string, state: "approved" | "rejected", fileVersion: number): Promise<ActionResult> {
  const { requireAdmin, requireRecentAuthentication } = await import("@/lib/session");
  const admin = await requireAdmin();
  await requireRecentAuthentication();
  if (!await enforceRateLimit("admin", String(admin.id))) {
    return { ok: false, message: "Too many admin updates. Please try again later." };
  }
  if (!isPublicLinkId(linkId) || (state !== "approved" && state !== "rejected") || !Number.isSafeInteger(fileVersion) || fileVersion < 1) {
    return { ok: false, message: "Invalid request." };
  }
  const changed = await setGalleryState(linkId, state, fileVersion);
  if (!changed) return { ok: false, message: "This request changed or the file was edited. Reload the page and read it again." };
  const { logActivity } = await import("@/db/queries/learning");
  await logActivity(admin.id, "file-moderation", `public link gallery: ${state}`);
  revalidatePath("/admin/files");
  revalidatePath("/playground");
  return { ok: true, message: state === "approved" ? "Approved. It now shows in the gallery." : "Not added to the gallery." };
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
  const classShare = /^class:(\d+)$/.exec(shareKey);
  if (classShare) {
    const classId = Number(classShare[1]);
    await unshareFromClass("file", user.id, file.id, classId);
    revalidatePath("/files");
    revalidatePath(`/classes/${classId}`);
    return { ok: true, message: "Sharing removed." };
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
  const { canDownloadFile, insertFileReport } = await import("@/db/queries/files");
  const file = await getFile(fileId);
  if (!file || !await canDownloadFile(file,user)) return {ok:false,message:"That file is not available."};
  try {
    await insertFileReport(fileId, user.id, reason.trim());
    revalidatePath("/admin/reports");
    return {ok:true,message:"Report received. An administrator will review it."};
  } catch { return {ok:false,message:"The report could not be saved. Try again later."}; }
}

/**
 * A signed-in reader reports a public link (WI-19 step 2). It joins the same
 * report queue as file reports; the reader needs no grant because the link is
 * public. One report per reader per file, like every file report.
 */
export async function reportPublicLink(linkId: string, reason: string): Promise<ActionResult> {
  const user = await requireUser();
  const limited = await filesBudget(user.id);
  if (limited) return limited;
  if (typeof reason !== "string" || reason.trim().length < 10 || reason.length > 500) return {ok:false,message:"Describe the concern in 10–500 characters."};
  if (!isPublicLinkId(linkId)) return {ok:false,message:"That link is not available."};
  const { getPublicCodeLink, insertFileReport } = await import("@/db/queries/files");
  const link = await getPublicCodeLink(linkId);
  if (!link) return {ok:false,message:"That link is not available."};
  try {
    await insertFileReport(link.fileId, user.id, reason.trim());
    revalidatePath("/admin/reports");
    return {ok:true,message:"Report received. An administrator will review it."};
  } catch { return {ok:false,message:"The report could not be saved. Try again later."}; }
}

/** An administrator turns off every public link to a reported file. */
export async function adminRevokePublicLinks(fileId: number): Promise<ActionResult> {
  const { requireAdmin, requireRecentAuthentication } = await import("@/lib/session");
  const admin = await requireAdmin();
  await requireRecentAuthentication();
  if (!await enforceRateLimit("admin", String(admin.id))) {
    return {ok:false,message:"Too many admin updates. Please try again later."};
  }
  if (!Number.isSafeInteger(fileId) || fileId < 1) return {ok:false,message:"Invalid file."};
  const removed = await revokePublicCodeLinks(fileId);
  const { logActivity } = await import("@/db/queries/learning");
  await logActivity(admin.id,"file-moderation",`file ${fileId}: public links turned off (${removed})`);
  revalidatePath("/admin/reports");
  return {ok:true,message:removed ? "Public link turned off." : "This file has no public link."};
}

/** Moderation changes access without exposing unshared contents to administrators. */
/** Closes a file's open reports as reviewed, leaving the file and its access as they are (B-17). */
export async function dismissFileReport(fileId: number): Promise<ActionResult> {
  const { requireAdmin, requireRecentAuthentication } = await import("@/lib/session");
  const admin = await requireAdmin();
  await requireRecentAuthentication();
  if (!await enforceRateLimit("admin", String(admin.id))) {
    return {ok:false,message:"Too many admin updates. Please try again later."};
  }
  if (!Number.isSafeInteger(fileId)) return {ok:false,message:"Invalid file."};
  const { dismissFileReports } = await import("@/db/queries/files");
  try {
    const closed = await dismissFileReports(fileId);
    const { logActivity } = await import("@/db/queries/learning");
    await logActivity(admin.id,"file-report-dismissed",`file ${fileId}: ${closed} report${closed === 1 ? "" : "s"}`);
    revalidatePath("/admin/reports");
    return {ok:true,message:closed ? "Marked reviewed. The file and its sharing are unchanged." : "These reports were already reviewed."};
  } catch { return {ok:false,message:"The review could not be saved. Try again later."}; }
}

export async function setFileQuarantine(fileId: number, quarantined: boolean): Promise<ActionResult> {
  const { requireAdmin, requireRecentAuthentication } = await import("@/lib/session");
  const admin = await requireAdmin();
  await requireRecentAuthentication();
  if (!await enforceRateLimit("admin", String(admin.id))) {
    return {ok:false,message:"Too many admin updates. Please try again later."};
  }
  if (!Number.isSafeInteger(fileId) || typeof quarantined !== "boolean") return {ok:false,message:"Invalid file."};
  const { moderateReportedFile } = await import("@/db/queries/files");
  try {
    await moderateReportedFile(fileId, quarantined);
    const { logActivity } = await import("@/db/queries/learning");
    await logActivity(admin.id,"file-moderation",`file ${fileId}: ${quarantined ? "quarantined" : "released"}`);
    revalidatePath("/admin/reports"); revalidatePath("/files");
    return {ok:true,message:quarantined?"File quarantined. Downloads and sharing are blocked.":"Quarantine lifted after review."};
  } catch { return {ok:false,message:"Moderation could not be saved. Try again later."}; }
}
