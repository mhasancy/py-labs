import "server-only";
import { rawBatch, rawGet, rawRun } from "@/db/client";
import {
  ALLOWED_EXTENSIONS,
  deleteObject,
  describeExtension,
  formatBytes,
  isEmergencyStoragePaused,
  MAX_FILE_BYTES,
  putObjectAtKey,
  sanitizeName,
  uploadPolicy,
} from "@/lib/storage";
import { boundedUploadStream, type UploadRefused } from "@/lib/upload-stream";

export type StorageWrite = {
  userId: number; name: string; mimeType: string; kind: string; size: number;
  body: Uint8Array | ReadableStream<Uint8Array> | (() => ReadableStream<Uint8Array>);
  fileId?: number; expectedVersion?: number;
  /** Drive folder of a new file, already normalized ('' is the top). An overwrite keeps the file's folder. */
  folder?: string;
};
export class StorageError extends Error {}

export type StorageAdmissionResult =
  | { ok: true; file: { id: number; version: number }; name: string }
  // `stop`: the next file of a batch would be refused for the same reason.
  | { ok: false; message: string; status: number; stop?: boolean };

export function storageErrorMessage(error: unknown): string {
  let message = "";
  let current: unknown = error;
  for (let depth = 0; depth < 8 && current instanceof Error; depth++) { message += ` ${current.message}`; current = current.cause; }
  if (/storage_reconciliation_required/.test(message)) return "Storage awaits administrator verification of its existing inventory and billing usage.";
  if (/storage_version_conflict/.test(message)) return "This file changed in another tab. Reload it before saving, or save a copy.";
  if (/storage_hourly_operations/.test(message)) return "The 30 saves/uploads per hour limit has been reached. Try again later.";
  if (/storage_(user|global)_quota/.test(message)) return "Storage capacity is full, including uploads or deletions still being processed.";
  if (/storage_monthly_operations/.test(message)) return "Monthly storage operation capacity is full. Try again next month.";
  if (error instanceof StorageError) return error.message;
  console.error(JSON.stringify({ event: "storage_write_failed" }));
  return "Storage is temporarily unavailable. Your existing file is unchanged; retry later.";
}

/** Reservation and completion are each one atomic SQL statement. No transaction spans R2. */
export async function writeFileWithReservation(input: StorageWrite): Promise<{ id: number; version: number }> {
  if (isEmergencyStoragePaused()) throw new StorageError("Storage has been paused by an administrator.");
  if (!Number.isSafeInteger(input.size) || input.size < 0 || input.size > MAX_FILE_BYTES) throw new StorageError(`File exceeds the ${formatBytes(MAX_FILE_BYTES)} limit.`);
  if (input.fileId != null && (!Number.isSafeInteger(input.expectedVersion) || input.expectedVersion! < 1)) throw new StorageError("Reload this file before saving to obtain its current version.");
  const reservationId = crypto.randomUUID();
  const key = `pq-${crypto.randomUUID()}`;
  const now = Date.now();
  await rawRun(`INSERT INTO storage_reservations(reservation_id,user_id,object_key,size_bytes,file_id,expected_version,name,mime_type,kind,created_at,expires_at,folder)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`, reservationId,input.userId,key,input.size,input.fileId ?? null,input.expectedVersion ?? null,input.name,input.mimeType,input.kind,now,now+900_000,input.folder ?? ""); // 15 minutes: a 25 MiB body on a slow phone.
  try {
    // Native R2 accepts a File stream with its known length. No whole-file Buffer allocation.
    await putObjectAtKey(key, typeof input.body === "function" ? input.body() : input.body, input.mimeType);
    const changed = await rawGet<{ reservation_id: string }>("UPDATE storage_reservations SET status='complete' WHERE reservation_id=? AND status='reserved' RETURNING reservation_id", reservationId);
    if (!changed) throw new StorageError("Upload reservation expired. Retry saving.");
    const file = await rawGet<{ id: number; version: number }>("SELECT id,version FROM files WHERE storage_key=? AND user_id=?",key,input.userId);
    if (!file) throw new Error("Storage completion missing metadata");
    return file;
  } catch (error) {
    // Admission pre-created the deletion outbox. Even if this update fails, cron can recover.
    await rawRun("UPDATE storage_reservations SET status='cleanup' WHERE reservation_id=? AND status='reserved'",reservationId).catch(() => undefined);
    throw error;
  }
}

/**
 * Unified Storage Admission boundary.
 *
 * Enforces emergency pause, name sanitization, the operator-approved 56-extension
 * allowlist, size limits, and stream bounding before delegating to atomic capacity
 * reservation and durable storage PUT.
 */
export async function admitAndSaveFile(
  input: {
    userId: number;
    rawName: string;
    size: number;
    body: Uint8Array | ReadableStream<Uint8Array> | (() => ReadableStream<Uint8Array>);
    fileId?: number;
    expectedVersion?: number;
    folder?: string;
  },
  writer: (params: StorageWrite) => Promise<{ id: number; version: number }> = writeFileWithReservation,
): Promise<StorageAdmissionResult> {
  if (isEmergencyStoragePaused()) {
    return { ok: false, message: "Storage has been paused by an administrator.", status: 503 };
  }

  let name: string;
  try {
    name = sanitizeName(input.rawName);
  } catch {
    return { ok: false, message: "Invalid filename.", status: 400 };
  }

  const description = describeExtension(name);
  const policy = uploadPolicy(name);
  if (!description || !policy.allowed) {
    return {
      ok: false,
      message: policy.reason ?? `That file type is not accepted. Allowed: ${ALLOWED_EXTENSIONS.join(" ")}`,
      status: 415,
    };
  }

  if (!Number.isSafeInteger(input.size) || input.size < 1 || input.size > MAX_FILE_BYTES) {
    return {
      ok: false,
      message: `That file is ${formatBytes(input.size || 0)}. The limit is ${formatBytes(MAX_FILE_BYTES)} per file.`,
      status: 413,
    };
  }

  let refusal: UploadRefused | undefined;
  let streamBody: Uint8Array | (() => ReadableStream<Uint8Array>);
  if (input.body instanceof Uint8Array) {
    streamBody = input.body;
  } else {
    streamBody = () => {
      const raw = typeof input.body === "function" ? input.body() : input.body;
      if (raw instanceof Uint8Array) {
        throw new Error("Unexpected byte array in stream intake");
      }
      return boundedUploadStream(raw, input.size, (refused) => {
        refusal = refused;
      });
    };
  }

  try {
    const file = await writer({
      userId: input.userId,
      name,
      mimeType: description.mime,
      kind: description.kind,
      size: input.size,
      body: streamBody,
      fileId: input.fileId,
      expectedVersion: input.expectedVersion,
      ...(input.folder ? { folder: input.folder } : {}),
    });
    return { ok: true, file, name };
  } catch (error) {
    if (typeof input.body !== "function" && !(input.body instanceof Uint8Array)) {
      await input.body.cancel().catch(() => undefined);
    }
    if (refusal) {
      return { ok: false, message: refusal.userMessage, status: 409 };
    }
    return { ok: false, message: storageErrorMessage(error), status: 409, stop: true };
  }
}

/** Durable trigger queues the key before the row or a parent account disappears. */
export async function deleteFileWithReconciliation(userId: number, fileId: number): Promise<boolean> {
  const deleted = await rawGet<{ id: number; storage_key: string }>("DELETE FROM files WHERE id=? AND user_id=? RETURNING id,storage_key",fileId,userId);
  if (!deleted) return false;
  // The BEFORE DELETE trigger already queued durable hourly cleanup. Release
  // the storage and the quota immediately when the bucket cooperates, so a
  // user-visible delete is not held hostage to the next sweep. Any failure
  // leaves the queued row unreconciled for the cron path, never a false
  // success, and no database work is held across the object deletion.
  try {
    await deleteObject(deleted.storage_key);
    await rawBatch([
      {sql:"DELETE FROM storage_objects WHERE object_key=? AND NOT EXISTS(SELECT 1 FROM files WHERE storage_key=?)",params:[deleted.storage_key,deleted.storage_key]},
      {sql:"UPDATE orphan_cleanup_queue SET reconciled=1,failed=0,cleaned_at=?,lease_until=0,lease_token=NULL WHERE object_key=?",params:[Date.now(),deleted.storage_key]},
    ]);
  } catch {
    console.error(JSON.stringify({ event: "storage_inline_cleanup_deferred" }));
  }
  return true;
}

/** Counts `count` object reads (Class B) in one write; the Playground's Files panel reads a folder's small files as one batch. */
export async function recordStorageRead(count = 1): Promise<void> {
  const reads = Math.max(1, Math.min(100, Math.trunc(count)));
  // Atomic durable counter rather than one D1 row per download at 10k-user scale.
  const admitted = await rawGet<{class_b_ops:number}>(`INSERT INTO storage_months(month,class_b_ops) SELECT ?,? WHERE EXISTS(SELECT 1 FROM storage_policy_state WHERE id=1 AND baseline_verified=1)
    ON CONFLICT(month) DO UPDATE SET class_b_ops=class_b_ops+excluded.class_b_ops WHERE class_b_ops+excluded.class_b_ops<=9000000 RETURNING class_b_ops`,new Date().toISOString().slice(0,7),reads);
  if (!admitted) throw new StorageError("Downloads are paused pending storage verification or monthly operation capacity.");
}
