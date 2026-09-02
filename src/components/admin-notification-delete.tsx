"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { adminDeleteNotificationAction } from "@/app/actions/notifications";

export function AdminNotificationDelete({ id }: { id: number }) {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        if (confirm("Are you sure you want to delete this notification?")) {
          startTransition(async () => {
            await adminDeleteNotificationAction(id);
          });
        }
      }}
      className="inline-flex items-center gap-1 rounded p-1 text-xs text-muted-fg transition-colors hover:bg-bad/10 hover:text-bad"
      title="Delete notification"
      data-testid={`btn-delete-notification-${id}`}
    >
      <Trash2 size={13} />
      <span>{isPending ? "..." : "Delete"}</span>
    </button>
  );
}
