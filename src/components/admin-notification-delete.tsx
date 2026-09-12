"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { adminDeleteNotificationAction } from "@/app/actions/notifications";
import { Button } from "@/components/ui";
import { ConfirmModal } from "@/components/confirm-modal";

export function AdminNotificationDelete({ id }: { id: number }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <>
      <Button
        type="button"
        variant="danger-outline"
        size="sm"
        disabled={isPending}
        onClick={() => setOpen(true)}
        title="Delete notification"
        aria-label="Delete notification"
        className="gap-1 text-xs"
        data-testid={`btn-delete-notification-${id}`}
      >
        <Trash2 size={13} />
        <span>{isPending ? "..." : "Delete"}</span>
      </Button>

      <ConfirmModal
        open={open}
        onOpenChange={setOpen}
        title="Delete notification"
        description="This notification will be permanently removed for every learner. This action cannot be undone."
        confirmText="Delete"
        tone="danger"
        pending={isPending}
        onConfirm={() => {
          startTransition(async () => {
            await adminDeleteNotificationAction(id);
            setOpen(false);
          });
        }}
      />
    </>
  );
}
