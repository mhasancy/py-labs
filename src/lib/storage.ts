/**
 * Local disk storage for uploaded files.
 *
 * Everything here is free and self-hosted on purpose: bytes go to a directory
 * on the same machine that runs the app, and the metadata row lives in the same
 * SQLite file as the rest of the data. No object store, no bucket, no billing
 * account. A backup is `cp -r` of two things — the database file and the storage
 * directory.
 *
 * The trade-off worth stating: this does not survive an ephemeral filesystem. If
 * the app is ever deployed to a platform with a read-only or disposable disk,
 * `STORAGE_DIR` needs to point at a mounted volume, and only the two functions
 * at the bottom of this file would change to swap in another backend.
 */
import "server-only";

/** Per-file ceiling. Big enough for a notebook or a dataset, small enough to stream. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Per-account ceiling, so one learner cannot fill the disk. */
export const MAX_TOTAL_BYTES = 100 * 1024 * 1024;

/**
 * Global safety ceiling for all uploads per monthly billing cycle (9.8 GB).
 * Pauses uploads across all users when exceeded to protect Cloudflare R2 / free storage tiers (10 GB free).
 */
export const MAX_GLOBAL_MONTHLY_BYTES = 9.8 * 1024 * 1024 * 1024;

/** Maximum uploads allowed per user per hour to prevent Class A operation exhaustion. */
export const MAX_UPLOADS_PER_USER_PER_HOUR = 30;

/** Safety cap for monthly Class A (mutation/write) requests (Cloudflare free tier is 1,000,000). */
export const MAX_GLOBAL_MONTHLY_CLASS_A_OPS = 900_000;

/** Checks if manual emergency storage pause is enabled via environment variable. */
export function isEmergencyStoragePaused(): boolean {
  return (
    process.env.STORAGE_PAUSED === "true" ||
    process.env.PAUSE_STORAGE === "true" ||
    process.env.STORAGE_LOCKED === "true"
  );
}

/**
 * Calculates current UTC monthly billing window and the exact next reset timestamp.
 */
export function getMonthlyResetInfo() {
  const now = new Date();
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0),
  );
  const reset = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0),
  );
  const diffMs = reset.getTime() - now.getTime();
  const daysRemaining = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

  const resetDateFormatted = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(reset);

  return {
    startMs: start.getTime(),
    resetMs: reset.getTime(),
    daysRemaining,
    resetDateFormatted,
  };
}

/**
 * Extensions allowed. An allow-list, not a block-list: anything not named here
 * is refused. The list covers what a Python learner actually needs to keep —
 * source, web files, notebooks, data, notes, office documents, images and
 * archives. Downloads are always served as attachments; nothing uploaded here
 * is executed or rendered by MahadiLabs.
 */
const ALLOWED = new Map<string, { mime: string; kind: FileKind }>([
  [".py", { mime: "text/x-python", kind: "code" }],
  [".ipynb", { mime: "application/x-ipynb+json", kind: "code" }],
  [".html", { mime: "text/html", kind: "code" }],
  [".htm", { mime: "text/html", kind: "code" }],
  [".xhtml", { mime: "application/xhtml+xml", kind: "code" }],
  [".shtml", { mime: "text/html", kind: "code" }],
  [".css", { mime: "text/css", kind: "code" }],
  [".scss", { mime: "text/x-scss", kind: "code" }],
  [".sass", { mime: "text/x-sass", kind: "code" }],
  [".less", { mime: "text/x-less", kind: "code" }],
  [".txt", { mime: "text/plain", kind: "text" }],
  [".md", { mime: "text/markdown", kind: "text" }],
  [".csv", { mime: "text/csv", kind: "data" }],
  [".tsv", { mime: "text/tab-separated-values", kind: "data" }],
  [".json", { mime: "application/json", kind: "data" }],
  [".yaml", { mime: "text/yaml", kind: "data" }],
  [".yml", { mime: "text/yaml", kind: "data" }],
  [".toml", { mime: "text/plain", kind: "data" }],
  [".sql", { mime: "text/plain", kind: "data" }],
  [".log", { mime: "text/plain", kind: "text" }],
  [".pdf", { mime: "application/pdf", kind: "doc" }],
  [".doc", { mime: "application/msword", kind: "doc" }],
  [".docx", { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", kind: "doc" }],
  [".docm", { mime: "application/vnd.ms-word.document.macroEnabled.12", kind: "doc" }],
  [".dot", { mime: "application/msword", kind: "doc" }],
  [".dotx", { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.template", kind: "doc" }],
  [".dotm", { mime: "application/vnd.ms-word.template.macroEnabled.12", kind: "doc" }],
  [".odt", { mime: "application/vnd.oasis.opendocument.text", kind: "doc" }],
  [".rtf", { mime: "application/rtf", kind: "doc" }],
  [".pages", { mime: "application/vnd.apple.pages", kind: "doc" }],
  [".xls", { mime: "application/vnd.ms-excel", kind: "doc" }],
  [".xlsx", { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", kind: "doc" }],
  [".xlsm", { mime: "application/vnd.ms-excel.sheet.macroEnabled.12", kind: "doc" }],
  [".xlsb", { mime: "application/vnd.ms-excel.sheet.binary.macroEnabled.12", kind: "doc" }],
  [".xlt", { mime: "application/vnd.ms-excel", kind: "doc" }],
  [".xltx", { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.template", kind: "doc" }],
  [".xltm", { mime: "application/vnd.ms-excel.template.macroEnabled.12", kind: "doc" }],
  [".ods", { mime: "application/vnd.oasis.opendocument.spreadsheet", kind: "doc" }],
  [".ppt", { mime: "application/vnd.ms-powerpoint", kind: "doc" }],
  [".pptx", { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", kind: "doc" }],
  [".pptm", { mime: "application/vnd.ms-powerpoint.presentation.macroEnabled.12", kind: "doc" }],
  [".pps", { mime: "application/vnd.ms-powerpoint", kind: "doc" }],
  [".ppsx", { mime: "application/vnd.openxmlformats-officedocument.presentationml.slideshow", kind: "doc" }],
  [".ppsm", { mime: "application/vnd.ms-powerpoint.slideshow.macroEnabled.12", kind: "doc" }],
  [".pot", { mime: "application/vnd.ms-powerpoint", kind: "doc" }],
  [".potx", { mime: "application/vnd.openxmlformats-officedocument.presentationml.template", kind: "doc" }],
  [".potm", { mime: "application/vnd.ms-powerpoint.template.macroEnabled.12", kind: "doc" }],
  [".odp", { mime: "application/vnd.oasis.opendocument.presentation", kind: "doc" }],
  [".png", { mime: "image/png", kind: "image" }],
  [".jpg", { mime: "image/jpeg", kind: "image" }],
  [".jpeg", { mime: "image/jpeg", kind: "image" }],
  [".gif", { mime: "image/gif", kind: "image" }],
  [".webp", { mime: "image/webp", kind: "image" }],
  [".svg", { mime: "image/svg+xml", kind: "image" }],
  [".zip", { mime: "application/zip", kind: "archive" }],
  [".rar", { mime: "application/vnd.rar", kind: "archive" }],
]);

export type FileKind =
  "code" | "text" | "data" | "doc" | "image" | "archive" | "other";

export const ALLOWED_EXTENSIONS = [...ALLOWED.keys()].sort();

/**
 * Strips a submitted filename down to something safe to show and to send in a
 * Content-Disposition header. Path separators go, control characters go, and the
 * result is length-capped. The name is only ever metadata — it never touches the
 * filesystem, because the file on disk is named by its random key.
 */
export function sanitizeName(input: string): string {
  const base = input.split(/[\\/]/).pop() ?? "file";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f"]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || "file").slice(0, 120);
}

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
}

export function describeExtension(name: string) {
  return ALLOWED.get(extensionOf(name));
}

/** Human-readable size. Used in the UI and in the admin console. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/* ------------------------------------------------- the swappable backend */

/**
 * When R2 credentials are present, files go to Cloudflare R2 via the
 * S3-compatible API. Otherwise the original local-disk backend is used,
 * so a developer can still run without any cloud account.
 */
type R2Metadata = { size: number; httpMetadata?: { contentType?: string } };
type R2Body = R2Metadata & { body: ReadableStream<Uint8Array> };
type R2BucketBinding = {
  put(
    key: string,
    value: Uint8Array,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>;
  head(key: string): Promise<R2Metadata | null>;
  get(key: string): Promise<R2Body | null>;
  delete(key: string): Promise<void>;
};

async function resolveR2(): Promise<R2BucketBinding | undefined> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = getCloudflareContext();
    return (env as { BUCKET?: R2BucketBinding }).BUCKET;
  } catch {
    return undefined;
  }
}

export async function isR2Configured(): Promise<boolean> {
  return (await resolveR2()) !== undefined;
}

export async function getStorageBackendName(): Promise<
  "cloudflare-r2" | "local-disk"
> {
  return (await isR2Configured()) ? "cloudflare-r2" : "local-disk";
}

/* ---- Local-disk backend (fallback) ---- */

async function localPaths(key: string): Promise<{ root: string; target: string }> {
  if (!/^[a-z0-9-]+$/i.test(key)) {
    throw new Error("Invalid storage key.");
  }
  const path = await import("node:path");
  const root = process.env.STORAGE_DIR
    ? path.resolve(process.env.STORAGE_DIR)
    : path.join(process.cwd(), "storage", "uploads");
  return { root, target: path.join(root, key) };
}

/* ---- Unified interface ---- */

/** Writes bytes and returns the key needed to read them back. */
export async function putObject(
  bytes: Uint8Array,
  mimeType?: string,
): Promise<string> {
  const key = `${Date.now().toString(36)}-${crypto.randomUUID()}`;
  const r2 = await resolveR2();

  if (r2) {
    await r2.put(key, bytes, {
      httpMetadata: { contentType: mimeType || "application/octet-stream" },
    });
  } else {
    const { mkdir, writeFile } = await import("node:fs/promises");
    const { root, target } = await localPaths(key);
    await mkdir(root, { recursive: true });
    await writeFile(target, bytes);
  }

  return key;
}

export async function objectExists(key: string): Promise<boolean> {
  const r2 = await resolveR2();
  if (r2) {
    try {
      return (await r2.head(key)) !== null;
    } catch {
      return false;
    }
  }
  try {
    const { stat } = await import("node:fs/promises");
    const info = await stat((await localPaths(key)).target);
    return info.isFile();
  } catch {
    return false;
  }
}

/**
 * Returns one web stream shape for both R2 and the local development fallback.
 */
export async function readObject(
  key: string,
): Promise<{ body: ReadableStream<Uint8Array>; size?: number } | null> {
  const r2 = await resolveR2();
  if (r2) {
    const object = await r2.get(key);
    return object ? { body: object.body, size: object.size } : null;
  }

  try {
    const [{ createReadStream }, { Readable }] = await Promise.all([
      import("node:fs"),
      import("node:stream"),
    ]);
    const stream = createReadStream((await localPaths(key)).target);
    return {
      body: Readable.toWeb(stream) as ReadableStream<Uint8Array>,
    };
  } catch {
    return null;
  }
}

export async function deleteObject(key: string): Promise<void> {
  const r2 = await resolveR2();
  if (r2) {
    try {
      await r2.delete(key);
    } catch {
      // Already gone.
    }
    return;
  }
  try {
    const { unlink } = await import("node:fs/promises");
    await unlink((await localPaths(key)).target);
  } catch {
    // Already gone. The metadata row is the source of truth for what exists, so
    // a missing file is not worth failing a delete over.
  }
}

