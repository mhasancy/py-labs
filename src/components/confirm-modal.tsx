"use client";

import { useTransition, type ReactNode } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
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
  /** Extra content between the description and the buttons, such as a typed confirmation. */
  children?: ReactNode;
  confirmDisabled?: boolean;
  onConfirm: () => void | Promise<void>;
  /** The caller's own pending state, when the caller closes the dialog itself. */
  pending?: boolean;
  /** Run onConfirm in a transition, show it pending and close the dialog when it settles. */
  closeOnConfirm?: boolean;
};

/** The one confirm dialog, for learners and the admin area alike. */
export function ConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  confirmText = "Delete",
  cancelText = "Cancel",
  tone = "danger",
  icon: CustomIcon,
  children,
  confirmDisabled = false,
  onConfirm,
  pending: callerPending = false,
  closeOnConfirm = false,
}: ConfirmModalProps) {
  const [confirming, startTransition] = useTransition();
  const pending = callerPending || confirming;
  const Icon = CustomIcon ?? (tone === "danger" ? Trash2 : AlertTriangle);
  const iconTone = tone === "danger" ? "text-danger-text" : tone === "warn" ? "text-warning-text" : "text-primary-text";
  const buttonVariant = tone === "danger" ? "danger" : tone === "warn" ? "warn" : "primary";

  const confirm = async () => {
    if (confirmDisabled) return;
    if (!closeOnConfirm) {
      await onConfirm();
      return;
    }
    startTransition(async () => {
      await onConfirm();
      onOpenChange(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={pending ? undefined : onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-start gap-3">
            <Icon className={`size-6 mt-0.5 shrink-0 ${iconTone}`} aria-hidden="true" />
            {title}
          </DialogTitle>
          <DialogDescription className="break-words">{description}</DialogDescription>
        </DialogHeader>

        {children}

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
            pending={pending}
            disabled={confirmDisabled}
            onClick={confirm}
            data-testid="modal-button-confirm"
          >
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
