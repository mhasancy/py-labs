"use client";

import { fileExtensionIcon } from "@/lib/file-kind-meta";
import { useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FolderUp,
  Plus,
  UploadCloud,
  X,
} from "lucide-react";
import { joinFolder, normalizeFolder } from "@/lib/drive-folders";
import { Button, Spinner } from "@/components/ui";
import { useRouter } from "next/navigation";
import { BATCH_LIMIT_LABEL, MAX_FILES_PER_BATCH } from "@/lib/upload-limits";
import { formatUploadSize, queueSummary, runUploadQueue, selectionProblem, type QueueItem, type UploadOutcome } from "@/lib/upload-queue";

type FileUploaderProps = {
  extensions: string[];
  /** The Drive folder new files go into ('' is the top). */
  folder?: string;
  isGlobalLimitReached?: boolean;
  globalResetDate?: string;
};

const ROW_STATE = {
  waiting: { label: "Waiting", className: "text-muted-foreground" },
  uploading: { label: "Uploading", className: "text-warning-text" },
  done: { label: "Done", className: "text-success-text" },
  refused: { label: "Refused", className: "text-danger-text" },
  unsent: { label: "Not sent", className: "text-muted-foreground" },
} as const;

/** Extension without the dot, shown in capitals on the tile: "PY", "PDF". */
const extensionLabel = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
};

/**
 * A file as a thumbnail tile. The picture is an icon for its type, never a
 * preview of its bytes: uploads are never rendered in the app origin.
 */
function FileTile({ name, size, children, action }: { name: string; size: number; children?: React.ReactNode; action?: React.ReactNode }) {
  const extension = extensionLabel(name);
  const Icon = fileExtensionIcon(extension);
  return (
    <li className="relative flex w-32 flex-col items-center gap-1 rounded-md border border-border-subtle bg-card p-2 pt-3 text-center" title={name}>
      <Icon className="size-6 text-primary-text" aria-hidden="true" />
      {extension ? <span className="text-sm font-semibold uppercase text-muted-foreground">{extension}</span> : null}
      <span className="line-clamp-2 w-full text-sm break-all">{name}</span>
      <span className="text-sm tabular-nums text-muted-foreground">{formatUploadSize(size)}</span>
      {children}
      {action}
    </li>
  );
}

/** The folders a file came from when a whole folder was chosen: "trip/data" for trip/data/a.csv, '' otherwise. */
export function pickedFolder(file: File): string {
  const relative = file.webkitRelativePath ?? "";
  const slash = relative.lastIndexOf("/");
  return slash > 0 ? relative.slice(0, slash) : "";
}

/** One raw-body request per file, into `folder` and the folders it was chosen with. */
async function sendFile(file: File, folder: string): Promise<UploadOutcome> {
  const target = normalizeFolder(joinFolder(folder, pickedFolder(file))) ?? folder;
  const result = await fetch("/api/files/upload", { method: "POST", headers: { "X-File-Name": encodeURIComponent(file.name), "X-File-Folder": encodeURIComponent(target) }, body: file, credentials: "same-origin" });
  const body: unknown = await result.json();
  if (!body || typeof body !== "object" || !("ok" in body) || !("message" in body) || typeof body.message !== "string") throw new Error("Invalid upload response");
  return { ok: body.ok === true && result.ok, message: body.message, status: result.status, stop: "stop" in body && body.stop === true };
}

/**
 * `@/lib/storage` is server-only, so the extension list arrives as a prop. The
 * checks here save a round trip and hold the batch limits; the server stays the
 * only authority on what each file may be.
 */
export function FileUploader({
  extensions,
  folder = "",
  isGlobalLimitReached = false,
  globalResetDate,
}: FileUploaderProps) {
  const [state,setState] = useState<{ok:boolean;message?:string}>({ok:false});
  const [isPending,setPending] = useState(false);
  const router=useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  // React has no prop for a folder picker; the attribute is set once on the element.
  useEffect(() => {
    folderInputRef.current?.setAttribute("webkitdirectory", "");
    folderInputRef.current?.setAttribute("directory", "");
  }, []);
  const [chosen, setChosen] = useState<File[]>([]);
  const [rows, setRows] = useState<QueueItem[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const locked = isGlobalLimitReached || isPending;

  // A settled success or failure message disappears on its own: it is feedback
  // for the upload that just finished, not a permanent part of the card. The
  // in-flight messages never auto-dismiss, and the file rows stay.
  useEffect(() => {
    if (isPending || (!localError && !state.message)) return;
    const timer = window.setTimeout(() => {
      setLocalError(null);
      setState({ ok: false });
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [isPending, localError, state.message]);

  // New picks join the files already chosen (the same file twice counts once),
  // so a learner can build a batch from several folders and drop any of them.
  const accept = (files: FileList | null, wholeFolder = false) => {
    if (!files?.length) return;
    const key = (file: File) => `${pickedFolder(file)}/${file.name}:${file.size}:${file.lastModified}`;
    const have = new Set(chosen.map(key));
    let picked = Array.from(files).filter((file) => !have.has(key(file)));
    // A folder brings everything in it; files of other types and empty files stay behind instead of refusing the batch.
    let skipped = 0;
    if (wholeFolder) {
      const usable = picked.filter((file) => file.size > 0 && extensions.includes(file.name.slice(file.name.lastIndexOf(".")).toLowerCase()) && file.name.includes("."));
      skipped = picked.length - usable.length;
      picked = usable;
    }
    const joined = [...chosen, ...picked];
    // The batch holds MAX_FILES_PER_BATCH; extra picks are left out, not refused as a whole.
    const next = joined.slice(0, MAX_FILES_PER_BATCH);
    const left = joined.length - next.length;
    setChosen(next);
    setRows([]);
    const notes = [
      left ? `Only ${MAX_FILES_PER_BATCH} files fit in one upload: ${left} left out. Upload again for the rest.` : "",
      skipped ? `${skipped} file${skipped === 1 ? "" : "s"} of other types left out.` : "",
    ].filter(Boolean).join(" ");
    setState(notes ? { ok: false, message: notes } : { ok: false });
    setLocalError(selectionProblem(next, extensions));
    // Let the picker offer the same file again after it is removed.
    if (inputRef.current) inputRef.current.value = "";
    if (folderInputRef.current) folderInputRef.current.value = "";
  };

  const remove = (index: number) => {
    const next = chosen.filter((_, at) => at !== index);
    setChosen(next);
    setRows([]);
    setLocalError(next.length ? selectionProblem(next, extensions) : null);
  };

  const clear = () => {
    setChosen([]);
    setRows([]);
    setLocalError(null);
    formRef.current?.reset();
  };

  const upload = async () => {
    setLocalError(null);
    setPending(true);
    setState({ ok: true, message: "Uploading…" });
    const items = await runUploadQueue(chosen, (file) => sendFile(file, folder), (next, finished) => {
      setRows(next);
      // One announcement per finished file; the summary replaces the last one.
      if (finished) setState({ ok: finished.state === "done", message: finished.state === "done" ? `${finished.name} uploaded.` : `${finished.name}: ${finished.message}` });
    });
    const complete = items.every((item) => item.state === "done");
    setState({ ok: complete, message: queueSummary(items) });
    setPending(false);
    formRef.current?.reset();
    // Keep only what still needs sending, so a retry cannot upload a file twice.
    setChosen(chosen.filter((_, index) => items[index].state !== "done"));
    setRows(complete ? [] : items);
    if (items.some((item) => item.state === "done")) router.refresh();
  };

  // A successful batch leaves the picker empty and ready for the next one.
  const showStatus = localError ?? state.message ?? null;
  const failed = Boolean(localError) || (!isPending && state.message ? !state.ok : false);
  const total = chosen.reduce((sum, file) => sum + file.size, 0);
  const full = chosen.length >= MAX_FILES_PER_BATCH;

  // Status is always color-coded: red for a refusal, green for success, amber
  // while a batch is in flight, readable at a glance. A settled message also
  // keeps breathing room below the Upload button.
  const status = showStatus ? (
    <p
      className={`mt-3 flex items-start gap-2 rounded-md border px-3 py-2 text-sm font-medium ${
        isPending
          ? "border-warning-border bg-warning-subtle text-warning-text"
          : failed
            ? "border-danger-border bg-danger-subtle text-danger-text"
            : "border-success-border bg-success-subtle text-success-text"
      }`}
      role={failed ? "alert" : "status"}
      data-testid="text-upload-status"
    >
      {isPending ? (
        <Spinner className="size-3.5 mt-0.5 shrink-0" />
      ) : failed ? (
        <AlertTriangle className="size-3.5 mt-0.5 shrink-0" />
      ) : (
        <CheckCircle2 className="size-3.5 mt-0.5 shrink-0" />
      )}
      {showStatus}
    </p>
  ) : null;

  return (
    <div className="space-y-4">
      {isGlobalLimitReached ? (
        <div
          className="flex items-start gap-2 rounded-md border border-danger-border bg-danger-subtle p-4 text-sm text-danger-text"
          role="alert"
          data-testid="alert-storage-paused"
        >
          <AlertTriangle className="size-4 mt-0.5 shrink-0 text-danger-text" />
          <div className="space-y-1">
            <p className="font-semibold">Storage capacity or operation limit reached</p>
            <p className="text-danger-text">
              Uploads from all users are temporarily paused to protect the free storage allocation.
              Capacity becomes available after confirmed deletion; monthly operation limits reset {globalResetDate ? `on ${globalResetDate}` : "next month"}. An administrator must lift an emergency pause.
            </p>
          </div>
        </div>
      ) : null}

      <form
        ref={formRef}
        onSubmit={(event) => {
          event.preventDefault();
          if(locked) return;
          if(!chosen.length){setLocalError("Choose a file.");return;}
          const problem=selectionProblem(chosen,extensions); if(problem){setLocalError(problem);return;}
          void upload();
        }}
        className="space-y-3"
      >
        <div className="space-y-3">
          {/* One area: empty, it is the picker; with files, it lists them (remove
              each, add more up to MAX_FILES_PER_BATCH); while sending, their states.
              Dropping works in every state but a running batch. */}
          <div
            onDragOver={(event) => {
              // Always accept the drag, so a drop is ours and never opens the file.
              event.preventDefault();
              if (!locked && !full) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              // Always cancel, so a drop during a batch does not open the file.
              event.preventDefault();
              setDragging(false);
              if (!locked) accept(event.dataTransfer.files);
            }}
            className={
              isGlobalLimitReached
                ? "rounded-lg border-2 border-dashed border-border-subtle px-4 py-group text-center opacity-60"
                : dragging
                  ? "rounded-lg border-2 border-dashed border-primary bg-primary-subtle px-4 py-group transition-colors"
                  : "rounded-lg border-2 border-dashed border-input px-4 py-group transition-colors focus-within:border-primary hover:border-muted-foreground"
            }
            data-testid="dropzone"
          >
            {rows.length ? (
              <ul className="flex flex-wrap gap-3" aria-label="Upload progress" data-testid="list-upload-queue">
                {rows.map((row, index) => (
                  <FileTile key={`${index}-${row.name}`} name={row.name} size={row.size}>
                    <span className={`text-sm font-medium ${ROW_STATE[row.state].className}`}>{ROW_STATE[row.state].label}</span>
                    {row.state === "refused" ? <span className="line-clamp-3 text-sm text-danger-text" title={row.message}>{row.message}</span> : null}
                  </FileTile>
                ))}
              </ul>
            ) : chosen.length ? (
              <div className="space-y-3">
                <ul className="flex flex-wrap gap-3" aria-label="Files to upload" data-testid="list-chosen-files">
                  {chosen.map((file, index) => (
                    <FileTile
                      key={`${index}-${file.name}`}
                      name={pickedFolder(file) ? `${pickedFolder(file)}/${file.name}` : file.name}
                      size={file.size}
                      action={
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          disabled={locked}
                          aria-label={`Remove ${file.name}`}
                          title="Remove"
                          className="tap press absolute top-1 right-1 inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                          data-testid={`button-remove-file-${index}`}
                        >
                          <X aria-hidden="true" className="size-4" />
                        </button>
                      }
                    />
                  ))}
                  {full ? null : (
                    <li className="w-32">
                      <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        disabled={locked}
                        className="press flex h-full min-h-32 w-full flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-input p-2 text-sm font-semibold text-primary-text hover:border-primary hover:bg-primary-subtle disabled:opacity-50"
                        data-testid="button-add-files"
                      >
                        <Plus aria-hidden="true" className="size-6" />
                        Add more
                      </button>
                    </li>
                  )}
                </ul>
                <p className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
                  {chosen.length} of {MAX_FILES_PER_BATCH} files, {formatUploadSize(total)} of {BATCH_LIMIT_LABEL}
                  {full ? ". That is the most for one upload." : null}
                </p>
              </div>
            ) : (
              <label htmlFor={inputId} className={isGlobalLimitReached ? "block cursor-not-allowed text-center" : "block cursor-pointer text-center"}>
                <UploadCloud className="size-5 mx-auto text-primary-text" />
                <span
                  className={
                    isGlobalLimitReached
                      ? "mt-2 block text-base font-medium text-muted-foreground"
                      : "mt-2 block text-base font-semibold"
                  }
                >
                  <span className={isGlobalLimitReached ? "" : "text-primary-text underline decoration-primary-border underline-offset-4 hover:decoration-primary"}>
                    {isGlobalLimitReached ? "Uploads currently paused" : "Choose files"}
                  </span>
                  {!isGlobalLimitReached ? <span className="text-muted-foreground font-normal"> or drop them here</span> : null}
                </span>
                <span className="mt-1 block text-sm break-words text-muted-foreground">
                  {isGlobalLimitReached
                    ? "Storage capacity or operation limit reached. Uploads paused."
                    : `Up to ${MAX_FILES_PER_BATCH} files and ${BATCH_LIMIT_LABEL} at a time`}
                </span>
              </label>
            )}
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              name="file"
              multiple
              disabled={locked || full}
              accept={extensions.join(",")}
              onChange={(event) => accept(event.target.files)}
              className="sr-only"
              data-testid="input-file"
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              disabled={locked || full}
              onChange={(event) => accept(event.target.files, true)}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              data-testid="input-folder"
            />
          </div>
          <div className="flex items-center gap-3 w-full">
            <Button
              type="submit"
              size="md"
              className="w-full flex-1"
              disabled={isPending || chosen.length === 0 || Boolean(localError) || isGlobalLimitReached}
              data-testid="button-upload"
            >
              {isPending ? "Uploading…" : "Upload"}
            </Button>
            <Button
              type="button"
              size="md"
              variant="outline"
              className="shrink-0"
              disabled={locked || full}
              onClick={() => folderInputRef.current?.click()}
              data-testid="button-choose-folder"
            >
              <FolderUp aria-hidden="true" className="size-4" /> Upload a folder
            </Button>
            {chosen.length && !locked ? (
              <Button type="button" size="md" variant="ghost" className="shrink-0" onClick={clear}>
                Clear
              </Button>
            ) : null}
          </div>
        </div>
        {status}
      </form>
    </div>
  );
}
