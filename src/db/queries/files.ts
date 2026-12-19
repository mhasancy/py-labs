/** Server-only files data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { cache } from "react";
import { getDb, rawGet, rawAll, rawRun, rawBatch } from "@/db/client";
import { MAX_FOLDERS, folderAncestry } from "@/lib/drive-folders";
import { files, fileShares } from "@/db/schema";
import { eq, desc, and, or, like } from "drizzle-orm";
import { getMonthlyResetInfo, isEmergencyStoragePaused, MAX_GLOBAL_MONTHLY_BYTES, MAX_GLOBAL_MONTHLY_CLASS_A_OPS, formatBytes, getStorageBackendName } from "@/lib/storage";
import { now } from "./shared";
import { GALLERY_MAX, PUBLIC_LINK_MAX_BYTES, isPublishableName, type GalleryInfo, type GalleryState } from "@/lib/public-links";
import { fileSharedWithClassOf } from "./classes";

/* ----------------------------------------------------------------- files */

/** Optional bounds for file listings; bounded by default so no caller can page full history. */
export type FileListOptions = { limit?: number; offset?: number; /** One Drive folder only ('' is the top). */ folder?: string };
const DEFAULT_LIST_LIMIT = 100;
const MAX_LIST_LIMIT = 1000;
function listBounds(options?: FileListOptions): { limit: number; offset: number } {
  const limit = Math.min(MAX_LIST_LIMIT, Math.max(1, Math.trunc(options?.limit ?? DEFAULT_LIST_LIMIT)));
  const offset = Math.max(0, Math.trunc(options?.offset ?? 0));
  return { limit, offset };
}

export async function listFiles(userId: number, options?: FileListOptions) {
  const { limit, offset } = listBounds(options);
  return await (await getDb()).select()
    .from(files)
    .where(options?.folder === undefined ? eq(files.userId, userId) : and(eq(files.userId, userId), eq(files.folder, options.folder)))
    .orderBy(desc(files.createdAt))
    .limit(limit)
    .offset(offset)
    .all();
}

/** Whether the Files page would list anything for this user: one indexed read (`files_user_idx`), display only (primary, as the files domain keeps to primary helpers). */
export async function userHasAnyFile(userId: number): Promise<boolean> {
  const row = await rawGet<{ found: number }>(`SELECT 1 AS found FROM files WHERE user_id = ? LIMIT 1`, userId);
  return Boolean(row);
}

export async function getFile(id: number) {
  return await (await getDb()).select().from(files).where(eq(files.id, id)).get();
}

/** Bytes stored by one account, for the quota check and the storage meter. */
export async function storageUsed(userId: number): Promise<number> {
  // Bind the complete TEXT key: SQLite binds JS numbers as REAL (2.0), while a trigger's INTEGER user_id renders as 2.
  const row = await rawGet(`SELECT COALESCE((SELECT retained_bytes FROM storage_accounts WHERE scope=?),0) AS total`, `user:${userId}`) as { total: number };
  return row?.total ?? 0;
}

export async function insertFile(input: {
  userId: number;
  name: string;
  mimeType: string;
  size: number;
  storageKey: string;
  kind: string;
}) {
  return await (await getDb()).insert(files)
    .values({ ...input, createdAt: now() })
    .returning()
    .get();
}

export async function deleteFileRow(id: number): Promise<void> {
  await (await getDb()).delete(files).where(eq(files.id, id)).run();
}

/** Renaming only touches metadata: the bytes on disk are keyed independently. */
export async function renameFile(id: number, name: string): Promise<void> {
  await (await getDb()).update(files).set({ name }).where(eq(files.id, id)).run();
}

/** Finds an existing file by user ID and exact filename, in one Drive folder ('' is the top). */
export async function findUserFileByName(userId: number, name: string, folder = "") {
  return await (await getDb())
    .select()
    .from(files)
    .where(and(eq(files.userId, userId), eq(files.name, name), eq(files.folder, folder)))
    .get();
}

/* --------------------------------------------------------------- folders */

/** SQL that is true when the column is the folder or inside it ('' is the whole Drive); bind with within(folder). No LIKE, so % and _ in names stay literal. */
const WITHIN = (column: string) => `(?='' OR ${column}=? OR substr(${column},1,length(?)+1)=?||'/')`;
const within = (folder: string) => [folder, folder, folder, folder];

/**
 * Every folder one learner has: the ones they made (file_folders) and the ones
 * their files sit in. Primary, like every files read. Bounded by MAX_FOLDERS
 * made folders and the file listing bound.
 */
export async function listFolders(userId: number): Promise<string[]> {
  const rows = await rawAll<{ path: string }>(
    `SELECT path FROM file_folders WHERE user_id=?
     UNION SELECT DISTINCT folder AS path FROM files WHERE user_id=? AND folder!=''
     ORDER BY path LIMIT ?`,
    userId, userId, MAX_FOLDERS + MAX_LIST_LIMIT,
  );
  return rows.map((row) => row.path);
}

/**
 * Makes a folder and the folders on its way. Refused ("limit") when the learner
 * already has MAX_FOLDERS made folders; each insert checks the count itself.
 */
export async function createFolder(userId: number, path: string): Promise<"ok" | "limit"> {
  const at = Date.now();
  await rawBatch(folderAncestry(path).map((folder) => ({
    sql: `INSERT OR IGNORE INTO file_folders(user_id,path,created_at)
          SELECT ?,?,? WHERE (SELECT COUNT(*) FROM file_folders WHERE user_id=?) < ?`,
    params: [userId, folder, at, userId, MAX_FOLDERS],
  })));
  const made = await rawGet<{ found: number }>(`SELECT 1 AS found FROM file_folders WHERE user_id=? AND path=?`, userId, path);
  return made ? "ok" : "limit";
}

/** Removes an empty folder and the empty folders inside it. False when any file is still inside. */
export async function deleteEmptyFolder(userId: number, path: string): Promise<boolean> {
  const deleted = await rawAll<{ path: string }>(
    `DELETE FROM file_folders WHERE user_id=? AND ${WITHIN("path")}
     AND NOT EXISTS (SELECT 1 FROM files WHERE user_id=? AND ${WITHIN("folder")}) RETURNING path`,
    userId, ...within(path), userId, ...within(path),
  );
  if (deleted.length) return true;
  const inside = await rawGet<{ found: number }>(`SELECT 1 AS found FROM files WHERE user_id=? AND ${WITHIN("folder")} LIMIT 1`, userId, ...within(path));
  return !inside;
}

/** Moves one owned file to a folder. False when it is not the learner's file. */
export async function moveFileToFolder(userId: number, fileId: number, folder: string): Promise<boolean> {
  const moved = await rawGet<{ id: number }>(`UPDATE files SET folder=? WHERE id=? AND user_id=? RETURNING id`, folder, fileId, userId);
  return Boolean(moved);
}

export type WorkspaceFileRow = { id: number; name: string; folder: string; size: number; version: number; storageKey: string };

/**
 * The learner's files in one folder and the folders inside it, for the
 * Playground's Files panel: not quarantined, smallest first so the most fit
 * the Run limits. Primary (file grants stay on primary).
 */
export async function listFolderTreeFiles(userId: number, folder: string, limit: number): Promise<WorkspaceFileRow[]> {
  return await rawAll<WorkspaceFileRow>(
    `SELECT id, name, folder, size, version, storage_key AS storageKey FROM files
     WHERE user_id=? AND quarantined=0 AND ${WITHIN("folder")}
     ORDER BY size, id LIMIT ?`,
    userId, ...within(folder), Math.max(1, Math.min(MAX_LIST_LIMIT, Math.trunc(limit))),
  );
}

/** Updates a file's storage key, size, and optionally its name. */
export async function updateFileContent(
  fileId: number, userId: number, newStorageKey: string, newSize: number,
  newName?: string, expectedVersion?: number,
): Promise<void> {
  if (!Number.isSafeInteger(expectedVersion)) throw new Error("storage_version_conflict");
  // Compatibility helper can only complete a previously admitted reservation.
  // It cannot create an unmetered replacement or bypass the outbox.
  const result = await rawGet<{ reservation_id: string }>(`UPDATE storage_reservations SET status='complete'
    WHERE file_id=? AND user_id=? AND object_key=? AND size_bytes=? AND expected_version=? AND status='reserved'
    AND (? IS NULL OR name=?) RETURNING reservation_id`,fileId,userId,newStorageKey,newSize,expectedVersion,newName??null,newName??null);
  if (!result) throw new Error("storage_version_conflict");
}

/** Lists code files (.py or kind = 'code') owned by a user for the playground file browser. */
export async function listUserCodeFiles(userId: number, options?: FileListOptions) {
  const { limit, offset } = listBounds(options);
  return await (await getDb())
    .select()
    .from(files)
    .where(
      and(
        eq(files.userId, userId),
        or(eq(files.kind, "code"), like(files.name, "%.py")),
      ),
    )
    .orderBy(desc(files.createdAt))
    .limit(limit)
    .offset(offset)
    .all();
}

export type FileShareView = {
  fileId: number;
  shareKey: string;
  recipientUserId: number | null;
  recipientUsername: string | null;
  recipientName: string | null;
};

/** Every explicit grant on files owned by one learner. */
export async function listFileSharesForOwner(userId: number, options?: FileListOptions): Promise<FileShareView[]> {
  const { limit, offset } = listBounds(options);
  return await rawAll(`SELECT fs.file_id AS fileId,
               fs.share_key AS shareKey,
               fs.recipient_user_id AS recipientUserId,
               u.username AS recipientUsername,
               u.name AS recipientName
         FROM file_shares fs
         INNER JOIN files f ON f.id = fs.file_id
         LEFT JOIN users u ON u.id = fs.recipient_user_id
        WHERE f.user_id = ?
        ORDER BY fs.created_at ASC
        LIMIT ? OFFSET ?`, userId, limit, offset) as FileShareView[];
}

/** The grants on one file, oldest first (a file has at most one per recipient, so this stays small). */
export async function listSharesForFile(fileId: number): Promise<FileShareView[]> {
  return await rawAll(`SELECT fs.file_id AS fileId,
               fs.share_key AS shareKey,
               fs.recipient_user_id AS recipientUserId,
               u.username AS recipientUsername,
               u.name AS recipientName
         FROM file_shares fs
         LEFT JOIN users u ON u.id = fs.recipient_user_id
        WHERE fs.file_id = ?
        ORDER BY fs.created_at ASC
        LIMIT ?`, fileId, MAX_LIST_LIMIT) as FileShareView[];
}

export type PublicCodeLink = {
  id: string;
  fileId: number;
  fileName: string;
  fileSize: number;
  storageKey: string;
  /** The owner's display name; pages show only publicName() of it, never a username. */
  ownerName: string | null;
  createdAt: number;
};

/**
 * Publishes one of the owner's files at a new public link, in one statement:
 * the insert happens only while the owner holds fewer than `maxActive` active
 * links, and the partial unique index allows one active link per file. Null
 * when either limit stopped it; the caller reads the existing link to tell
 * which. Primary: the limit is a decision.
 */
export async function createPublicCodeLink(input: { id: string; fileId: number; userId: number; maxActive: number }): Promise<{ id: string } | null> {
  const row = await rawGet<{ id: string }>(
    `INSERT INTO public_code_links (id, file_id, user_id, created_at)
     SELECT ?, ?, ?, ?
      WHERE (SELECT COUNT(*) FROM public_code_links WHERE user_id = ? AND revoked_at IS NULL) < ?
     ON CONFLICT DO NOTHING
     RETURNING id`,
    input.id, input.fileId, input.userId, now(), input.userId, input.maxActive,
  );
  return row ?? null;
}

/** The active public link of one file, if any, with where it stands with the gallery (migration 0050). */
export async function activePublicLinkForFile(fileId: number): Promise<{ id: string; createdAt: number; gallery: GalleryInfo } | undefined> {
  const row = await rawGet<{ id: string; createdAt: number } & GalleryColumns>(
    `SELECT l.id, l.created_at AS createdAt, ${GALLERY_COLUMNS}
       FROM public_code_links l JOIN files f ON f.id = l.file_id
      WHERE l.file_id = ? AND l.revoked_at IS NULL`,
    fileId,
  );
  return row ? { id: row.id, createdAt: row.createdAt, gallery: galleryInfo(row) } : undefined;
}

type GalleryColumns = { galleryState: GalleryState | null; galleryTitle: string | null; galleryCurrent: number };
/** Needs public_code_links as l and files as f. */
const GALLERY_COLUMNS = "l.gallery_state AS galleryState, l.gallery_title AS galleryTitle, (l.gallery_file_version IS NOT NULL AND l.gallery_file_version = f.version) AS galleryCurrent";
function galleryInfo(row: GalleryColumns): GalleryInfo {
  return { state: row.galleryState, title: row.galleryTitle, current: Boolean(row.galleryCurrent) };
}

/** How many active public links a learner holds. */
export async function activePublicLinkCount(userId: number): Promise<number> {
  const row = await rawGet<{ n: number }>(
    "SELECT COUNT(*) AS n FROM public_code_links WHERE user_id = ? AND revoked_at IS NULL",
    userId,
  );
  return row?.n ?? 0;
}

/** Every active public link a learner holds, for the Files page (at most PUBLIC_LINK_MAX_ACTIVE rows). */
export async function listActivePublicLinksForOwner(userId: number): Promise<{ fileId: number; id: string; gallery: GalleryInfo }[]> {
  const rows = await rawAll<{ fileId: number; id: string } & GalleryColumns>(
    `SELECT l.file_id AS fileId, l.id, ${GALLERY_COLUMNS}
       FROM public_code_links l JOIN files f ON f.id = l.file_id
      WHERE l.user_id = ? AND l.revoked_at IS NULL LIMIT ?`,
    userId, MAX_LIST_LIMIT,
  );
  return rows.map((row) => ({ fileId: row.fileId, id: row.id, gallery: galleryInfo(row) }));
}

/**
 * The owner asks for an active public link to be shown in the gallery (plan
 * T12, migration 0050). Asking again, after a rejection or an edit, puts it
 * back in the queue and clears the approved version. Null when the link is not
 * the caller's active link. Primary: ownership is a decision.
 */
export async function requestGallery(userId: number, linkId: string, title: string): Promise<GalleryInfo | null> {
  const row = await rawGet<{ id: string }>(
    `UPDATE public_code_links
        SET gallery_state = 'requested', gallery_title = ?, gallery_at = ?, gallery_file_version = NULL
      WHERE id = ? AND user_id = ? AND revoked_at IS NULL
      RETURNING id`,
    title, now(), linkId, userId,
  );
  return row ? { state: "requested", title, current: false } : null;
}

/** The owner takes a link out of the gallery or its queue. False when it is not the caller's active link. */
export async function withdrawGallery(userId: number, linkId: string): Promise<boolean> {
  const row = await rawGet<{ id: string }>(
    `UPDATE public_code_links
        SET gallery_state = NULL, gallery_title = NULL, gallery_at = NULL, gallery_file_version = NULL
      WHERE id = ? AND user_id = ? AND revoked_at IS NULL
      RETURNING id`,
    linkId, userId,
  );
  return Boolean(row);
}

/**
 * The administrator decides (the caller checks the exact admin). Approval is
 * for the file version the administrator read: it applies only while the file
 * is still at `fileVersion` and the request is still waiting, so an edit made
 * during review is never approved unseen. Rejection also takes an approved
 * program out. False when nothing changed.
 */
export async function setGalleryState(linkId: string, state: "approved" | "rejected", fileVersion?: number): Promise<boolean> {
  const row = state === "approved"
    ? await rawGet<{ id: string }>(
      `UPDATE public_code_links
          SET gallery_state = 'approved', gallery_at = ?, gallery_file_version = ?
        WHERE id = ? AND revoked_at IS NULL AND gallery_state = 'requested'
          AND (SELECT version FROM files WHERE id = public_code_links.file_id) = ?
        RETURNING id`,
      now(), fileVersion ?? -1, linkId, fileVersion ?? -1,
    )
    : await rawGet<{ id: string }>(
      `UPDATE public_code_links
          SET gallery_state = 'rejected', gallery_at = ?, gallery_file_version = NULL
        WHERE id = ? AND revoked_at IS NULL AND gallery_state IN ('requested', 'approved')
        RETURNING id`,
      now(), linkId,
    );
  return Boolean(row);
}

/** One program in the gallery: a title and a size, never a name or username. */
export type GalleryItem = { id: string; title: string; size: number };

/**
 * Approved programs, newest approval first, at most GALLERY_MAX. Only links
 * still on, files still at the approved version, not quarantined, still
 * Python, small enough, and owners still active. Primary, so a revoke,
 * quarantine or erasure takes the program out at once.
 */
export async function listGallery(limit: number): Promise<GalleryItem[]> {
  const rows = await rawAll<GalleryItem & { name: string }>(
    `SELECT l.id, l.gallery_title AS title, f.size, f.name
       FROM public_code_links l
       JOIN files f ON f.id = l.file_id AND f.user_id = l.user_id AND f.version = l.gallery_file_version
       JOIN users u ON u.id = l.user_id
      WHERE l.gallery_state = 'approved' AND l.revoked_at IS NULL
        AND f.quarantined = 0 AND f.size <= ? AND u.active = 1 AND lower(f.name) LIKE '%.py'
      ORDER BY l.gallery_at DESC
      LIMIT ?`,
    PUBLIC_LINK_MAX_BYTES, Math.max(0, Math.min(Math.trunc(limit), GALLERY_MAX)),
  );
  // The SQL filter is the bound; isPublishableName is the same rule, checked again in code.
  return rows.filter((row) => isPublishableName(row.name)).map(({ id, title, size }) => ({ id, title, size }));
}

/** One row of the administrator's gallery queue. The owner id links to the admin user page. */
export type GalleryQueueItem = {
  id: string; title: string; state: "requested" | "approved"; fileName: string; fileSize: number;
  fileVersion: number; current: boolean; userId: number; at: number;
};

/** Waiting requests first, then approved programs, for the admin files page (at most 2 * GALLERY_MAX). */
export async function listGalleryQueue(): Promise<GalleryQueueItem[]> {
  const rows = await rawAll<Omit<GalleryQueueItem, "current"> & { current: number }>(
    `SELECT l.id, l.gallery_title AS title, l.gallery_state AS state, f.name AS fileName, f.size AS fileSize,
            f.version AS fileVersion, (l.gallery_file_version = f.version) AS current, l.user_id AS userId, l.gallery_at AS at
       FROM public_code_links l JOIN files f ON f.id = l.file_id
      WHERE l.gallery_state IN ('requested', 'approved') AND l.revoked_at IS NULL
      ORDER BY l.gallery_state DESC, l.gallery_at ASC
      LIMIT ?`,
    GALLERY_MAX * 2,
  );
  return rows.map((row) => ({ ...row, current: Boolean(row.current) }));
}

/** Turns off the active link of a file. With `ownerId`, only that owner's link. Returns how many were turned off. */
export async function revokePublicCodeLinks(fileId: number, ownerId?: number): Promise<number> {
  const rows = await rawAll<{ id: string }>(
    ownerId === undefined
      ? "UPDATE public_code_links SET revoked_at = ? WHERE file_id = ? AND revoked_at IS NULL RETURNING id"
      : "UPDATE public_code_links SET revoked_at = ? WHERE file_id = ? AND user_id = ? AND revoked_at IS NULL RETURNING id",
    ...(ownerId === undefined ? [now(), fileId] : [now(), fileId, ownerId]),
  );
  return rows.length;
}

/**
 * The file behind an active public link, only while it may still be shown:
 * not turned off, the file not quarantined, its owner still active and still
 * its owner. Name and size are checked by the caller against the current
 * limits. Primary, so a revoke or quarantine takes effect at once.
 */
export async function getPublicCodeLink(id: string): Promise<PublicCodeLink | undefined> {
  return await rawGet<PublicCodeLink>(
    `SELECT l.id, l.file_id AS fileId, f.name AS fileName, f.size AS fileSize,
            f.storage_key AS storageKey, u.name AS ownerName, l.created_at AS createdAt
       FROM public_code_links l
       JOIN files f ON f.id = l.file_id AND f.user_id = l.user_id
       JOIN users u ON u.id = l.user_id
      WHERE l.id = ? AND l.revoked_at IS NULL AND f.quarantined = 0 AND u.active = 1`,
    id,
  );
}

export async function shareFileWithAdmin(fileId: number): Promise<void> {
  await (await getDb()).insert(fileShares)
    .values({
      fileId,
      recipientUserId: null,
      shareKey: "admin",
      createdAt: now(),
    })
    .onConflictDoNothing()
    .run();
}

export async function shareFileWithUser(
  fileId: number,
  recipientUserId: number,
): Promise<void> {
  await (await getDb()).insert(fileShares)
    .values({
      fileId,
      recipientUserId,
      shareKey: `user:${recipientUserId}`,
      createdAt: now(),
    })
    .onConflictDoNothing()
    .run();
}

/** Owners revoke by the opaque key supplied by their own share list. */
export async function revokeFileShare(fileId: number, shareKey: string): Promise<void> {
  await (await getDb()).delete(fileShares)
    .where(
      and(eq(fileShares.fileId, fileId), eq(fileShares.shareKey, shareKey)),
    )
    .run();
}

export async function fileIsSharedWithAdmin(fileId: number): Promise<boolean> {
  return Boolean(
    await (await getDb()).select({ id: fileShares.id })
      .from(fileShares)
      .where(
        and(
          eq(fileShares.fileId, fileId),
          eq(fileShares.shareKey, "admin"),
        ),
      )
      .get(),
  );
}

export async function fileIsSharedWithUser(
  fileId: number,
  recipientUserId: number,
): Promise<boolean> {
  return Boolean(
    await (await getDb()).select({ id: fileShares.id })
      .from(fileShares)
      .where(
        and(
          eq(fileShares.fileId, fileId),
          eq(fileShares.recipientUserId, recipientUserId),
        ),
      )
      .get(),
  );
}

/** The single authorisation rule used by the download endpoint and tests. */
export async function canDownloadFile(
  file: { id: number; userId: number },
  viewer: { id: number; role: "learner" | "admin" },
): Promise<boolean> {
  if ("quarantined" in file && file.quarantined) return false;
  return (
    file.userId === viewer.id ||
    await fileIsSharedWithUser(file.id, viewer.id) ||
    (viewer.role === "admin" && await fileIsSharedWithAdmin(file.id)) ||
    // Shared with a class the viewer teaches or is in (migration 0046).
    await fileSharedWithClassOf(file.id, viewer.id)
  );
}

/** Files another learner deliberately shared with this signed-in account or with administrators. */
export async function listFilesSharedWithUser(
  userId: number,
  role: "learner" | "admin" = "learner",
  options?: FileListOptions,
) {
  const { limit, offset } = listBounds(options);
  if (role === "admin") {
    return await rawAll(`SELECT DISTINCT
                f.id,
                f.name,
                f.mime_type AS mimeType,
                f.size,
                f.kind,
                f.created_at AS createdAt,
                f.user_id AS ownerId,
                u.username AS ownerUsername,
                u.name AS ownerName
           FROM file_shares fs
           INNER JOIN files f ON f.id = fs.file_id
           INNER JOIN users u ON u.id = f.user_id
          WHERE (fs.recipient_user_id = ? OR fs.share_key = 'admin')
            AND f.user_id <> ?
          ORDER BY f.created_at DESC
          LIMIT ? OFFSET ?`, userId, userId, limit, offset) as Array<{
      id: number;
      name: string;
      mimeType: string;
      size: number;
      kind: string;
      createdAt: number;
      ownerId: number;
      ownerUsername: string | null;
      ownerName: string;
    }>;
  }

  return await rawAll(`SELECT DISTINCT
              f.id,
              f.name,
              f.mime_type AS mimeType,
              f.size,
              f.kind,
              f.created_at AS createdAt,
              f.user_id AS ownerId,
              u.username AS ownerUsername,
              u.name AS ownerName
         FROM file_shares fs
         INNER JOIN files f ON f.id = fs.file_id
         INNER JOIN users u ON u.id = f.user_id
        WHERE fs.recipient_user_id = ? AND f.user_id <> ?
        ORDER BY f.created_at DESC
        LIMIT ? OFFSET ?`, userId, userId, limit, offset) as Array<{
    id: number;
    name: string;
    mimeType: string;
    size: number;
    kind: string;
    createdAt: number;
    ownerId: number;
    ownerUsername: string | null;
    ownerName: string;
  }>;
}

export async function fileStorageSummary(userId: number) {
  const row = await rawGet(`SELECT COUNT(*) AS count, COALESCE(SUM(size), 0) AS bytes
         FROM files WHERE user_id = ?`, userId) as { count: number; bytes: number };
  return { count: row?.count ?? 0, bytes: row?.bytes ?? 0 };
}

export async function adminStorageTotals() {
  const [row, shared] = await Promise.all([
    rawGet(`SELECT COUNT(*) AS count, COALESCE(SUM(size), 0) AS bytes FROM files`) as Promise<{ count: number; bytes: number }>,
    rawGet("SELECT COUNT(*) AS count FROM file_shares WHERE share_key = 'admin'") as Promise<{ count: number }>,
  ]);
  return {
    count: row?.count ?? 0,
    bytes: row?.bytes ?? 0,
    shared: shared?.count ?? 0,
  };
}

/* ------------------------------------------------------- file reports */

/** One report per file and reporter; a repeat report is ignored. */
export async function insertFileReport(fileId: number, reporterId: number, reason: string): Promise<void> {
  await rawRun(
    "INSERT INTO file_reports(file_id,reporter_id,reason,created_at) VALUES(?,?,?,?) ON CONFLICT(file_id,reporter_id) DO NOTHING",
    fileId, reporterId, reason, now(),
  );
}

/**
 * Report review: quarantines or releases a reported file (a file nobody reported
 * is left alone) and marks its reports resolved. The version bump invalidates
 * cached downloads of the old state.
 */
export async function moderateReportedFile(fileId: number, quarantined: boolean): Promise<void> {
  await rawRun(
    "UPDATE files SET quarantined=?,version=version+1 WHERE id=? AND EXISTS(SELECT 1 FROM file_reports WHERE file_id=?)",
    quarantined ? 1 : 0, fileId, fileId,
  );
  await rawRun("UPDATE file_reports SET resolved_at=? WHERE file_id=?", now(), fileId);
}

/**
 * Marks a file's open reports reviewed without changing the file: for a report
 * that turns out to be a false alarm. Returns how many reports it closed.
 */
export async function dismissFileReports(fileId: number): Promise<number> {
  return rawRun("UPDATE file_reports SET resolved_at=? WHERE file_id=? AND resolved_at IS NULL", now(), fileId);
}

/** Admin release of any quarantined file, reported or not. */
export async function liftFileQuarantine(fileId: number): Promise<void> {
  await rawRun("UPDATE files SET quarantined = 0, version = version + 1 WHERE id = ?", fileId);
}

export type FileReportRow = {
  id: number;
  fileId: number;
  reason: string;
  createdAt: number;
  resolvedAt: number | null;
  fileName: string;
  fileKind: string;
  fileSize: number;
  quarantined: number;
  ownerId: number;
  ownerUsername: string | null;
  ownerName: string;
  reporterUsername: string | null;
  reporterName: string | null;
  /** Active public links to the file (WI-19); the admin can turn them off. */
  publicLinks: number;
};

/** Recent safety reports with the reported file, its owner and the reporter. */
export async function recentFileReports(limit = 100): Promise<FileReportRow[]> {
  return await rawAll<FileReportRow>(
    `SELECT r.id, r.file_id AS fileId, r.reason, r.created_at AS createdAt,
            r.resolved_at AS resolvedAt, f.name AS fileName, f.kind AS fileKind,
            f.size AS fileSize, f.quarantined, f.user_id AS ownerId,
            owner.username AS ownerUsername, owner.name AS ownerName,
            reporter.username AS reporterUsername, reporter.name AS reporterName,
            (SELECT COUNT(*) FROM public_code_links pl WHERE pl.file_id = f.id AND pl.revoked_at IS NULL) AS publicLinks
       FROM file_reports r
       JOIN files f ON f.id = r.file_id
       LEFT JOIN users owner ON owner.id = f.user_id
       LEFT JOIN users reporter ON reporter.id = r.reporter_id
      ORDER BY (r.resolved_at IS NOT NULL) ASC, r.created_at DESC
      LIMIT ?`,
    limit,
  );
}

/** Aggregate counts for the file safety reports dashboard. */
export async function fileReportOverview() {
  const row = await rawGet<{
    total: number;
    open: number;
    files: number;
    quarantined: number;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM file_reports) AS total,
       (SELECT COUNT(*) FROM file_reports WHERE resolved_at IS NULL) AS open,
       (SELECT COUNT(DISTINCT file_id) FROM file_reports) AS files,
       (SELECT COUNT(*) FROM files WHERE quarantined = 1) AS quarantined`,
  );
  return {
    total: row?.total ?? 0,
    open: row?.open ?? 0,
    files: row?.files ?? 0,
    quarantined: row?.quarantined ?? 0,
  };
}

export type QuarantinedFileInfo = {
  id: number;
  name: string;
  size: number;
  mimeType: string;
  userId: number;
  userName: string;
  userUsername: string | null;
  userEmail: string;
  createdAt: number;
  version: number;
};

/** List all files currently quarantined in the system for admin inspection and moderation. */
export async function listQuarantinedFiles(options?: FileListOptions): Promise<QuarantinedFileInfo[]> {
  const { limit, offset } = listBounds(options);
  return await rawAll<QuarantinedFileInfo>(
    `SELECT
       f.id,
       f.name,
       f.size,
       f.mime_type AS mimeType,
       f.user_id AS userId,
       u.name AS userName,
       u.username AS userUsername,
       u.email AS userEmail,
       f.created_at AS createdAt,
       f.version
     FROM files f
     JOIN users u ON u.id = f.user_id
     WHERE f.quarantined = 1
     ORDER BY f.created_at DESC
     LIMIT ? OFFSET ?`,
    limit,
    offset,
  );
}

/** Number of file safety reports awaiting administrator review. */
export async function openFileReportsCount(): Promise<number> {
  const row = await rawGet<{ count: number }>(
    "SELECT COUNT(*) AS count FROM file_reports WHERE resolved_at IS NULL",
  );
  return row?.count ?? 0;
}

/**
 * Calculates total bytes uploaded across all users during the current monthly billing window.
 */
export async function monthlyUploadBytes(sinceMs?: number): Promise<number> {
  const resetInfo = getMonthlyResetInfo();
  const startMs = sinceMs ?? resetInfo.startMs;
  const row = await rawGet(`SELECT COALESCE(SUM(upload_bytes),0) AS total FROM storage_months WHERE month>=?`, new Date(startMs).toISOString().slice(0,7)) as { total: number };
  return row?.total ?? 0;
}

/**
 * Counts total Class A upload mutation operations performed across all users in the current monthly window.
 */
export async function monthlyClassAOperationsCount(sinceMs?: number): Promise<number> {
  const resetInfo = getMonthlyResetInfo();
  const startMs = sinceMs ?? resetInfo.startMs;
  const row = await rawGet(`SELECT COALESCE(SUM(class_a_ops),0) AS count FROM storage_months WHERE month>=?`, new Date(startMs).toISOString().slice(0,7)) as { count: number };
  return row?.count ?? 0;
}

/**
 * Counts recent uploads by a specific user within a time window (for anti-spam rate limiting).
 */
export async function recentUserUploadsCount(
  userId: number,
  windowMs = 60 * 60 * 1000,
): Promise<number> {
  const cutoff = Date.now() - windowMs;
  const row = await rawGet(`SELECT COUNT(*) AS count FROM storage_usage_ledger WHERE user_id=? AND operation IN ('upload','overwrite') AND created_at>=?`, userId, cutoff) as { count: number };
  return row?.count ?? 0;
}

export type GlobalStorageStatus = {
  isExceeded: boolean;
  wouldExceed: boolean;
  isEmergencyPaused: boolean;
  isRateLimited?: boolean;
  pauseReason: string | null;
  monthlyBytes: number;
  monthlyLabel: string;
  activeBytes: number;
  activeLabel: string;
  activePercent: number;
  classAOperationsCount: number;
  classAMaxOps: number;
  classAPercent: number;
  maxBytes: number;
  maxLabel: string;
  percentUsed: number;
  remainingBytes: number;
  remainingLabel: string;
  resetDateFormatted: string;
  resetMs: number;
  daysRemaining: number;
  backend: "cloudflare-r2" | "local-disk";
};

/** Human-readable storage backend label shared by every admin storage surface. */
export function storageBackendLabel(
  backend: GlobalStorageStatus["backend"],
): string {
  return backend === "cloudflare-r2" ? "Cloudflare R2" : "Local Disk";
}

/** Bytes in the files table: the fallback only for a database without the global inventory row. */
async function filesTableBytes(): Promise<number> {
  return (await rawGet<{ bytes: number }>("SELECT COALESCE(SUM(size),0) AS bytes FROM files"))?.bytes ?? 0;
}

/**
 * Upload admission state for the learner Drive page: one indexed read, no
 * scan of the files table. `isExceeded` matches `globalStorageStatus`; the
 * reservation at upload time stays the authority.
 */
export async function uploadAdmissionStatus(): Promise<{ isExceeded: boolean; resetDateFormatted: string }> {
  const resetInfo = getMonthlyResetInfo();
  const row = await rawGet<{ retained: number | null; baseline: number | null; classA: number | null }>(
    `SELECT (SELECT retained_bytes FROM storage_accounts WHERE scope='global') AS retained,
       (SELECT baseline_verified FROM storage_policy_state WHERE id=1) AS baseline,
       (SELECT COALESCE(SUM(class_a_ops),0) FROM storage_months WHERE month>=?) AS classA`,
    new Date(resetInfo.startMs).toISOString().slice(0, 7),
  );
  const retained = row?.retained ?? await filesTableBytes();
  const isExceeded = isEmergencyStoragePaused() || row?.baseline !== 1
    || retained >= MAX_GLOBAL_MONTHLY_BYTES || (row?.classA ?? 0) >= MAX_GLOBAL_MONTHLY_CLASS_A_OPS;
  return { isExceeded, resetDateFormatted: resetInfo.resetDateFormatted };
}

/**
 * Calculates real-time global storage usage vs the 9.8 GB lifetime and monthly safety threshold,
 * active storage volume, and Class A operations limit. Request-memoized: the
 * admin layout and the admin overview and files pages share one computation.
 */
export const globalStorageStatus = cache(computeGlobalStorageStatus);

async function computeGlobalStorageStatus(incomingBytes = 0): Promise<GlobalStorageStatus> {
  const resetInfo = getMonthlyResetInfo();
  const [monthlyBytes, classAOps, inventory, baseline] = await Promise.all([
    monthlyUploadBytes(resetInfo.startMs),
    monthlyClassAOperationsCount(resetInfo.startMs),
    rawGet<{ retained_bytes: number }>("SELECT retained_bytes FROM storage_accounts WHERE scope='global'"),
    rawGet<{ baseline_verified: number }>("SELECT baseline_verified FROM storage_policy_state WHERE id=1"),
  ]);
  // The inventory row is authoritative; the files table is aggregated only without it.
  const totals = { bytes: inventory?.retained_bytes ?? await filesTableBytes() };
  const emergencyPaused = isEmergencyStoragePaused();
  const baselinePending = baseline?.baseline_verified !== 1;

  // Dual Storage Ceiling Check:
  // 1. Total currently stored active bytes reaches or exceeds 9.8 GB Lifetime Cap
  // 2. Cumulative monthly upload turnover exceeds 9.8 GB
  // 3. Class A write operations exceeds 900,000 / month
  const monthlyLimitExceeded = false; // R2 storage is retained GB-month, not cumulative uploaded bytes.
  const activeLimitExceeded = totals.bytes >= MAX_GLOBAL_MONTHLY_BYTES;
  const classALimitExceeded = classAOps >= MAX_GLOBAL_MONTHLY_CLASS_A_OPS;

  const wouldExceedMonthly = false;
  const wouldExceedActive =
    totals.bytes + incomingBytes >= MAX_GLOBAL_MONTHLY_BYTES;
  const wouldExceedClassA = classAOps + 1 >= MAX_GLOBAL_MONTHLY_CLASS_A_OPS;

  const isExceeded =
    emergencyPaused || baselinePending ||
    monthlyLimitExceeded ||
    activeLimitExceeded ||
    classALimitExceeded;
  const wouldExceed =
    emergencyPaused || baselinePending ||
    wouldExceedMonthly ||
    wouldExceedActive ||
    wouldExceedClassA;

  let pauseReason: string | null = null;
  if (emergencyPaused) {
    pauseReason = "Storage has been manually locked by an administrator.";
  } else if (baselinePending) {
    pauseReason = "Storage awaits administrator verification of its existing inventory and billing usage.";
  } else if (activeLimitExceeded || wouldExceedActive) {
    pauseReason = `Retained Storage Capacity (${formatBytes(MAX_GLOBAL_MONTHLY_BYTES)}) has been reached. All uploads from users and admins are blocked to protect storage capacity.`;
  } else if (monthlyLimitExceeded || wouldExceedMonthly) {
    pauseReason = `Monthly upload capacity limit (${formatBytes(MAX_GLOBAL_MONTHLY_BYTES)}) has been reached to protect storage capacity.`;
  } else if (classALimitExceeded || wouldExceedClassA) {
    pauseReason = `Monthly write operations limit (${MAX_GLOBAL_MONTHLY_CLASS_A_OPS.toLocaleString()} requests) reached to protect storage capacity.`;
  }

  // Active storage percentage vs 9.8 GB lifetime limit
  const activePercent = Math.min(100, (totals.bytes / MAX_GLOBAL_MONTHLY_BYTES) * 100);
  const volumePercent = activePercent;
  const percentUsed = Math.min(100, Math.max(volumePercent, activePercent));
  const remainingBytes = Math.max(
    0,
    MAX_GLOBAL_MONTHLY_BYTES - totals.bytes,
  );

  const classAPercent = Math.min(
    100,
    (classAOps / MAX_GLOBAL_MONTHLY_CLASS_A_OPS) * 100,
  );

  return {
    isExceeded,
    wouldExceed,
    isEmergencyPaused: emergencyPaused,
    pauseReason,
    monthlyBytes,
    monthlyLabel: formatBytes(monthlyBytes),
    activeBytes: totals.bytes,
    activeLabel: formatBytes(totals.bytes),
    activePercent,
    classAOperationsCount: classAOps,
    classAMaxOps: MAX_GLOBAL_MONTHLY_CLASS_A_OPS,
    classAPercent,
    maxBytes: MAX_GLOBAL_MONTHLY_BYTES,
    maxLabel: formatBytes(MAX_GLOBAL_MONTHLY_BYTES),
    percentUsed,
    remainingBytes,
    remainingLabel: formatBytes(remainingBytes),
    resetDateFormatted: resetInfo.resetDateFormatted,
    resetMs: resetInfo.resetMs,
    daysRemaining: resetInfo.daysRemaining,
    backend: await getStorageBackendName(),
  };
}
