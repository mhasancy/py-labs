"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, AlertCircle, Save, ShieldAlert } from "lucide-react";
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

  const [activeTab, setActiveTab] = useState<"warn" | "set">("set");
  const [firstName, setFirstName] = useState(initialFirst);
  const [lastName, setLastName] = useState(initialLast);
  const [resetToPlaceholder, setResetToPlaceholder] = useState(false);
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

      // If user was previously forced, clearing it since admin provided a real name
      if (initialForceNameChange) {
        await adminToggleForceNameChange(userId, false);
      }

      const updatedFullName = nameRes.name ?? `${firstName.trim()} ${lastName.trim()}`.trim();
      setSuccess(`Name successfully updated to "${updatedFullName}".`);
      onNameUpdated?.(updatedFullName, false);

      setTimeout(() => {
        onOpenChange(false);
        setSuccess(null);
      }, 1000);
    });
  };

  const handleToggleWarning = (enableWarning: boolean) => {
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      let updatedName = currentName;

      // If admin selected to reset name to "Learner"
      if (enableWarning && resetToPlaceholder) {
        const resetRes = await adminUpdateUserName(userId, "Learner", "");
        if (!resetRes.ok) {
          setError(resetRes.message);
          return;
        }
        updatedName = "Learner";
      }

      const toggleRes = await adminToggleForceNameChange(userId, enableWarning);
      if (!toggleRes.ok) {
        setError(toggleRes.message);
        return;
      }

      setSuccess(
        enableWarning
          ? "Warning issued! The learner will see the flashing action banner."
          : "Warning cleared! The learner is no longer required to change their name.",
      );
      onNameUpdated?.(updatedName, enableWarning);

      setTimeout(() => {
        onOpenChange(false);
        setSuccess(null);
      }, 1200);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change this learner&apos;s name</DialogTitle>
          <DialogDescription>Set the name yourself, or ask the learner to set a real one.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <p className="flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-muted px-3 py-2">
            <strong className="truncate font-semibold">{currentName}</strong>
            {username ? <span className="shrink-0 text-sm text-muted-foreground">@{username}</span> : null}
          </p>

          <div className="segmented" role="group" aria-label="How to change the name">
            <button type="button" aria-pressed={activeTab === "set"} onClick={() => setActiveTab("set")}>
              Set the name
            </button>
            <button type="button" aria-pressed={activeTab === "warn"} onClick={() => setActiveTab("warn")}>
              Ask the learner
            </button>
          </div>

          {/* Option 1: Admin Sets Real Name Directly */}
          {activeTab === "set" && (
            <form onSubmit={handleSetDirectName} className="space-y-3.5 pt-1">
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
                Sets this learner&apos;s display name and clears any request to change it.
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
          )}

          {/* Option 2: Issue Warning / Reset Name */}
          {activeTab === "warn" && (
            <div className="space-y-3.5 pt-1">
              <p className="text-base leading-relaxed text-muted-foreground">
                The learner sees a warning at the top of every page until they set a valid first and last name.
              </p>

              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
                <input
                  type="checkbox"
                  checked={resetToPlaceholder}
                  onChange={(e) => setResetToPlaceholder(e.target.checked)}
                  className="size-5 accent-primary"
                />
                <span>Also reset the current name to &quot;Learner&quot;</span>
              </label>

              <div className="flex items-center justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                <div className="flex items-center gap-2">
                  {initialForceNameChange ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleToggleWarning(false)}
                    >
                      Clear the request
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="warn"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleToggleWarning(true)}
                  >
                    <ShieldAlert aria-hidden="true" />
                    <span>{isPending ? "Saving" : "Ask for a real name"}</span>
                  </Button>
                </div>
              </div>
            </div>
          )}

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
