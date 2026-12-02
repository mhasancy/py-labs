"use client";

import type { ReactNode } from "react";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui";

export type ConfirmModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmText?: string;
  cancelText?: string;
  tone?: "danger" | "warn" | "primary";
  icon?: LucideIcon;
  onConfirm: () => void | Promise<void>;
  pending?: boolean;
};

export function ConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  confirmText = "Delete",
  cancelText = "Cancel",
  tone = "danger",
  icon: CustomIcon,
  onConfirm,
  pending = false,
}: ConfirmModalProps) {
  const Icon =
    CustomIcon ?? (tone === "danger" ? Trash2 : AlertTriangle);

  const iconTone = tone === "danger" ? "text-danger-text" : tone === "warn" ? "text-warning-text" : "text-primary-text";

  const buttonVariant =
    tone === "danger"
      ? "danger"
      : tone === "warn"
        ? "warn"
        : "primary";

  return (
    <Dialog open={open} onOpenChange={pending ? undefined : onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-start gap-3">
            <Icon size={22} className={`mt-0.5 shrink-0 ${iconTone}`} aria-hidden="true" />
            {title}
          </DialogTitle>
          <DialogDescription className="break-words">{description}</DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-2 flex flex-row flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => onOpenChange(false)}
            data-testid="modal-button-cancel"
          >
            {cancelText}
          </Button>
          <Button
            type="button"
            variant={buttonVariant}
            disabled={pending}
            onClick={async () => {
              await onConfirm();
            }}
            data-testid="modal-button-confirm"
          >
            {pending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : null}
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
