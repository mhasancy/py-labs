"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Trash2, CheckCircle2, AlertCircle, Unlock } from "lucide-react";
import { Button } from "@/components/ui";
import { AdminConfirmModal } from "@/components/admin-confirm-modal";
import { adminDeleteFileCompletely, adminLiftQuarantine } from "@/app/actions/admin";
import type { QuarantinedFileInfo } from "@/db/queries/files";
import { formatBytes } from "@/lib/utils";
import { formatDateOnly } from "@/lib/date";

export function AdminQuarantinedFiles({
  initialFiles,
}: {
  initialFiles: QuarantinedFileInfo[];
}) {
  const [files, setFiles] = useState<QuarantinedFileInfo[]>(initialFiles);
  const [isPending, startTransition] = useTransition();
  const [activeFile, setActiveFile] = useState<QuarantinedFileInfo | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleLiftQuarantine = (file: QuarantinedFileInfo) => {
    setMessage(null);
    startTransition(async () => {
      const res = await adminLiftQuarantine(file.id);
      if (res.ok) {
        setFiles((prev) => prev.filter((f) => f.id !== file.id));
        setMessage({ type: "success", text: res.message ?? "Quarantine lifted." });
      } else {
        setMessage({ type: "error", text: res.message ?? "Failed to lift quarantine." });
      }
    });
  };

  const handleConfirmDelete = () => {
    if (!activeFile) return;
    const fileToDelete = activeFile;
    setMessage(null);
    startTransition(async () => {
      const res = await adminDeleteFileCompletely(fileToDelete.id);
      if (res.ok) {
        setFiles((prev) => prev.filter((f) => f.id !== fileToDelete.id));
        setMessage({ type: "success", text: res.message ?? "File deleted completely." });
      } else {
        setMessage({ type: "error", text: res.message ?? "Failed to delete file." });
      }
      setConfirmDeleteOpen(false);
      setActiveFile(null);
    });
  };

  return (
    <section aria-labelledby="admin-quarantine-title">
      <h2 id="admin-quarantine-title" className="text-xl font-bold tracking-tight">
        Quarantined files ({files.length})
      </h2>
      <p className="mt-1 max-w-2xl text-base text-muted-foreground">
        These files are blocked from downloads and sharing. Delete them for good, or lift the quarantine.
      </p>

      {message && (
        <div
          role="status"
          className={`mt-3 flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium ${
            message.type === "success"
              ? "border-success-border bg-success-subtle text-success-text"
              : "border-danger-border bg-danger-subtle text-danger-text"
          }`}
        >
          {message.type === "success" ? <CheckCircle2 size={16} aria-hidden="true" /> : <AlertCircle size={16} aria-hidden="true" />}
          <span>{message.text}</span>
        </div>
      )}

      {files.length ? (
        <div className="mt-3 overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col" className="row-head">File name</th>
                <th scope="col">Owner</th>
                <th scope="col">Size</th>
                <th scope="col">Created</th>
                <th scope="col" className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {files.map((file) => (
                <tr key={file.id}>
                  <td className="row-head">
                    <div className="max-w-xs min-w-0">
                      <p className="truncate font-semibold" title={file.name}>
                        {file.name}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        File #{file.id}, {file.mimeType || "unknown/mime"}
                      </p>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">
                    <Link href={`/admin/users/${file.userId}`} className="font-medium hover:underline hover:underline-offset-4">
                      {file.userName}
                    </Link>
                    <p className="text-xs text-muted-foreground">@{file.userUsername ?? `user${file.userId}`}</p>
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground tabular-nums">{formatBytes(file.size)}</td>
                  <td className="whitespace-nowrap text-muted-foreground tabular-nums">{formatDateOnly(file.createdAt)}</td>
                  <td className="text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleLiftQuarantine(file)}
                        title="Lift quarantine and allow downloads"
                        data-testid={`btn-lift-quarantine-${file.id}`}
                      >
                        <Unlock aria-hidden="true" />
                        <span>Lift quarantine</span>
                      </Button>

                      <Button
                        type="button"
                        variant="danger-outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => {
                          setActiveFile(file);
                          setConfirmDeleteOpen(true);
                        }}
                        title="Delete permanently from R2 storage and database"
                        data-testid={`btn-delete-quarantined-${file.id}`}
                      >
                        <Trash2 aria-hidden="true" />
                        <span>Delete completely</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="scope mt-4 py-1 text-base text-muted-foreground">No quarantined files.</p>
      )}

      {activeFile && (
        <AdminConfirmModal
          open={confirmDeleteOpen}
          onOpenChange={setConfirmDeleteOpen}
          title="Delete this file for good?"
          description={`Are you sure you want to completely delete "${activeFile.name}"? This will permanently delete the file blob from R2 storage, remove the database record, and adjust user quotas. This action cannot be undone.`}
          confirmLabel="Delete permanently"
          tone="danger"
          icon="delete"
          onConfirm={handleConfirmDelete}
        />
      )}
    </section>
  );
}
