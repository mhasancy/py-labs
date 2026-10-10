"use client";

import { useState, useTransition } from "react";
import { User, CheckCircle2, AlertCircle, Save, ShieldAlert, AlertTriangle } from "lucide-react";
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
        <DialogHeader className="space-y-1">
          <div className="flex items-center gap-2 text-primary-text">
            <User size={18} />
            <DialogTitle className="text-base font-semibold">
              Name Moderation & Profile Settings
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Choose whether to issue a name-change warning to the learner or directly set their verified name.
          </DialogDescription>
        </DialogHeader>

        <div className="pt-2 space-y-4">
          <div className="rounded-lg bg-muted border border-border p-2.5 text-xs text-muted-foreground flex items-center justify-between">
            <span>
              Target: <strong className="text-foreground">{currentName}</strong>
            </span>
            {username ? (
              <span className="font-mono text-2xs text-muted-foreground">@{username}</span>
            ) : null}
          </div>

          {/* Mode Selector Tabs */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 border border-border text-xs">
            <button
              type="button"
              onClick={() => setActiveTab("set")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition-colors ${
                activeTab === "set"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <User size={14} />
              <span>Set Real Name</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("warn")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition-colors ${
                activeTab === "warn"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ShieldAlert size={14} className="text-warning-text" />
              <span>Issue Warning</span>
            </button>
          </div>

          {/* Option 1: Admin Sets Real Name Directly */}
          {activeTab === "set" && (
            <form onSubmit={handleSetDirectName} className="space-y-3.5 pt-1">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">First Name</label>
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
                  <label className="text-xs font-semibold text-foreground">Last Name</label>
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

              <p className="text-2xs text-muted-foreground">
                Directly sets this learner&apos;s display name and clears any active name change warning flags.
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
                  className="gap-1.5"
                  data-testid="btn-save-user-name"
                >
                  <Save size={13} />
                  <span>{isPending ? "Saving..." : "Save Real Name"}</span>
                </Button>
              </div>
            </form>
          )}

          {/* Option 2: Issue Warning / Reset Name */}
          {activeTab === "warn" && (
            <div className="space-y-3.5 pt-1">
              <div className="rounded-xl border border-warning-border bg-warning-subtle p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-warning-text">
                  <AlertTriangle size={15} className="text-warning-text shrink-0" />
                  <span>Flashing Action Banner Warning</span>
                </div>
                <p className="text-2xs text-muted-foreground leading-relaxed">
                  When enabled, the learner sees an eye-catching, flashing warning banner at the top of their screen directing them to set a valid First and Last Name.
                </p>

                <label className="flex items-center gap-2 pt-1 cursor-pointer select-none text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={resetToPlaceholder}
                    onChange={(e) => setResetToPlaceholder(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-warning-text focus:ring-warning"
                  />
                  <span>Also reset current name to &quot;Learner&quot;</span>
                </label>
              </div>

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
                      Clear Warning
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleToggleWarning(true)}
                    className="bg-warning hover:bg-warning text-warning-foreground gap-1.5"
                  >
                    <ShieldAlert size={14} />
                    <span>{isPending ? "Processing..." : "Issue Warning Flag"}</span>
                  </Button>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-1.5 rounded-lg border border-danger-border bg-danger-subtle p-2.5 text-xs text-danger-text">
              <AlertCircle size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-1.5 rounded-lg border border-success-border bg-success-subtle p-2.5 text-xs text-success-text">
              <CheckCircle2 size={14} className="shrink-0" />
              <span>{success}</span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
