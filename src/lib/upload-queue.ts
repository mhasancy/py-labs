/** The uploader's checks and one-at-a-time queue, apart from React so they can be tested. */
import { BATCH_LIMIT_LABEL, MAX_BATCH_BYTES, MAX_FILES_PER_BATCH } from "@/lib/upload-limits";

type Candidate = { name: string; size: number };

export type UploadOutcome = { ok: boolean; message: string; status: number; stop?: boolean };

export type QueueItem = Candidate & {
  state: "waiting" | "uploading" | "done" | "refused" | "unsent";
  message?: string;
};

export const formatUploadSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const extensionOf = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
};

/** Why the whole selection is refused before anything is sent, or null. */
export function selectionProblem(files: Candidate[], extensions: string[]): string | null {
  if (files.length > MAX_FILES_PER_BATCH) {
    return `You chose ${files.length} files. Upload at most ${MAX_FILES_PER_BATCH} at a time.`;
  }
  for (const file of files) {
    const named = files.length > 1 ? `${file.name}: ` : "";
    if (!extensions.includes(extensionOf(file.name))) {
      return `${named}That file type is not accepted. Allowed: ${extensions.join(" ")}`;
    }
    if (file.size === 0) return `${named}That file is empty.`;
  }
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > MAX_BATCH_BYTES) {
    const subject = files.length === 1 ? "That file is" : `These ${files.length} files add up to`;
    return `${subject} ${formatUploadSize(total)}. Upload at most ${BATCH_LIMIT_LABEL} at a time.`;
  }
  return null;
}

/** Answers that would refuse every later file too: signed out, quota, rate limit or pause. */
const stopsQueue = (outcome: UploadOutcome) =>
  !outcome.ok && (outcome.stop === true || [401, 403, 413, 429, 503].includes(outcome.status));

/** Sends one file after another. `onChange` gets the rows and, after a file finishes, that row. */
export async function runUploadQueue<File extends Candidate>(
  files: File[],
  send: (file: File) => Promise<UploadOutcome>,
  onChange: (items: QueueItem[], finished?: QueueItem) => void,
): Promise<QueueItem[]> {
  let items: QueueItem[] = files.map((file) => ({ name: file.name, size: file.size, state: "waiting" }));
  const set = (index: number, patch: Partial<QueueItem>) => {
    items = items.map((item, i) => (i === index ? { ...item, ...patch } : item));
    return items[index];
  };
  for (let index = 0; index < files.length; index++) {
    set(index, { state: "uploading" });
    onChange(items);
    let outcome: UploadOutcome;
    try {
      outcome = await send(files[index]);
    } catch {
      outcome = { ok: false, status: 0, message: "Upload failed. Please retry." };
    }
    const finished = set(index, { state: outcome.ok ? "done" : "refused", message: outcome.message });
    const stopped = stopsQueue(outcome);
    if (stopped) items = items.map((item) => (item.state === "waiting" ? { ...item, state: "unsent" } : item));
    onChange(items, finished);
    if (stopped) break;
  }
  return items;
}

export function queueSummary(items: QueueItem[]): string {
  const count = (state: QueueItem["state"]) => items.filter((item) => item.state === state).length;
  const done = count("done");
  if (items.length === 1) return items[0].message ?? "";
  if (done === items.length) return `${done} files uploaded.`;
  const refused = count("refused");
  const unsent = count("unsent");
  return [
    `${done} of ${items.length} files uploaded.`,
    refused ? `${refused} refused.` : "",
    unsent ? `${unsent} not sent.` : "",
  ].filter(Boolean).join(" ");
}
