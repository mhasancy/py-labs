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
  onConfirm,
}: AdminConfirmModalProps) {
  const [pending, startTransition] = useTransition();

  const handleConfirm = () => {
    startTransition(async () => {
      await onConfirm();
      onOpenChange(false);
    });
  };

  const getIcon = () => {
    switch (icon) {
      case "ban":
      case "unban":
        return <Power size={22} className={tone === "danger" || tone === "warn" ? "text-warning-text" : "text-primary-text"} />;
      case "logout":
        return <LogOut size={22} className="text-warning-text" />;
      case "delete":
        return <Trash2 size={22} className="text-danger-text" />;
      default:
        return <AlertTriangle size={22} className="text-warning-text" />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={pending ? undefined : onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div
              className={`p-2.5 rounded-full ${
                tone === "danger"
                  ? "bg-danger-subtle text-danger-text"
                  : tone === "warn"
                    ? "bg-warning-subtle text-warning-text"
                    : "bg-primary-subtle text-primary-text"
              }`}
            >
              {getIcon()}
            </div>
            <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          </div>
          <DialogDescription className="mt-2 text-sm text-muted-foreground leading-relaxed">
            {description}
          </DialogDescription>
        </DialogHeader>

        {children}

        <DialogFooter className="mt-4 gap-2 sm:gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => onOpenChange(false)}
            className="cursor-pointer"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={tone === "danger" ? "danger" : tone === "warn" ? "warn" : "primary"}
            disabled={pending}
            onClick={handleConfirm}
            className="cursor-pointer"
          >
            {pending ? <Loader2 size={14} className="animate-spin" /> : null}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
