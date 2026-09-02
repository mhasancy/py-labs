"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { adminDeleteFile } from "@/app/actions/admin";
import { Button } from "@/components/ui";
import { ConfirmModal } from "@/components/confirm-modal";

type AdminFileActionsProps = {
  fileId: number;
  name: string;
};

export function AdminFileActions({ fileId, name }: AdminFileActionsProps) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleConfirmDelete = () => {
    setConfirmOpen(false);
    startTransition(async () => {
      const result = await adminDeleteFile(fileId);
      setMessage(
        result.ok
          ? "Deleted"
          : "message" in result
            ? (result.message ?? "Could not delete that file.")
            : "Could not delete that file.",
      );
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="text-bad hover:bg-bad/10 hover:text-bad"
        disabled={pending}
        onClick={() => setConfirmOpen(true)}
        data-testid={`button-admin-delete-file-${fileId}`}
      >
        <Trash2 size={14} />
        Delete
      </Button>
      {message ? (
        <span className="text-xs text-muted-fg" role="status">
          {message}
        </span>
      ) : null}

      <ConfirmModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete file from storage?"
        description={
          <>
            Delete <span className="font-semibold text-fg font-mono break-all">{name}</span> from storage? This cannot be undone.
          </>
        }
        confirmText="Delete"
        cancelText="Cancel"
        tone="danger"
        pending={pending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

