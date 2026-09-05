"use client";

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
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "warn" | "neutral";
  icon?: "ban" | "unban" | "logout" | "delete" | "warn";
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
        return <Power size={22} className={tone === "danger" || tone === "warn" ? "text-warn" : "text-primary"} />;
      case "logout":
        return <LogOut size={22} className="text-warn" />;
      case "delete":
        return <Trash2 size={22} className="text-destructive" />;
      default:
        return <AlertTriangle size={22} className="text-warn" />;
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
                  ? "bg-destructive/10 text-destructive"
                  : tone === "warn"
                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    : "bg-primary/10 text-primary"
              }`}
            >
              {getIcon()}
            </div>
            <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          </div>
          <DialogDescription className="mt-2 text-sm text-muted-fg leading-relaxed">
            {description}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-4 gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => onOpenChange(false)}
            className="cursor-pointer"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={tone === "danger" ? "danger" : tone === "warn" ? "outline" : "primary"}
            disabled={pending}
            onClick={handleConfirm}
            className={`cursor-pointer ${
              tone === "warn" ? "border-amber-500/50 text-amber-700 hover:bg-amber-500/10 dark:text-amber-400" : ""
            }`}
          >
            {pending ? <Loader2 size={14} className="animate-spin" /> : null}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
