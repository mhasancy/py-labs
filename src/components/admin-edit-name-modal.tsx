"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, AlertCircle, Save } from "lucide-react";
import { Button, Input } from "@/components/ui";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { adminUpdateUserName } from "@/app/actions/admin";

export function AdminEditNameModal({
  open,
  onOpenChange,
  userId,
  currentName,
  username,
  onNameUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: number;
  currentName: string;
  username?: string | null;
  onNameUpdated?: (newName: string) => void;
}) {
  const parts = currentName.trim().split(" ");
  const initialFirst = parts[0] ?? "";
  const initialLast = parts.slice(1).join(" ");

  const [firstName, setFirstName] = useState(initialFirst);
  const [lastName, setLastName] = useState(initialLast);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSetDirectName = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const nameRes = await adminUpdateUserName(userId, firstName, lastName);
      if (!nameRes.ok) {
        setError(nameRes.message);
        return;
      }

      const updatedFullName = nameRes.name ?? `${firstName.trim()} ${lastName.trim()}`.trim();
      setSuccess(`Name successfully updated to "${updatedFullName}".`);
      onNameUpdated?.(updatedFullName);

      setTimeout(() => {
        onOpenChange(false);
        setSuccess(null);
      }, 1000);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change this learner&apos;s name</DialogTitle>
          <DialogDescription>Set a new display name for this learner.</DialogDescription>
        </DialogHeader>

        <div className="space-y-block">
          <p className="flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-muted px-3 py-2">
            <strong className="truncate font-semibold">{currentName}</strong>
            {username ? <span className="shrink-0 text-sm text-muted-foreground">@{username}</span> : null}
          </p>

          <form onSubmit={handleSetDirectName} className="space-y-4 pt-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="admin-edit-first" className="text-sm font-medium">First name</label>
                <Input
                  id="admin-edit-first"
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. John"
                  data-testid="input-edit-firstname"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="admin-edit-last" className="text-sm font-medium">Last name</label>
                <Input
                  id="admin-edit-last"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Doe"
                  data-testid="input-edit-lastname"
                />
              </div>
            </div>

            <p className="text-base text-muted-foreground">
              Sets this learner&apos;s display name.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending || !firstName.trim()}
                data-testid="btn-save-user-name"
              >
                <Save aria-hidden="true" />
                <span>{isPending ? "Saving" : "Save name"}</span>
              </Button>
            </div>
          </form>

          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-md border border-danger-border bg-danger-subtle px-3 py-2 text-sm text-danger-text">
              <AlertCircle size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div role="status" className="flex items-center gap-2 rounded-md border border-success-border bg-success-subtle px-3 py-2 text-sm text-success-text">
              <CheckCircle2 size={14} className="shrink-0" />
              <span>{success}</span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
