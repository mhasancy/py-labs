/**
 * Limits of one upload batch. Client-safe: no server imports.
 *
 * The uploader alone enforces these two: every file is its own request, so the
 * server never sees a batch. The server enforces the per-file, storage and
 * hourly limits (docs/IMPLEMENTATION_STORAGE.md).
 */
export const MAX_FILES_PER_BATCH = 10;
export const MAX_BATCH_BYTES = 25 * 1024 * 1024;
export const BATCH_LIMIT_LABEL = "25 MB";
