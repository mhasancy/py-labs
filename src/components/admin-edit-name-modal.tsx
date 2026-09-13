"use client";

import { useState, useTransition } from "react";
import { User, CheckCircle2, AlertCircle, Save, ShieldAlert } from "lucide-react";
import { Button, Input } from "@/components/ui";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { adminUpdateUserName, adminToggleForceNameChange } from "@/app/actions/admin";

export function AdminEditNameModal({
  open,
  onOpenChange,
  userId,
  currentName,
  username,
  initialForceNameChange = false,
  onNameUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: number;
  currentName: string;
  username?: string | null;
  initialForceNameChange?: boolean;
  onNameUpdated?: (newName: string, force: boolean) => void;
}) {
  const parts = currentName.trim().split(" ");
  const initialFirst = parts[0] ?? "";
  const initialLast = parts.slice(1).join(" ");

  const [firstName, setFirstName] = useState(initialFirst);
  const [lastName, setLastName] = useState(initialLast);
  const [forceChange, setForceChange] = useState(initialForceNameChange);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      // 1. Update name
      const nameRes = await adminUpdateUserName(userId, firstName, lastName);
      if (!nameRes.ok) {
        setError(nameRes.message);
        return;
      }

      // 2. Update force flag if changed
      if (forceChange !== initialForceNameChange) {
        await adminToggleForceNameChange(userId, forceChange);
      }

      const updatedFullName = nameRes.name ?? `${firstName.trim()} ${lastName.trim()}`.trim();
      setSuccess(`Name updated to "${updatedFullName}".`);
      onNameUpdated?.(updatedFullName, forceChange);

      setTimeout(() => {
        onOpenChange(false);
        setSuccess(null);
      }, 1000);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="space-y-1">
          <div className="flex items-center gap-2 text-primary">
            <User size={18} />
            <DialogTitle className="text-base font-semibold">
              Edit User Name & Moderation
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-fg">
            Directly set this learner&apos;s real first and last name, or force them to update their name on next visit.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="rounded-lg bg-bg-subtle/80 border border-border/80 p-2.5 text-xs text-muted-fg flex items-center justify-between">
            <span>
              Target: <strong className="text-fg">{currentName}</strong>
            </span>
            {username ? (
              <span className="font-mono text-[11px] text-muted-fg">@{username}</span>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-fg">First Name</label>
              <Input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. John"
                className="text-sm"
                data-testid="input-edit-firstname"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-fg">Last Name</label>
              <Input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Doe"
                className="text-sm"
                data-testid="input-edit-lastname"
              />
            </div>
          </div>

          {/* Option: Force User to update their name */}
          <div className="rounded-xl border border-warn/30 bg-warn/10 p-3 space-y-1.5">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={forceChange}
                onChange={(e) => setForceChange(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary"
                data-testid="checkbox-force-name-change"
              />
              <div className="space-y-0.5">
                <span className="text-xs font-semibold text-fg flex items-center gap-1">
                  <ShieldAlert size={13} className="text-warn shrink-0" />
                  Require user to update their name (&quot;Force User&quot;)
                </span>
                <p className="text-[11px] text-muted-fg leading-relaxed">
                  Shows a prominent warning bar to the learner: &quot;You must change your name. Otherwise, you will get an XP deduction.&quot;
                </p>
              </div>
            </label>
          </div>

          {error && (
            <div className="flex items-center gap-1.5 rounded-lg border border-bad/30 bg-bad/10 p-2.5 text-xs text-bad">
              <AlertCircle size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-1.5 rounded-lg border border-good/30 bg-good/10 p-2.5 text-xs text-good">
              <CheckCircle2 size={14} className="shrink-0" />
              <span>{success}</span>
            </div>
          )}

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
              className="gap-1.5"
              data-testid="btn-save-user-name"
            >
              <Save size={13} />
              <span>{isPending ? "Saving..." : "Save Name"}</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
