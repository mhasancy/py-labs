"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ShieldAlert, Trash2, CheckCircle2, AlertCircle, FileText, Unlock } from "lucide-react";
import { Button, Badge, Card } from "@/components/ui";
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
    <Card className="p-5 sm:p-6 space-y-4 border-warning-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <ShieldAlert size={18} className="text-warning-text shrink-0" />
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Quarantined Files ({files.length})
            </h3>
            <p className="text-xs text-muted-foreground">
              These files are blocked from downloads and sharing. Inspect details and permanently delete them or lift quarantine.
            </p>
          </div>
        </div>
        <Badge tone={files.length > 0 ? "warn" : "good"} className="text-xs">
          {files.length} quarantined
        </Badge>
      </div>

      {message && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg p-3 text-xs ${
            message.type === "success"
              ? "border border-success-border bg-success-subtle text-success-text font-medium"
              : "border border-danger-border bg-danger-subtle text-danger-text font-medium"
          }`}
        >
          {message.type === "success" ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{message.text}</span>
        </div>
      )}

      {files.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-muted text-xs text-muted-foreground border-b border-border">
              <tr>
                <th className="px-3 py-2.5 font-medium">File Name</th>
                <th className="px-3 py-2.5 font-medium">Owner</th>
                <th className="px-3 py-2.5 font-medium">Size</th>
                <th className="px-3 py-2.5 font-medium">Created</th>
                <th className="px-3 py-2.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {files.map((file) => (
                <tr key={file.id} className="hover:bg-muted transition-colors">
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2 min-w-0 max-w-xs">
                      <FileText size={15} className="text-muted-foreground shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate" title={file.name}>
                          {file.name}
                        </p>
                        <p className="text-2xs text-muted-foreground font-mono">
                          ID #{file.id} · {file.mimeType || "unknown/mime"}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-3 whitespace-nowrap">
                    <Link
                      href={`/admin/users/${file.userId}`}
                      className="text-primary-text hover:underline font-medium"
                    >
                      {file.userName}
                    </Link>
                    <p className="text-2xs text-muted-foreground">
                      @{file.userUsername ?? `user${file.userId}`}
                    </p>
                  </td>

                  <td className="px-3 py-3 font-mono text-xs whitespace-nowrap text-muted-foreground">
                    {formatBytes(file.size)}
                  </td>

                  <td className="px-3 py-3 text-xs whitespace-nowrap text-muted-foreground">
                    {formatDateOnly(file.createdAt)}
                  </td>

                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleLiftQuarantine(file)}
                        className="text-xs gap-1 h-7 text-foreground hover:text-primary-text"
                        title="Lift quarantine and allow downloads"
                        data-testid={`btn-lift-quarantine-${file.id}`}
                      >
                        <Unlock size={12} />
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
                        className="text-xs gap-1 h-7"
                        title="Delete permanently from R2 storage and database"
                        data-testid={`btn-delete-quarantined-${file.id}`}
                      >
                        <Trash2 size={12} />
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
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
          No quarantined files in the system.
        </div>
      )}

      {activeFile && (
        <AdminConfirmModal
          open={confirmDeleteOpen}
          onOpenChange={setConfirmDeleteOpen}
          title="Delete File Permanently?"
          description={`Are you sure you want to completely delete "${activeFile.name}"? This will permanently delete the file blob from R2 storage, remove the database record, and adjust user quotas. This action cannot be undone.`}
          confirmLabel="Delete Permanently"
          tone="danger"
          icon="delete"
          onConfirm={handleConfirmDelete}
        />
      )}
    </Card>
  );
}
