"use client";

import type { ReactNode } from "react";
import { useTransition } from "react";
import { AlertTriangle, Loader2, LogOut, Power, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui";

export type AdminConfirmModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "warn" | "neutral";
  icon?: "ban" | "unban" | "logout" | "delete" | "warn";
  children?: ReactNode;
  confirmDisabled?: boolean;
  onConfirm: () => Promise<void> | void;
};

export function AdminConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "neutral",
  icon = "warn",
  children,
  confirmDisabled = false,
  onConfirm,
}: AdminConfirmModalProps) {
  const [pending, startTransition] = useTransition();

  const handleConfirm = () => {
    if (confirmDisabled) return;
    startTransition(async () => {
      await onConfirm();
      onOpenChange(false);
    });
  };

  const getIcon = () => {
    switch (icon) {
      case "ban":
      case "unban":
        return <Power size={20} aria-hidden="true" className={tone === "danger" || tone === "warn" ? "text-warning-text" : "text-primary-text"} />;
      case "logout":
        return <LogOut size={20} aria-hidden="true" className="text-warning-text" />;
      case "delete":
        return <Trash2 size={20} aria-hidden="true" className="text-danger-text" />;
      default:
        return <AlertTriangle size={20} aria-hidden="true" className="text-warning-text" />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={pending ? undefined : onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {getIcon()}
            {title}
          </DialogTitle>
          <DialogDescription>
            {description}
          </DialogDescription>
        </DialogHeader>

        {children}

        <DialogFooter className="gap-2 pt-2 sm:gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={tone === "danger" ? "danger" : tone === "warn" ? "warn" : "primary"}
            disabled={pending || confirmDisabled}
            onClick={handleConfirm}
          >
            {pending ? <Loader2 size={14} className="animate-spin" /> : null}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
