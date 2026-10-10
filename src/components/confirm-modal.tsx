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

  const iconBg =
    tone === "danger"
      ? "bg-danger-subtle text-danger-text border-danger-border"
      : tone === "warn"
        ? "bg-warning-subtle text-warning-text border-warning-border"
        : "bg-primary-subtle text-primary-text border-primary-border";

  const buttonVariant =
    tone === "danger"
      ? "danger"
      : tone === "warn"
        ? "warn"
        : "primary";

  return (
    <Dialog open={open} onOpenChange={pending ? undefined : onOpenChange}>
      <DialogContent className="sm:max-w-md border border-border bg-card backdrop-blur-xl shadow-2xl p-6">
        <DialogHeader className="gap-3 sm:gap-3 text-left">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${iconBg}`}
            >
              <Icon size={20} />
            </div>
            <DialogTitle className="text-lg font-semibold text-foreground">
              {title}
            </DialogTitle>
          </div>
          <DialogDescription className="text-sm text-muted-foreground leading-relaxed break-words pt-1">
            {description}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-4 flex flex-row justify-end gap-2 sm:gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => onOpenChange(false)}
            data-testid="modal-button-cancel"
          >
            {cancelText}
          </Button>
          <Button
            type="button"
            variant={buttonVariant}
            size="sm"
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
