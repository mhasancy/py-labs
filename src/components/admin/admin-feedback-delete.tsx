"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { removeFeedback } from "@/app/actions/feedback";
import { Button } from "@/components/ui";
import { ConfirmModal } from "@/components/confirm-modal";

export function AdminFeedbackDelete({ id }: { id: number }) {
  const [pending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const onDelete = () => {
    setConfirmOpen(false);
    startTransition(async () => {
      await removeFeedback(id);
    });
  };

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="danger"
        disabled={pending}
        onClick={() => setConfirmOpen(true)}
        data-testid={`button-delete-feedback-${id}`}
      >
        <Trash2 className="size-3.5" />
        Delete
      </Button>

      <ConfirmModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete feedback entry?"
        description="Are you sure you want to permanently delete this feedback submission?"
        confirmText="Delete"
        cancelText="Cancel"
        tone="danger"
        pending={pending}
        onConfirm={onDelete}
      />
    </>
  );
}

