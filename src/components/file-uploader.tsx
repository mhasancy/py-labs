"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  UploadCloud,
} from "lucide-react";
import { Button, Card } from "@/components/ui";
import { useRouter } from "next/navigation";
import { emitXpToast } from "@/components/xp-toast";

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
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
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
}: FileUploaderProps) {
  const [state,setState] = useState<{ok:boolean;message?:string}>({ok:false});
  const [isPending,setPending] = useState(false);
  const router=useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<{ name: string; size: number } | null>(
    null,
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // A settled success or failure message disappears on its own: it is feedback
  // for the upload that just finished, not a permanent part of the card. The
  // in-flight "Uploading…" state never auto-dismisses.
  useEffect(() => {
    if (!localError && !state.message) return;
    const timer = window.setTimeout(() => {
      setLocalError(null);
      setState({ ok: false });
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [localError, state.message]);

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
  // amber while the request is in flight — readable at a glance. A settled
  // message also keeps breathing room below the Upload button.
  const status = showStatus ? (
    failed ? (
      <p
        className="mt-3 flex items-start gap-2 rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs font-medium text-bad"
        role="alert"
        data-testid="text-upload-status"
      >
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
        {showStatus}
      </p>
    ) : (
      <p
        className="mt-3 flex items-start gap-2 rounded-lg border border-good/30 bg-good/10 px-3 py-2 text-xs font-medium text-good"
        role="status"
        data-testid="text-upload-status"
      >
        <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
        {showStatus}
      </p>
    )
  ) : isPending ? (
    <p
      className="mt-3 flex items-center gap-2 rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-xs font-medium text-warn"
      role="status"
      data-testid="text-upload-status"
    >
      <Loader2 size={14} className="shrink-0 animate-spin" />
      Uploading…
    </p>
  ) : null;

  return (
    <Card className="space-y-4 hover-lift p-6 border-border/80 h-full flex flex-col justify-between">
      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0 mt-0.5">
          <UploadCloud size={18} />
        </div>
        <div>
          <h2 className="text-lg font-bold text-fg">Upload a file</h2>
          <p className="mt-0.5 text-sm text-muted-fg">
            Drag a file onto the box, or choose one from your computer.
          </p>
        </div>
      </div>

      {isGlobalLimitReached ? (
        <div
          className="flex items-start gap-2.5 rounded-xl border border-bad/30 bg-bad/10 p-3.5 text-xs text-bad"
          role="alert"
          data-testid="alert-storage-paused"
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-bad" />
          <div className="space-y-1">
            <p className="font-semibold">Storage capacity or operation limit reached</p>
            <p className="leading-relaxed text-bad/90">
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
          if(isGlobalLimitReached||isPending) return;
          const file=inputRef.current?.files?.[0];
          if(!file){setLocalError("Choose a file.");return;}
          const problem=check(file); if(problem){setLocalError(problem);return;}
          setLocalError(null);setPending(true);setState({ok:false});
          void (async()=>{
            try {
              const result=await fetch("/api/files/upload",{method:"POST",headers:{"X-File-Name":encodeURIComponent(file.name)},body:file,credentials:"same-origin"});
              const body:unknown=await result.json();
              if(!body||typeof body!=="object"||!("ok" in body)||!("message" in body)||typeof body.message!=="string")throw new Error("Invalid upload response");
              const ok=body.ok===true&&result.ok;setState({ok,message:body.message});
              if(ok){
                if ("xpAwarded" in (body as Record<string, unknown>) && typeof (body as Record<string, unknown>).xpAwarded === "number" && ((body as Record<string, unknown>).xpAwarded as number) > 0) {
                  emitXpToast((body as Record<string, unknown>).xpAwarded as number, "First file uploaded");
                }
                clear();
                router.refresh();
              }
            }catch{setState({ok:false,message:"Upload failed. Please retry."});}
            finally{setPending(false);}
          })();
        }}
        className="flex-1 flex flex-col justify-between"
      >
        <div className="space-y-3">
          <label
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
                ? "block cursor-not-allowed rounded-xl border border-dashed border-border/40 bg-bg-subtle/50 py-3 px-4 text-center opacity-60"
                : dragging
                  ? "block cursor-pointer rounded-xl border border-dashed border-primary bg-accent py-3 px-4 text-center transition-colors"
                  : "block cursor-pointer rounded-xl border border-dashed border-border bg-bg-subtle py-3 px-4 text-center transition-colors hover:border-primary/50"
            }
            data-testid="dropzone"
          >
            <UploadCloud size={20} className="mx-auto text-primary" />
            <div
              className={
                isGlobalLimitReached
                  ? "mt-1.5 block cursor-not-allowed text-xs sm:text-sm font-medium text-muted-fg"
                  : "mt-1.5 block text-xs sm:text-sm font-semibold"
              }
            >
              <span className={isGlobalLimitReached ? "" : "text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"}>
                {isGlobalLimitReached ? "Uploads currently paused" : "Choose a file"}
              </span>
              {!isGlobalLimitReached ? <span className="text-muted-fg font-normal"> or drop it here</span> : null}
            </div>
            <p className="mt-1 text-[11px] break-words text-muted-fg">
              {isGlobalLimitReached
                ? "Storage capacity or operation limit reached · Uploads paused"
                : chosen
                  ? `${chosen.name} (${formatSize(chosen.size)})`
                  : `Up to ${maxFileLabel} per file`}
            </p>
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
          <div className="flex items-center gap-3 w-full">
            <Button
              type="submit"
              size="md"
              className="h-10 px-6 text-sm font-semibold shadow-sm w-full flex-1"
              disabled={isPending || Boolean(localError) || isGlobalLimitReached}
              data-testid="button-upload"
            >
              {isPending ? "Uploading…" : "Upload"}
            </Button>
            {chosen && !isGlobalLimitReached ? (
              <Button type="button" size="md" variant="ghost" className="h-10 px-4 shrink-0" onClick={clear}>
                Clear
              </Button>
            ) : null}
          </div>
        </div>
        {status}
      </form>
    </Card>
  );
}
