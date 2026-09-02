"use client";

import { useActionState, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  UploadCloud,
} from "lucide-react";
import { Button, Card } from "@/components/ui";
import { uploadFile } from "@/app/actions/files";

type FileUploaderProps = {
  maxFileBytes: number;
  maxFileLabel: string;
  extensions: string[];
  isGlobalLimitReached?: boolean;
  globalResetDate?: string;
};

/**
 * `@/lib/storage` is server-only, so the limits arrive as props and the byte
 * formatting for the locally chosen file is repeated here in miniature. The
 * checks below are a courtesy that saves a round trip; the server action stays
 * the only authority on what is accepted.
 */
const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const extensionOf = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
};

export function FileUploader({
  maxFileBytes,
  maxFileLabel,
  extensions,
  isGlobalLimitReached = false,
  globalResetDate,
}: FileUploaderProps) {
  const [state, formAction, isPending] = useActionState(uploadFile, {
    ok: false,
  } as { ok: boolean; message?: string });
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<{ name: string; size: number } | null>(
    null,
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const check = (file: File) => {
    if (!extensions.includes(extensionOf(file.name))) {
      return `That file type is not accepted. Allowed: ${extensions.join(" ")}`;
    }
    if (file.size > maxFileBytes) {
      return `That file is ${formatSize(file.size)}. The limit is ${maxFileLabel} per file.`;
    }
    if (file.size === 0) return "That file is empty.";
    return null;
  };

  const accept = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setChosen({ name: file.name, size: file.size });
    setLocalError(check(file));
  };

  const clear = () => {
    setChosen(null);
    setLocalError(null);
    formRef.current?.reset();
  };

  // A successful upload leaves the picker empty and ready for the next file.
  const showStatus = localError ?? state.message ?? null;
  const failed = Boolean(localError) || (state.message ? !state.ok : false);

  // Status is always color-coded: red for a refused upload, green for success,
  // amber while the request is in flight — readable at a glance.
  const status = showStatus ? (
    failed ? (
      <p
        className="flex items-start gap-2 rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs font-medium text-bad"
        role="alert"
        data-testid="text-upload-status"
      >
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
        {showStatus}
      </p>
    ) : (
      <p
        className="flex items-start gap-2 rounded-lg border border-good/30 bg-good/10 px-3 py-2 text-xs font-medium text-good"
        role="status"
        data-testid="text-upload-status"
      >
        <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
        {showStatus}
      </p>
    )
  ) : isPending ? (
    <p
      className="flex items-center gap-2 rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-xs font-medium text-warn"
      role="status"
      data-testid="text-upload-status"
    >
      <Loader2 size={14} className="shrink-0 animate-spin" />
      Uploading…
    </p>
  ) : null;

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Upload a file</h2>
        <p className="mt-1 text-sm text-muted-fg">
          Drag a file onto the box, or choose one from your computer.
        </p>
      </div>

      {isGlobalLimitReached ? (
        <div
          className="flex items-start gap-2.5 rounded-xl border border-bad/30 bg-bad/10 p-3.5 text-xs text-bad"
          role="alert"
          data-testid="alert-storage-paused"
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-bad" />
          <div className="space-y-1">
            <p className="font-semibold">Monthly Upload Capacity Reached (9.8 GB)</p>
            <p className="leading-relaxed text-bad/90">
              Uploads from all users are temporarily paused to protect the free storage allocation.
              Uploads will automatically resume on <strong className="underline">{globalResetDate ?? "the 1st of next month"}</strong>.
            </p>
          </div>
        </div>
      ) : null}

      <form
        ref={formRef}
        action={(formData) => {
          if (isGlobalLimitReached) return;
          const file = formData.get("file");
          if (file instanceof File) {
            const problem = check(file);
            if (problem) {
              setLocalError(problem);
              return;
            }
          }
          setLocalError(null);
          formAction(formData);
          clear();
        }}
        className="space-y-4"
      >
        <div
          onDragOver={(event) => {
            if (isGlobalLimitReached) return;
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            if (isGlobalLimitReached) return;
            event.preventDefault();
            setDragging(false);
            if (inputRef.current && event.dataTransfer.files.length) {
              inputRef.current.files = event.dataTransfer.files;
              accept(event.dataTransfer.files);
            }
          }}
          className={
            isGlobalLimitReached
              ? "cursor-not-allowed rounded-xl border border-dashed border-border/40 bg-bg-subtle/50 p-6 text-center opacity-60"
              : dragging
                ? "rounded-xl border border-dashed border-primary bg-accent p-6 text-center transition-colors"
                : "rounded-xl border border-dashed border-border bg-bg-subtle p-6 text-center transition-colors hover:border-primary/50"
          }
          data-testid="dropzone"
        >
          <UploadCloud size={22} className="mx-auto text-primary" />
          <label
            className={
              isGlobalLimitReached
                ? "mt-3 block cursor-not-allowed text-sm font-medium text-muted-fg"
                : "mt-3 block cursor-pointer text-sm font-medium"
            }
          >
            <span className={isGlobalLimitReached ? "" : "underline decoration-primary/40 underline-offset-4"}>
              {isGlobalLimitReached ? "Uploads currently paused" : "Choose a file"}
            </span>
            {!isGlobalLimitReached ? <span className="text-muted-fg"> or drop it here</span> : null}
            <input
              ref={inputRef}
              type="file"
              name="file"
              disabled={isGlobalLimitReached}
              accept={extensions.join(",")}
              onChange={(event) => accept(event.target.files)}
              className="sr-only"
              data-testid="input-file"
            />
          </label>
          <p className="mt-2 text-xs break-words text-muted-fg">
            {isGlobalLimitReached
              ? `Safety cap reached · Resets on ${globalResetDate ?? "next month"}`
              : chosen
                ? `${chosen.name} (${formatSize(chosen.size)})`
                : `Up to ${maxFileLabel} per file`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            size="sm"
            disabled={isPending || Boolean(localError) || isGlobalLimitReached}
            data-testid="button-upload"
          >
            {isPending ? "Uploading" : "Upload"}
          </Button>
          {chosen && !isGlobalLimitReached ? (
            <Button type="button" size="sm" variant="ghost" onClick={clear}>
              Clear
            </Button>
          ) : null}
        </div>
        {status}
      </form>
    </Card>
  );
}
