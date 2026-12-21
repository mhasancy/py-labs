"use client";

/**
 * The Playground's Files panel (owner request, 2026-12-19): the working folder
 * a Run sees. Python opens these files by name, as on a computer. The logic is
 * in lib/playground-workspace.ts; this is only the list and its buttons.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronRight, CloudUpload, Download, FilePlus2, Folder, FolderPlus, FolderUp, RefreshCw, Trash2, X } from "lucide-react";
import { Button, Input, Spinner } from "@/components/ui";
import { fileExtensionIcon } from "@/lib/file-kind-meta";
import { WORKSPACE_LOAD, folderListing, workspaceBytes, workspaceFolders, type Workspace, type WorkspaceEntry } from "@/lib/playground-workspace";
import { folderAncestry, joinFolder, parentFolder } from "@/lib/drive-folders";
import { MAX_WORKSPACE_BYTES, MAX_WORKSPACE_FILES } from "../../runner/src/protocol";

export type DriveLoadState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; skipped: number }
  | { status: "error"; message: string };

const formatSize = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);
export function PlaygroundFiles({
  workspace,
  signedIn,
  driveFolderLabel,
  drive,
  onAdd,
  onNewFolder,
  onRemove,
  onSave,
  onReloadDrive,
  onClose,
  savingPath,
  message,
  onOpen,
  isOpen,
}: {
  workspace: Workspace;
  signedIn: boolean;
  /** "My Drive" or "My Drive / data": where the Drive files come from. */
  driveFolderLabel: string;
  drive: DriveLoadState;
  onAdd: (files: FileList, wholeFolder: boolean, intoFolder: string) => void;
  onNewFolder: (path: string) => void;
  onRemove: (path: string) => void;
  onSave: (path: string) => void;
  onReloadDrive: () => void;
  onClose: () => void;
  savingPath: string | null;
  message: string | null;
  /** Opens a Python file in the editor. */
  onOpen: (path: string) => void;
  /** The file open in the editor, to mark it. */
  isOpen: (entry: WorkspaceEntry) => boolean;
}) {
  const filesRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState("");
  const [creating, setCreating] = useState(false);
  const [folderName, setFolderName] = useState("");
  /** The folder the panel is showing, as in a file browser ('' is the top). */
  const [cwd, setCwd] = useState("");
  // A folder that is gone (its last file removed) sends the panel back to the top.
  const folders = workspaceFolders(workspace);
  const here = cwd && !folders.includes(cwd) ? "" : cwd;
  // React has no prop for a folder picker; the attribute is set once on the element.
  useEffect(() => {
    folderRef.current?.setAttribute("webkitdirectory", "");
    folderRef.current?.setAttribute("directory", "");
  }, []);

  const pick = (into: string, wholeFolder: boolean) => {
    setTarget(into);
    (wholeFolder ? folderRef : filesRef).current?.click();
  };

  const download = (entry: WorkspaceEntry) => {
    const url = URL.createObjectURL(new Blob([entry.data.slice().buffer as ArrayBuffer]));
    const link = document.createElement("a");
    link.href = url;
    link.download = baseName(entry.path);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const used = workspaceBytes(workspace);
  const listing = folderListing(workspace, here);
  const empty = !listing.folders.length && !listing.files.length;

  return (
    <aside
      className="flex min-h-0 flex-col border-border bg-popover max-lg:max-h-72 max-lg:border-b lg:w-64 lg:shrink-0 lg:border-r"
      aria-label="Files your program can open"
      data-testid="playground-files"
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
        <span className="text-sm font-semibold text-foreground">Files</span>
        <div className="flex items-center gap-0.5">
          <Button type="button" size="sm" variant="ghost" className="px-2" title="Add files from your computer" aria-label="Add files from your computer" onClick={() => pick(here, false)} data-testid="button-files-add">
            <FilePlus2 aria-hidden="true" className="size-4" />
          </Button>
          <Button type="button" size="sm" variant="ghost" className="px-2" title="Add a whole folder from your computer" aria-label="Add a whole folder from your computer" onClick={() => pick(here, true)} data-testid="button-files-add-folder">
            <FolderUp aria-hidden="true" className="size-4" />
          </Button>
          <Button type="button" size="sm" variant="ghost" className="px-2" title="New folder" aria-label="New folder" aria-expanded={creating} onClick={() => setCreating((open) => !open)} data-testid="button-files-new-folder">
            <FolderPlus aria-hidden="true" className="size-4" />
          </Button>
          <Button type="button" size="sm" variant="ghost" className="px-2" title="Close the Files panel" aria-label="Close the Files panel" onClick={onClose} data-testid="button-files-close">
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>

      {creating ? (
        <form
          className="flex shrink-0 items-center gap-1.5 border-b border-border px-3 py-2"
          onSubmit={(event) => {
            event.preventDefault();
            const name = folderName.trim().replace(/^\/+|\/+$/g, "");
            if (!name) return;
            onNewFolder(joinFolder(here, name));
            setFolderName("");
            setCreating(false);
          }}
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">Folder name</span>
            <Input value={folderName} onChange={(event) => setFolderName(event.target.value)} placeholder="data" autoFocus className="h-9 font-mono text-base sm:text-sm" data-testid="input-files-folder" />
          </label>
          <Button type="submit" size="sm" disabled={!folderName.trim()}>Make</Button>
        </form>
      ) : null}

      {/* Where you are, as in a file browser: Up, then each folder on the way. */}
      <nav aria-label="Folder you are in" className="flex min-h-9 shrink-0 items-center gap-1 border-b border-border px-1.5 text-xs" data-testid="files-path">
        <button
          type="button"
          onClick={() => setCwd(parentFolder(here))}
          disabled={!here}
          className="tap inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
          title="Up one folder"
          aria-label="Up one folder"
          data-testid="button-files-up"
        >
          <ArrowUp aria-hidden="true" className="size-3.5" />
        </button>
        <ol className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto whitespace-nowrap">
          <li>
            <button type="button" onClick={() => setCwd("")} aria-current={here ? undefined : "location"} className={`tap rounded-sm px-1 py-0.5 hover:bg-muted ${here ? "text-muted-foreground hover:text-foreground" : "font-semibold text-foreground"}`} data-testid="button-files-crumb-top">
              Files
            </button>
          </li>
          {folderAncestry(here).map((path) => (
            <li key={path} className="flex items-center gap-0.5">
              <ChevronRight aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
              <button type="button" onClick={() => setCwd(path)} aria-current={path === here ? "location" : undefined} className={`tap rounded-sm px-1 py-0.5 font-mono hover:bg-muted ${path === here ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`} data-testid={`button-files-crumb-${path}`}>
                {baseName(path)}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 py-1.5">
        {signedIn ? (
          <div className="flex items-center justify-between gap-1 px-1.5 pb-1 text-xs text-muted-foreground">
            <span className="min-w-0 truncate" title={driveFolderLabel}>From {driveFolderLabel}</span>
            <button
              type="button"
              onClick={onReloadDrive}
              disabled={drive.status === "loading"}
              className="tap inline-flex shrink-0 items-center gap-1 rounded-sm px-1 py-0.5 hover:bg-muted hover:text-foreground disabled:opacity-60"
              title="Load your Drive files again"
              data-testid="button-files-reload"
            >
              {drive.status === "loading" ? <Spinner className="size-3" /> : <RefreshCw aria-hidden="true" className="size-3" />}
              {drive.status === "idle" ? "Load" : "Reload"}
            </button>
          </div>
        ) : null}
        {drive.status === "error" ? <p className="px-1.5 pb-1 text-xs text-danger-text" role="alert">{drive.message}</p> : null}
        {drive.status === "ready" && drive.skipped ? (
          <p className="px-1.5 pb-1 text-xs text-muted-foreground">{drive.skipped} big file{drive.skipped === 1 ? "" : "s"} left out (over {WORKSPACE_LOAD.fileKb} KB, or past {WORKSPACE_LOAD.totalMb} MB in all).</p>
        ) : null}

        {!empty ? (
          <ul className="space-y-0.5" data-testid="list-workspace">
            {listing.folders.map((path) => (
              <li key={`d:${path}`}>
                {/* A folder opens, as on a computer. */}
                <button
                  type="button"
                  onClick={() => setCwd(path)}
                  className="tap flex min-h-8 w-full items-center gap-1.5 rounded-sm px-1.5 text-left text-sm hover:bg-muted"
                  title={`Open the folder ${path}`}
                  data-testid={`button-workspace-folder-${path}`}
                >
                  <Folder aria-hidden="true" className="size-3.5 shrink-0 text-primary-text" />
                  <span className="min-w-0 flex-1 truncate font-medium">{baseName(path)}</span>
                  <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
            {listing.files.map((entry) => {
              const extension = entry.path.includes(".") ? entry.path.slice(entry.path.lastIndexOf(".") + 1).toLowerCase() : "";
              const Icon = fileExtensionIcon(extension);
              const state = entry.source === "program" ? "New" : entry.unsaved && entry.source === "drive" ? "Changed" : null;
              const program = entry.path.toLowerCase().endsWith(".py");
              const open = isOpen(entry);
              return (
                <li key={`f:${entry.path}`} className={`group flex min-h-8 items-center gap-1.5 rounded-sm pl-1.5 pr-1 text-sm hover:bg-muted ${open ? "bg-primary-subtle" : ""}`} data-testid={`workspace-file-${entry.path}`}>
                  <Icon aria-hidden="true" className={`size-3.5 shrink-0 ${open ? "text-primary-text" : "text-muted-foreground"}`} />
                  {program ? (
                    // A Python file opens in the editor, as on a computer.
                    <button
                      type="button"
                      onClick={() => onOpen(entry.path)}
                      className={`tap min-w-0 flex-1 truncate rounded-sm text-left font-mono text-xs hover:bg-muted ${open ? "font-semibold text-primary-text" : "text-foreground"}`}
                      title={`Open ${entry.path} in the editor`}
                      aria-current={open ? "true" : undefined}
                      data-testid={`button-workspace-open-${entry.path}`}
                    >
                      {baseName(entry.path)}
                    </button>
                  ) : (
                    <span className="min-w-0 flex-1 truncate font-mono text-xs" title={`${entry.path}, ${formatSize(entry.data.byteLength)}`}>{baseName(entry.path)}</span>
                  )}
                  {state ? <span className="shrink-0 rounded-sm bg-warning-subtle px-1 text-xs text-warning-text">{state}</span> : null}
                  {signedIn && entry.unsaved ? (
                    <button type="button" className="tap inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-primary-text hover:bg-primary-subtle" title={`Save ${entry.path} to your Drive`} aria-label={`Save ${entry.path} to your Drive`} disabled={savingPath !== null} onClick={() => onSave(entry.path)} data-testid={`button-workspace-save-${entry.path}`}>
                      {savingPath === entry.path ? <Spinner className="size-3.5" /> : <CloudUpload aria-hidden="true" className="size-3.5" />}
                    </button>
                  ) : null}
                  <button type="button" className="tap inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground" title={`Download ${entry.path}`} aria-label={`Download ${entry.path}`} onClick={() => download(entry)}>
                    <Download aria-hidden="true" className="size-3.5" />
                  </button>
                  <button type="button" className="tap inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-danger-text" title={`Take ${entry.path} out of the Files panel (your Drive keeps its copy)`} aria-label={`Take ${entry.path} out of the Files panel`} onClick={() => onRemove(entry.path)}>
                    <Trash2 aria-hidden="true" className="size-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : drive.status === "loading" ? (
          <p className="flex items-center gap-2 px-1.5 py-2 text-sm text-muted-foreground"><Spinner className="size-3.5" /> Loading your Drive files</p>
        ) : here ? (
          <p className="px-1.5 py-2 text-sm text-muted-foreground" data-testid="text-files-folder-empty">This folder is empty. Add files to it with the buttons above, or let your program write here.</p>
        ) : (
          <p className="px-1.5 py-2 text-sm text-muted-foreground">
            No files yet. Add a text or CSV file, then open it in your code, for example <code className="font-mono text-xs text-foreground">open(&quot;passwords.txt&quot;)</code>.
          </p>
        )}
        {message ? <p className="px-1.5 pt-2 text-xs text-muted-foreground" role="status" data-testid="text-workspace-status">{message}</p> : null}
      </div>

      <p className="shrink-0 border-t border-border px-3 py-1.5 text-xs text-muted-foreground tabular-nums">
        {workspace.entries.length} of {MAX_WORKSPACE_FILES} files, {formatSize(used)} of {MAX_WORKSPACE_BYTES / (1024 * 1024)} MB.{" "}
        {signedIn ? "Files your code writes stay until you leave; Save keeps one." : "Files stay until you leave this page."}
      </p>

      <input ref={filesRef} type="file" multiple className="sr-only" tabIndex={-1} aria-hidden="true" data-testid="input-workspace-files"
        onChange={(event) => { if (event.target.files?.length) onAdd(event.target.files, false, target); event.target.value = ""; }} />
      <input ref={folderRef} type="file" multiple className="sr-only" tabIndex={-1} aria-hidden="true" data-testid="input-workspace-folder"
        onChange={(event) => { if (event.target.files?.length) onAdd(event.target.files, true, target); event.target.value = ""; }} />
    </aside>
  );
}
