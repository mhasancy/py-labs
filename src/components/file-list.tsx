"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  Braces,
  Download,
  FileCode2,
  FileText,
  Image as ImageIcon,
  Pencil,
  Play,
  Share2,
  ShieldCheck,
  Table2,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  removeFile,
  renameOwnFile,
  revokeOwnFileShare,
  shareOwnFileWithAdmin,
  shareOwnFileWithUser,
} from "@/app/actions/files";
import { Button, EmptyState, Input } from "@/components/ui";
import { ConfirmModal } from "@/components/confirm-modal";
import type { FileKind } from "@/lib/storage";

type FileListItem = {
  id: number;
  name: string;
  kind: FileKind;
  sizeLabel: string;
  dateLabel: string;
  shares: Array<{
    shareKey: string;
    recipientUsername: string | null;
  }>;
};

type FileListProps = {
  files: FileListItem[];
  emptyBody: string;
};

const KIND_ICONS = {
  code: FileCode2,
  text: FileText,
  data: Table2,
  doc: FileText,
  image: ImageIcon,
  archive: Archive,
  other: Braces,
} satisfies Record<FileKind, LucideIcon>;

export function FileList({ files, emptyBody }: FileListProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftName, setDraftName] = useState("");
  const [sharingId, setSharingId] = useState<number | null>(null);
  const [deletingFile, setDeletingFile] = useState<FileListItem | null>(null);
  const [recipientDrafts, setRecipientDrafts] = useState<
    Record<number, string>
  >({});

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

  const shareWithLearner = (fileId: number) => {
    const recipient = (recipientDrafts[fileId] ?? "").trim();
    if (!recipient) {
      setMessage("Enter the learner username you want to share with (e.g. @alice).");
      return;
    }
    invoke(() => shareOwnFileWithUser(fileId, recipient));
  };

  if (!files.length) {
    return <EmptyState title="No files yet" body={emptyBody} />;
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-3" role="list">
        {files.map((file) => {
          const Icon = KIND_ICONS[file.kind] ?? KIND_ICONS.other;
          const editing = editingId === file.id;
          const sharing = sharingId === file.id;
          const sharedWithAdmin = file.shares.some(
            (share) => share.shareKey === "admin",
          );
          return (
            <li
              key={file.id}
              className="rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]"
              data-testid={`file-row-${file.id}`}
            >
              <div className="flex items-start gap-3">
                <Icon
                  size={18}
                  className="mt-0.5 shrink-0 text-primary"
                  aria-hidden
                />
                <div className="min-w-0 flex-1 space-y-1">
                  {editing ? (
                    <div className="flex flex-wrap items-center gap-2">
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
                        />
                      </label>
                      <Button
                        type="button"
                        size="sm"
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
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <p className="font-medium break-all">{file.name}</p>
                  )}
                  <p className="text-xs text-muted-fg">
                    {file.sizeLabel} · Added {file.dateLabel}
                  </p>
                  {editing ? (
                    <p className="text-xs text-muted-fg">
                      Keep the same file extension, since it decides how the
                      file is served.
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <a
                  href={`/api/files/${file.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted-fg transition-colors hover:bg-accent hover:text-fg"
                  data-testid={`link-download-${file.id}`}
                >
                  <Download size={14} />
                  Download
                </a>
                {file.name.toLowerCase().endsWith(".py") ||
                file.kind === "code" ? (
                  <Link
                    href={`/playground?fileId=${file.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-primary hover:bg-primary/10 transition-colors"
                    data-testid={`link-playground-${file.id}`}
                    title="Open in Python Playground"
                  >
                    <Play size={14} />
                    <span>Playground</span>
                  </Link>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() => {
                    setMessage(null);
                    setSharingId(sharing ? null : file.id);
                  }}
                  aria-expanded={sharing}
                  data-testid={`button-share-${file.id}`}
                >
                  <Share2 size={14} />
                  Share
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => startRename(file)}
                  data-testid={`button-rename-${file.id}`}
                >
                  <Pencil size={14} />
                  Rename
                </Button>
                {/*
                  Ghost rather than a filled destructive button. One filled red
                  button per row would out-shout Upload, which is the action the
                  page actually wants people to take. The confirm dialog is what
                  guards the delete, not the colour.
                */}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-bad hover:bg-bad/10 hover:text-bad"
                  disabled={pending}
                  onClick={() => setDeletingFile(file)}
                  data-testid={`button-delete-${file.id}`}
                >
                  <Trash2 size={14} />
                  Delete
                </Button>
              </div>

              {sharing ? (
                <div
                  className="mt-3 rounded-lg border border-primary/25 bg-primary/5 p-3"
                  data-testid={`share-panel-${file.id}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">Share this file</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-fg">
                        Administrators need no ID. For another learner, enter
                        their PyLabs ID exactly.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="-mt-1 -mr-1 h-7 w-7"
                      onClick={() => setSharingId(null)}
                      aria-label="Close sharing controls"
                    >
                      <X size={14} />
                    </Button>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={pending || sharedWithAdmin}
                      onClick={() =>
                        invoke(() => shareOwnFileWithAdmin(file.id))
                      }
                      data-testid={`button-share-admin-${file.id}`}
                    >
                      <ShieldCheck size={14} />
                      {sharedWithAdmin ? "Shared with admin" : "Share with admin"}
                    </Button>
                  </div>

                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <label className="min-w-0 flex-1">
                      <span className="sr-only">Learner Username</span>
                      <Input
                        value={recipientDrafts[file.id] ?? ""}
                        onChange={(event) =>
                          setRecipientDrafts((current) => ({
                            ...current,
                            [file.id]: event.target.value,
                          }))
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            shareWithLearner(file.id);
                          }
                        }}
                        placeholder="Learner Username (@username)"
                        minLength={3}
                        maxLength={15}
                        pattern="[A-Za-z][A-Za-z0-9_]{2,14}"
                        autoCapitalize="none"
                        autoCorrect="off"
                        data-testid={`input-share-id-${file.id}`}
                      />
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      disabled={pending}
                      onClick={() => shareWithLearner(file.id)}
                      data-testid={`button-share-id-${file.id}`}
                    >
                      <UserPlus size={14} /> Share by ID
                    </Button>
                  </div>

                  <div className="mt-3 border-t border-primary/15 pt-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-fg">
                      Who can access it
                    </p>
                    {file.shares.length ? (
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {file.shares.map((share) => {
                          const label =
                            share.shareKey === "admin"
                              ? "Administrators"
                              : `@${share.recipientUsername ?? "learner"}`;
                          return (
                            <li
                              key={share.shareKey}
                              className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-card px-2 py-1 text-xs"
                            >
                              <span>{label}</span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-5 w-5 rounded-full"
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
                                <X size={11} />
                              </Button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="mt-1 text-xs text-muted-fg">
                        Private: only you can download it.
                      </p>
                    )}
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {message ? (
        <p
          className="text-xs text-muted-fg"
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
              Delete <span className="font-semibold text-fg font-mono break-all">{deletingFile.name}</span>? This cannot be undone.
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
    </div>
  );
}
