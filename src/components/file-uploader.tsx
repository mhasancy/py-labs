"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/ui";
import { useRouter } from "next/navigation";
import { BATCH_LIMIT_LABEL, MAX_FILES_PER_BATCH } from "@/lib/upload-limits";
import { formatUploadSize, queueSummary, runUploadQueue, selectionProblem, type QueueItem, type UploadOutcome } from "@/lib/upload-queue";

type FileUploaderProps = {
  extensions: string[];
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

/** One raw-body request per file. */
async function sendFile(file: File): Promise<UploadOutcome> {
  const result = await fetch("/api/files/upload", { method: "POST", headers: { "X-File-Name": encodeURIComponent(file.name) }, body: file, credentials: "same-origin" });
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
  isGlobalLimitReached = false,
}: FileUploaderProps) {
  const [state,setState] = useState<{ok:boolean;message?:string}>({ok:false});
  const [isPending,setPending] = useState(false);
  const router=useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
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

  const accept = (files: FileList | null) => {
    if (!files?.length) return;
    const next = Array.from(files);
    setChosen(next);
    setRows([]);
    setState({ ok: false });
    setLocalError(selectionProblem(next, extensions));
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
    const items = await runUploadQueue(chosen, sendFile, (next, finished) => {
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
        <Loader2 size={14} className="mt-0.5 shrink-0 animate-spin" />
      ) : failed ? (
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
      ) : (
        <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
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
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-danger-text" />
          <div className="space-y-1">
            <p className="font-semibold">Storage capacity or operation limit reached</p>
            <p className="text-danger-text">
              Uploads from all users are temporarily paused to protect the free storage allocation.
              Capacity becomes available after confirmed deletion; monthly operation limits reset next month. An administrator must lift an emergency pause.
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
          <label
            onDragOver={(event) => {
              if (locked) return;
              event.preventDefault();
              setDragging(true);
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
                ? "block cursor-not-allowed rounded-lg border-2 border-dashed border-border-subtle px-4 py-group text-center opacity-60"
                : dragging
                  ? "block cursor-pointer rounded-lg border-2 border-dashed border-primary bg-primary-subtle px-4 py-group text-center transition-colors"
                  : "block cursor-pointer rounded-lg border-2 border-dashed border-input px-4 py-group text-center transition-colors focus-within:border-primary hover:border-muted-foreground"
            }
            data-testid="dropzone"
          >
            <UploadCloud size={20} className="mx-auto text-primary-text" />
            <div
              className={
                isGlobalLimitReached
                  ? "mt-2 block cursor-not-allowed text-base font-medium text-muted-foreground"
                  : "mt-2 block text-base font-semibold"
              }
            >
              <span className={isGlobalLimitReached ? "" : "text-primary-text underline decoration-primary-border underline-offset-4 hover:decoration-primary"}>
                {isGlobalLimitReached ? "Uploads currently paused" : "Choose files"}
              </span>
              {!isGlobalLimitReached ? <span className="text-muted-foreground font-normal"> or drop them here</span> : null}
            </div>
            <p className="mt-1 text-sm break-words text-muted-foreground">
              {isGlobalLimitReached
                ? "Storage capacity or operation limit reached. Uploads paused."
                : chosen.length === 1
                  ? `${chosen[0].name} (${formatUploadSize(total)})`
                  : chosen.length
                    ? `${chosen.length} files (${formatUploadSize(total)})`
                    : `Up to ${MAX_FILES_PER_BATCH} files and ${BATCH_LIMIT_LABEL} at a time`}
            </p>
            <input
              ref={inputRef}
              type="file"
              name="file"
              multiple
              disabled={locked}
              accept={extensions.join(",")}
              onChange={(event) => accept(event.target.files)}
              className="sr-only"
              data-testid="input-file"
            />
          </label>
          <div className="flex items-center gap-3 w-full">
            <Button
              type="submit"
              size="md"
              className="w-full flex-1"
              disabled={isPending || Boolean(localError) || isGlobalLimitReached}
              data-testid="button-upload"
            >
              {isPending ? "Uploading…" : "Upload"}
            </Button>
            {chosen.length && !locked ? (
              <Button type="button" size="md" variant="ghost" className="shrink-0" onClick={clear}>
                Clear
              </Button>
            ) : null}
          </div>
        </div>
        {status}
        {rows.length > 1 ? (
          <ul className="divide-y divide-border-subtle text-sm" data-testid="list-upload-queue">
            {rows.map((row, index) => (
              <li key={`${index}-${row.name}`} className="flex flex-wrap justify-between gap-x-4 py-2">
                <span className="min-w-0 break-words">
                  {row.name} <span className="text-muted-foreground">({formatUploadSize(row.size)})</span>
                </span>
                <span className={`font-medium ${ROW_STATE[row.state].className}`}>{ROW_STATE[row.state].label}</span>
                {row.state === "refused" ? <span className="w-full text-danger-text">{row.message}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </form>
    </div>
  );
}
