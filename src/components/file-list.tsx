"use client";

import { fileKindIcon } from "@/lib/file-kind-meta";
import { useState, useTransition } from "react";
import Link from "@/components/link";
import { useRouter } from "next/navigation";
import {
  Download,
  FolderInput,
  HardDrive,
  Pencil,
  Play,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import {
  removeFile,
  renameOwnFile,
  createOwnPublicLink,
  revokeOwnFileShare,
  revokeOwnPublicLink,
  shareOwnFileWithAdmin,
  shareOwnFileWithClass,
  shareOwnFileWithUser,
  moveOwnFile,
} from "@/app/actions/files";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button, EmptyState, Input } from "@/components/ui";
import { ConfirmModal } from "@/components/confirm-modal";
import { ShareModal, shareLabel } from "@/components/share-modal";
import type { GalleryInfo } from "@/lib/public-links";
import { NavTooltip } from "@/components/nav-tooltip";
import { ClientDate } from "@/components/client-date";
import { FileReportControl } from "@/components/file-report-control";
import type { FileKind } from "@/lib/storage";

/** The Sharing cell's name for an open public link, with the gallery when it shows there. */
function publicLinkLabel(gallery: GalleryInfo | null | undefined) {
  return gallery?.state === "approved" && gallery.current ? "Public link, in the gallery" : "Public link";
}

export type FileListItem = {
  id: number;
  name: string;
  kind: FileKind;
  quarantined?: boolean;
  size: number;
  sizeLabel: string;
  createdAt: number;
  dateLabel?: string;
  shares: Array<{
    shareKey: string;
    recipientUsername: string | null;
    /** Set for a share with a class (`class:<id>`, migration 0046). */
    className?: string;
  }>;
  /** The active public read-only link, if the owner made one (WI-19). */
  publicLinkId?: string | null;
  /** Where the public link stands with the gallery (plan T12). */
  publicLinkGallery?: GalleryInfo | null;
};

type FileListProps = {
  files: FileListItem[];
  emptyBody: string;
  /** Classes the owner teaches or is in, for the share dialog. */
  classes?: { id: number; name: string }[];
  /** Every Drive folder, for Move, and the folder these files are in. */
  folders?: string[];
  current?: string;
};

export function FileList({ files, emptyBody, classes = [], folders = [], current = "" }: FileListProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftName, setDraftName] = useState("");
  const [sharingFileId, setSharingFileId] = useState<number | null>(null);
  const [deletingFile, setDeletingFile] = useState<FileListItem | null>(null);
  const [movingFile, setMovingFile] = useState<FileListItem | null>(null);
  const [moveTarget, setMoveTarget] = useState("");

  const sharingFile =
    sharingFileId !== null
      ? files.find((f) => f.id === sharingFileId) ?? null
      : null;

  const invoke = (work: () => Promise<{ ok: boolean; message?: string }>) =>
    startTransition(async () => {
      const result = await work();
      setMessage(
        result.ok
          ? (result.message ?? "Saved")
          : (result.message ?? "Could not save changes."),
      );
      if (result.ok) router.refresh();
    });

  const startRename = (file: FileListItem) => {
    setMessage(null);
    setEditingId(file.id);
    setDraftName(file.name);
  };

  const saveRename = (fileId: number) => {
    const name = draftName.trim();
    if (!name) {
      setMessage("Enter a name.");
      return;
    }
    setEditingId(null);
    invoke(() => renameOwnFile(fileId, name));
  };

  if (!files.length) {
    return <EmptyState icon={HardDrive} title="No files yet" body={emptyBody} />;
  }

  return (
    <div className="space-y-3">
      {/* Positioned, so the screen-reader text of its cells is cut off with the rest. */}
      <div className="relative scroll-cue">
        <table className="w-full border-collapse border-b border-border-subtle text-left text-base">
          <thead>
            <tr className="text-sm font-medium text-muted-foreground max-sm:sr-only">
              <th scope="col" className="sr-only">Number</th>
              <th scope="col" className="py-3 pr-panel">Filename</th>
              <th scope="col" className="py-3 pr-panel text-right whitespace-nowrap max-lg:hidden">Size</th>
              <th scope="col" className="py-3 pr-panel whitespace-nowrap max-sm:hidden">Added</th>
              <th scope="col" className="py-3 pr-panel whitespace-nowrap max-sm:hidden">Shared with</th>
              <th scope="col" className="py-2 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody className="[&>tr]:border-t [&>tr]:border-border-subtle">
            {files.map((file, index) => {
              const Icon = fileKindIcon(file.kind);
              const editing = editingId === file.id;
              const isPythonOrCode = file.name.toLowerCase().endsWith(".py");
              const normalizedStamp = file.createdAt < 1e12 ? file.createdAt * 1000 : file.createdAt;

              return (
                <tr
                  key={file.id}
                  className="group transition-colors hover:bg-muted max-sm:flex max-sm:flex-wrap max-sm:items-center"
                  data-testid={`file-row-${file.id}`}
                >
                  <td className="sr-only">{index + 1}</td>
                  <td className="py-3 pr-panel max-sm:w-full max-sm:pb-0">
                    <div className="flex items-start gap-2 sm:min-w-50">
                      <Icon
                        className="size-4 mt-0.5 shrink-0 text-primary-text"
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        {editing ? (
                          <div className="flex flex-col gap-2 max-w-md">
                            <div className="flex items-center gap-2">
                              <label className="min-w-0 flex-1">
                                <span className="sr-only">Rename {file.name}</span>
                                <Input
                                  value={draftName}
                                  onChange={(event) => setDraftName(event.target.value)}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter") {
                                      event.preventDefault();
                                      saveRename(file.id);
                                    }
                                    if (event.key === "Escape") setEditingId(null);
                                  }}
                                  autoFocus
                                  data-testid={`input-rename-${file.id}`}
                                  className="h-8 text-base md:text-xs"
                                />
                              </label>
                              <Button
                                type="button"
                                size="sm"
                                className="h-8 px-3 text-xs"
                                disabled={pending}
                                onClick={() => saveRename(file.id)}
                                data-testid={`button-save-rename-${file.id}`}
                              >
                                Save
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-8 px-2 text-xs"
                                onClick={() => setEditingId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              Keep the same file extension, since it decides how the file is served.
                            </p>
                          </div>
                        ) : (
                          <span className="font-medium text-foreground break-all">{file.name}{file.quarantined && <span className="ml-2 text-xs text-warning-text">Quarantined, downloads paused</span>}</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-panel text-right text-sm text-muted-foreground tabular-nums whitespace-nowrap max-lg:hidden">
                    {file.sizeLabel}
                  </td>
                  <td className="py-3 pr-panel whitespace-nowrap max-sm:hidden">
                    <ClientDate stamp={normalizedStamp} twoLine />
                  </td>
                  <td className="py-3 pr-panel max-sm:hidden">
                    {file.shares.length || file.publicLinkId ? (
                      <ul className="flex flex-wrap items-center gap-1.5">
                        {file.publicLinkId ? (
                          <li className="inline-flex items-center rounded-sm bg-info-subtle px-1.5 py-0.5 text-sm font-medium text-info-text" data-testid={`text-public-link-${file.id}`}>
                            {publicLinkLabel(file.publicLinkGallery)}
                          </li>
                        ) : null}
                        {file.shares.map((share) => {
                          const label = shareLabel(share);
                          return (
                            <li
                              key={share.shareKey}
                              className="inline-flex items-center gap-1 rounded-sm bg-primary-subtle px-1.5 py-0.5 text-sm font-medium text-primary-text"
                            >
                              <span>{label}</span>
                              <NavTooltip label={`Stop sharing with ${label}`} side="top">
                                <button
                                  type="button"
                                  className="flex size-6 cursor-pointer items-center justify-center rounded-sm text-primary-text hover:text-foreground"
                                  disabled={pending}
                                  onClick={() =>
                                    invoke(() =>
                                      revokeOwnFileShare(
                                        file.id,
                                        share.shareKey,
                                      ),
                                    )
                                  }
                                  aria-label={`Stop sharing with ${label}`}
                                  data-testid={`button-revoke-share-${file.id}-${share.shareKey}`}
                                >
                                  <X aria-hidden="true" className="size-3.5" />
                                </button>
                              </NavTooltip>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <span className="text-sm whitespace-nowrap text-muted-foreground">Private<span className="sr-only"> (only you)</span></span>
                    )}
                  </td>
                  <td className="py-3 text-right whitespace-nowrap max-sm:-ml-3 max-sm:py-0.5 max-sm:text-left">
                    <div className="inline-flex items-center justify-end gap-1">
                      <FileReportControl fileId={file.id} />
                    <NavTooltip label="Download file" side="top">
                        <a
                          href={`/api/files/${file.id}`}
                          aria-label="Download file"
                          className="inline-flex size-10 items-center pointer-coarse:size-11 justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                          data-testid={`link-download-${file.id}`}
                        >
                          <Download className="size-5" />
                        </a>
                      </NavTooltip>
                      {isPythonOrCode ? (
                        <NavTooltip label="Open in the playground" side="top">
                          <Link
                            href={`/playground?fileId=${file.id}`}
                            aria-label="Open in the playground"
                            className="inline-flex size-10 items-center pointer-coarse:size-11 justify-center rounded-md text-primary-text transition-colors hover:bg-primary-subtle"
                            data-testid={`link-playground-${file.id}`}
                          >
                            <Play className="size-5" />
                          </Link>
                        </NavTooltip>
                      ) : (
                        // Only a program can be opened, and the icons still line up.
                        <span className="size-10 pointer-coarse:size-11" aria-hidden="true" />
                      )}
                      <NavTooltip label="Share file" side="top">
                        <button
                          type="button"
                          aria-label="Share file"
                          disabled={pending}
                          onClick={() => {
                            setMessage(null);
                            setSharingFileId(file.id);
                          }}
                          className="inline-flex size-10 items-center pointer-coarse:size-11 justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground cursor-pointer"
                          data-testid={`button-share-${file.id}`}
                        >
                          <Share2 className="size-5" />
                        </button>
                      </NavTooltip>
                      <NavTooltip label="Move to a folder" side="top">
                        <button
                          type="button"
                          aria-label="Move to a folder"
                          disabled={pending}
                          onClick={() => {
                            setMessage(null);
                            setMoveTarget(current);
                            setMovingFile(file);
                          }}
                          className="inline-flex size-10 items-center pointer-coarse:size-11 justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground cursor-pointer"
                          data-testid={`button-move-${file.id}`}
                        >
                          <FolderInput className="size-5" />
                        </button>
                      </NavTooltip>
                      <NavTooltip label="Rename file" side="top">
                        <button
                          type="button"
                          aria-label="Rename file"
                          disabled={pending}
                          onClick={() => startRename(file)}
                          className="inline-flex size-10 items-center pointer-coarse:size-11 justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground cursor-pointer"
                          data-testid={`button-rename-${file.id}`}
                        >
                          <Pencil className="size-5" />
                        </button>
                      </NavTooltip>
                      <NavTooltip label="Delete file" side="top">
                        <button
                          type="button"
                          aria-label="Delete file"
                          disabled={pending}
                          onClick={() => setDeletingFile(file)}
                          className="inline-flex size-10 items-center pointer-coarse:size-11 justify-center rounded-md text-danger-text transition-colors hover:bg-danger-subtle hover:text-danger-text cursor-pointer"
                          data-testid={`button-delete-${file.id}`}
                        >
                          <Trash2 className="size-5" />
                        </button>
                      </NavTooltip>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {message ? (
        <p
          className="text-xs text-muted-foreground"
          role="status"
          data-testid="text-file-status"
        >
          {message}
        </p>
      ) : null}

      <ConfirmModal
        open={Boolean(deletingFile)}
        onOpenChange={(open) => {
          if (!open) setDeletingFile(null);
        }}
        title="Delete file?"
        description={
          deletingFile ? (
            <>
              Delete <span className="font-semibold text-foreground font-mono break-all">{deletingFile.name}</span>? This cannot be undone.
            </>
          ) : null
        }
        confirmText="Delete"
        cancelText="Cancel"
        tone="danger"
        pending={pending}
        onConfirm={() => {
          if (!deletingFile) return;
          const targetId = deletingFile.id;
          setDeletingFile(null);
          invoke(() => removeFile(targetId));
        }}
      />

      <Dialog open={Boolean(movingFile)} onOpenChange={(open) => { if (!open) setMovingFile(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move to a folder</DialogTitle>
            <DialogDescription>
              {movingFile ? <>Choose where <span className="font-mono font-semibold text-foreground break-all">{movingFile.name}</span> should go.</> : null}
            </DialogDescription>
          </DialogHeader>
          <label className="block space-y-1">
            <span className="text-sm font-medium">Folder</span>
            <select
              value={moveTarget}
              onChange={(event) => setMoveTarget(event.target.value)}
              className="h-11 w-full rounded-md border border-input bg-popover px-2 text-base"
              data-testid="select-move-folder"
            >
              <option value="">My Drive (top)</option>
              {folders.map((path) => (
                <option key={path} value={path}>{path.split("/").join(" / ")}</option>
              ))}
            </select>
          </label>
          {folders.length ? null : <p className="text-sm text-muted-foreground">Make a folder first with New folder.</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setMovingFile(null)}>Cancel</Button>
            <Button
              type="button"
              disabled={pending || !movingFile || moveTarget === current}
              onClick={() => {
                if (!movingFile) return;
                const targetId = movingFile.id;
                const target = moveTarget;
                setMovingFile(null);
                invoke(async () => {
                  const result = await moveOwnFile(targetId, target);
                  return result.ok ? { ok: true, message: `Moved to ${target ? target.split("/").join(" / ") : "My Drive"}.` } : result;
                });
              }}
              data-testid="button-confirm-move"
            >
              Move
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ShareModal
        file={sharingFile}
        open={Boolean(sharingFile)}
        onOpenChange={(open) => {
          if (!open) setSharingFileId(null);
        }}
        onShareWithAdmin={(fileId) => {
          invoke(() => shareOwnFileWithAdmin(fileId));
        }}
        onShareWithUser={(fileId, username) => {
          invoke(() => shareOwnFileWithUser(fileId, username));
        }}
        onRevokeShare={(fileId, shareKey) => {
          invoke(() => revokeOwnFileShare(fileId, shareKey));
        }}
        classes={classes}
        onShareWithClass={(fileId, classId) => {
          invoke(() => shareOwnFileWithClass(fileId, classId));
        }}
        onCreatePublicLink={(fileId) => {
          invoke(() => createOwnPublicLink(fileId));
        }}
        onRevokePublicLink={(fileId) => {
          invoke(() => revokeOwnPublicLink(fileId));
        }}
        pending={pending}
      />
    </div>
  );
}
