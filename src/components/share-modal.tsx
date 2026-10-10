"use client";

import { useState } from "react";
import { FileText, ShieldCheck, UserPlus, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button, Input } from "@/components/ui";
import { NavTooltip } from "@/components/nav-tooltip";
import type { FileListItem } from "@/components/file-list";

export type ShareModalProps = {
  file: FileListItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShareWithAdmin: (fileId: number) => void;
  onShareWithUser: (fileId: number, username: string) => void;
  onRevokeShare: (fileId: number, shareKey: string) => void;
  pending?: boolean;
};

export function ShareModal({
  file,
  open,
  onOpenChange,
  onShareWithAdmin,
  onShareWithUser,
  onRevokeShare,
  pending = false,
}: ShareModalProps) {
  const [username, setUsername] = useState("");

  if (!file) return null;

  const sharedWithAdmin = file.shares.some(
    (share) => share.shareKey === "admin",
  );

  const handleShareUser = () => {
    const trimmed = username.trim();
    if (!trimmed) return;
    onShareWithUser(file.id, trimmed);
    setUsername("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md border border-border bg-card backdrop-blur-xl shadow-2xl p-6"
        data-testid={`share-panel-${file.id}`}
      >
        <DialogHeader className="gap-1 text-left">
          <DialogTitle className="text-lg font-bold text-foreground">
            Share this file
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
            Administrators need no ID. For another learner, enter their PyLabs ID exactly.
          </DialogDescription>
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 text-xs font-mono text-foreground border border-border-subtle max-w-full">
            <FileText size={13} className="text-primary-text shrink-0" />
            <span className="truncate">{file.name}</span>
          </div>
        </DialogHeader>

        <div className="mt-3 space-y-4">
          <div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending || sharedWithAdmin}
              onClick={() => onShareWithAdmin(file.id)}
              data-testid={`button-share-admin-${file.id}`}
              className="rounded-xl border-primary-border text-primary-text hover:bg-primary-subtle font-medium"
            >
              <ShieldCheck size={16} />
              {sharedWithAdmin ? "Shared with admin" : "Share with admin"}
            </Button>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleShareUser();
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <label className="min-w-0 flex-1">
              <span className="sr-only">Learner Username</span>
              <Input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Learner Username (@username)"
                minLength={4}
                maxLength={15}
                pattern={"[A-Za-z][A-Za-z0-9._\\-]{3,14}"}
                autoCapitalize="none"
                autoCorrect="off"
                data-testid={`input-share-id-${file.id}`}
                className="h-10 rounded-xl"
              />
            </label>
            <Button
              type="submit"
              size="sm"
              className="h-10 px-4 rounded-xl font-semibold shadow-sm shrink-0"
              disabled={pending || !username.trim()}
              data-testid={`button-share-id-${file.id}`}
            >
              <UserPlus size={16} /> Share by ID
            </Button>
          </form>

          <div className="border-t border-border-subtle pt-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Who can access it
            </p>
            {file.shares.length ? (
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {file.shares.map((share) => {
                  const label =
                    share.shareKey === "admin"
                      ? "Administrators"
                      : `@${share.recipientUsername ?? "learner"}`;
                  return (
                    <li
                      key={share.shareKey}
                      className="inline-flex items-center gap-1.5 rounded-full border border-primary-border bg-primary-subtle px-2.5 py-1 text-xs font-medium text-primary-text"
                    >
                      <span>{label}</span>
                      <NavTooltip label={`Stop sharing with ${label}`} side="top">
                        <button
                          type="button"
                          className="rounded-full p-0.5 text-primary-text hover:text-primary-text hover:bg-primary-subtle transition-colors cursor-pointer"
                          disabled={pending}
                          onClick={() => onRevokeShare(file.id, share.shareKey)}
                          aria-label={`Stop sharing with ${label}`}
                          data-testid={`button-revoke-share-${file.id}-${share.shareKey}`}
                        >
                          <X size={12} />
                        </button>
                      </NavTooltip>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-1.5 text-xs text-muted-foreground italic">
                Private: only you can access this file.
              </p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
