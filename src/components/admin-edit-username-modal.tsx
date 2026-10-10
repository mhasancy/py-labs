"use client";

import { useEffect, useState, useTransition } from "react";
import {
  AlertCircle,
  AtSign,
  CheckCircle2,
  Info,
  Loader2,
  UserCheck,
} from "lucide-react";
import {
  checkUsernameAvailability,
  updateUserUsername,
  type UsernameAvailabilityResult,
} from "@/app/actions/admin";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button, Input } from "@/components/ui";
import { USERNAME_PATTERN, normalizeUsername } from "@/lib/scoring";

export type AdminEditUsernameModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: number;
  name: string;
  currentUsername: string | null;
  onSuccess?: (newUsername: string) => void;
};

function EditUsernameForm({
  userId,
  name,
  currentUsername,
  onClose,
  onSuccess,
}: {
  userId: number;
  name: string;
  currentUsername: string | null;
  onClose: () => void;
  onSuccess?: (newUsername: string) => void;
}) {
  const [username, setUsername] = useState(currentUsername ?? "");
  const [checking, setChecking] = useState(false);
  const [serverAvailability, setServerAvailability] =
    useState<UsernameAvailabilityResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const trimmed = username.trim();
  const normalized = normalizeUsername(trimmed);
  const isCurrent = currentUsername
    ? normalizeUsername(currentUsername) === normalized
    : false;
  const isFormatValid = Boolean(trimmed) && USERNAME_PATTERN.test(normalized);

  // Derived display availability status
  const availability: UsernameAvailabilityResult | null = !trimmed
    ? null
    : isCurrent
      ? {
          ok: true,
          available: true,
          isCurrent: true,
          message: "This is the learner's current username.",
        }
      : !isFormatValid
        ? {
            ok: false,
            available: false,
            message:
              "Usernames are 4–15 characters: lowercase letters, digits, dots, hyphens and underscores, starting with a letter.",
          }
        : serverAvailability;

  // Debounced server-side availability check
  useEffect(() => {
    if (!isFormatValid || isCurrent) return;

    let active = true;
    const startTimer = setTimeout(() => {
      if (active) setChecking(true);
    }, 50);

    const queryTimer = setTimeout(async () => {
      try {
        const result = await checkUsernameAvailability(normalized, userId);
        if (active) {
          setServerAvailability(result);
          setChecking(false);
        }
      } catch {
        if (active) {
          setServerAvailability({
            ok: false,
            available: false,
            message: "Could not check availability. Try again.",
          });
          setChecking(false);
        }
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(startTimer);
      clearTimeout(queryTimer);
    };
  }, [normalized, isFormatValid, isCurrent, userId]);

  const canSave =
    !checking &&
    !isPending &&
    Boolean(trimmed) &&
    Boolean(availability?.available) &&
    !availability?.isCurrent;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;

    setError(null);
    startTransition(async () => {
      try {
        const result = await updateUserUsername(userId, trimmed);
        if (result.ok) {
          onSuccess?.(result.username ?? normalized);
          onClose();
        } else {
          setError(result.message ?? "Could not update username.");
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while updating the username.",
        );
      }
    });
  };

  const isSame =
    Boolean(currentUsername) &&
    (name.trim().toLowerCase() === currentUsername?.trim().toLowerCase() ||
      name.trim().toLowerCase() === `@${currentUsername?.trim().toLowerCase()}` ||
      name.trim().toLowerCase() === "learner");

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <DialogHeader className="space-y-2 text-left">
        <div className="flex items-center gap-2 text-primary-text font-semibold text-xs uppercase tracking-wider">
          <UserCheck size={16} />
          <span>Learner Account Access</span>
        </div>
        <DialogTitle className="text-xl font-bold">
          Change Username
        </DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          Update this learner&apos;s login handle and public identity.
        </DialogDescription>
      </DialogHeader>

      <div className="rounded-lg bg-muted border border-border px-3 py-2 text-sm flex items-center gap-2">
        {isSame ? (
          <span className="font-sans text-xs text-foreground">@{currentUsername}</span>
        ) : (
          <>
            <span className="font-semibold text-foreground truncate">{name}</span>
            {currentUsername ? (
              <>
                <span className="text-muted-foreground select-none">·</span>
                <span className="font-sans text-xs text-foreground shrink-0">@{currentUsername}</span>
              </>
            ) : null}
          </>
        )}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="new-username-input"
          className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5"
        >
          <AtSign size={13} className="text-primary-text" />
          <span>New Username</span>
        </label>
        <div className="relative">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground select-none font-mono text-sm">
            @
          </span>
          <Input
            id="new-username-input"
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            placeholder="new_username"
            className="pl-8 font-mono"
            maxLength={15}
            disabled={isPending}
            data-testid="input-edit-username"
          />
        </div>

        {/* Realtime Live Status Feedback */}
        <div className="min-h-6 pt-1 text-xs">
          {checking ? (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Loader2 size={13} className="animate-spin text-primary-text" />
              <span>Checking username availability...</span>
            </div>
          ) : availability?.isCurrent ? (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Info size={13} />
              <span>{availability.message}</span>
            </div>
          ) : availability && !availability.available ? (
            <div
              className="flex items-center gap-1.5 text-danger-text"
              data-testid="status-username-taken"
            >
              <AlertCircle size={13} className="shrink-0" />
              <span>{availability.message}</span>
            </div>
          ) : availability?.available && !availability.isCurrent ? (
            <div
              className="flex items-center gap-1.5 text-success-text"
              data-testid="status-username-available"
            >
              <CheckCircle2 size={13} className="shrink-0" />
              <span>{availability.message}</span>
            </div>
          ) : (
            <p className="text-muted-foreground">
              4–15 characters: letters, digits, dots, hyphens and underscores,
              starting with a letter.
            </p>
          )}
        </div>
      </div>

      {error ? (
        <div
          className="rounded-lg bg-danger-subtle border border-danger-border p-3 text-xs text-danger-text flex items-start gap-2"
          data-testid="alert-edit-username-error"
        >
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      ) : null}

      <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-border">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={!canSave}
          data-testid="button-save-username"
        >
          {isPending ? (
            <>
              <Loader2 size={14} className="animate-spin mr-1.5" />
              Saving...
            </>
          ) : (
            "Save username"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function AdminEditUsernameModal({
  open,
  onOpenChange,
  userId,
  name,
  currentUsername,
  onSuccess,
}: AdminEditUsernameModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md border border-border bg-card backdrop-blur-xl shadow-2xl p-6">
        {open ? (
          <EditUsernameForm
            userId={userId}
            name={name}
            currentUsername={currentUsername}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
