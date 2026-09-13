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
          <div className="flex items-center gap-2 text-primary">
            <User size={18} />
            <DialogTitle className="text-base font-semibold">
              Name Moderation & Profile Settings
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-fg">
            Choose whether to issue a name-change warning to the learner or directly set their verified name.
          </DialogDescription>
        </DialogHeader>

        <div className="pt-2 space-y-4">
          <div className="rounded-lg bg-bg-subtle/80 border border-border/80 p-2.5 text-xs text-muted-fg flex items-center justify-between">
            <span>
              Target: <strong className="text-fg">{currentName}</strong>
            </span>
            {username ? (
              <span className="font-mono text-[11px] text-muted-fg">@{username}</span>
            ) : null}
          </div>

          {/* Mode Selector Tabs */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-bg-subtle p-1 border border-border/70 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab("set")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition-colors ${
                activeTab === "set"
                  ? "bg-bg text-fg shadow-xs"
                  : "text-muted-fg hover:text-fg"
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
                  ? "bg-bg text-fg shadow-xs"
                  : "text-muted-fg hover:text-fg"
              }`}
            >
              <ShieldAlert size={14} className="text-amber-500" />
              <span>Issue Warning</span>
            </button>
          </div>

          {/* Option 1: Admin Sets Real Name Directly */}
          {activeTab === "set" && (
            <form onSubmit={handleSetDirectName} className="space-y-3.5 pt-1">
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

              <p className="text-[11px] text-muted-fg">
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
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
                  <AlertTriangle size={15} className="text-amber-500 shrink-0" />
                  <span>Flashing Action Banner Warning</span>
                </div>
                <p className="text-[11px] text-muted-fg leading-relaxed">
                  When enabled, the learner sees an eye-catching, flashing warning banner at the top of their screen directing them to set a valid First and Last Name.
                </p>

                <label className="flex items-center gap-2 pt-1 cursor-pointer select-none text-xs text-fg">
                  <input
                    type="checkbox"
                    checked={resetToPlaceholder}
                    onChange={(e) => setResetToPlaceholder(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-amber-500 focus:ring-amber-500"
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
                    className="bg-amber-600 hover:bg-amber-700 text-white gap-1.5"
                  >
                    <ShieldAlert size={14} />
                    <span>{isPending ? "Processing..." : "Issue Warning Flag"}</span>
                  </Button>
                </div>
              </div>
            </div>
          )}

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
        </div>
      </DialogContent>
    </Dialog>
  );
}
