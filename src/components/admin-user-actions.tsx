"use client";

import { useState, useTransition } from "react";
import { AtSign, Eye, LogOut, Power, Trash2 } from "lucide-react";
import {
  removeUser,
  revokeSessions,
  updateActive,
} from "@/app/actions/admin";
import { Button, ButtonLink } from "@/components/ui";
import { ConfirmModal } from "@/components/confirm-modal";
import { AdminEditUsernameModal } from "@/components/admin-edit-username-modal";

type AdminUserActionsProps = {
  userId: number;
  active: boolean;
  name: string;
  username?: string | null;
  /** False on the learner detail page, where the link points at the page itself. */
  showView?: boolean;
};

export function AdminUserActions({
  userId,
  active,
  name,
  username = null,
  showView = true,
}: AdminUserActionsProps) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [editUsernameOpen, setEditUsernameOpen] = useState(false);
  const [overrideUsername, setOverrideUsername] = useState<string | null>(null);
  const activeUsername = overrideUsername ?? username;

  const invoke = (work: () => Promise<{ ok: boolean; message?: string }>) =>
    startTransition(async () => {
      const result = await work();
      setMessage(
        result.ok
          ? "Saved"
          : "message" in result
            ? (result.message ?? "Could not save changes.")
            : "Could not save changes.",
      );
    });

  const handleDeleteAccount = () => {
    setConfirmDelete(false);
    invoke(() => removeUser(userId));
  };

  const handleSignOutEverywhere = () => {
    setConfirmSignOut(false);
    invoke(() => revokeSessions(userId));
  };

  return (
    <div className="flex items-center gap-1.5 whitespace-nowrap">
      {showView ? (
        <ButtonLink
          href={`/admin/users/${userId}`}
          size="sm"
          variant="outline"
          data-testid={`link-user-${userId}`}
        >
          <Eye size={14} />
          View
        </ButtonLink>
      ) : null}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() => invoke(() => updateActive(userId, !active))}
        data-testid={`button-active-${userId}`}
      >
        <Power size={14} />
        {active ? "Ban" : "Unban"}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() => setConfirmSignOut(true)}
        data-testid={`button-revoke-${userId}`}
      >
        <LogOut size={14} />
        Sign out everywhere
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() => setEditUsernameOpen(true)}
        data-testid={`button-edit-username-${userId}`}
        title="Change learner's username"
      >
        <AtSign size={14} />
        Edit ID
      </Button>
      <Button
        type="button"
        size="sm"
        variant="danger"
        disabled={pending}
        onClick={() => setConfirmDelete(true)}
        data-testid={`button-delete-${userId}`}
      >
        <Trash2 size={14} />
        Delete
      </Button>
      {message ? (
        <span className="text-xs text-muted-fg" role="status">
          {message}
        </span>
      ) : null}

      <AdminEditUsernameModal
        open={editUsernameOpen}
        onOpenChange={setEditUsernameOpen}
        userId={userId}
        name={name}
        currentUsername={activeUsername}
        onSuccess={(newUsername) => {
          setOverrideUsername(newUsername);
          setMessage(`Updated to @${newUsername}`);
        }}
      />

      <ConfirmModal
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete user account?"
        description={
          <>
            Delete <span className="font-semibold text-fg">{name}</span> and all of their progress? This cannot be undone.
          </>
        }
        confirmText="Delete user"
        cancelText="Cancel"
        tone="danger"
        pending={pending}
        onConfirm={handleDeleteAccount}
      />

      <ConfirmModal
        open={confirmSignOut}
        onOpenChange={setConfirmSignOut}
        title="Sign out everywhere?"
        description={
          <>
            Sign <span className="font-semibold text-fg">{name}</span> out of every active session and device?
          </>
        }
        confirmText="Sign out sessions"
        cancelText="Cancel"
        tone="warn"
        icon={LogOut}
        pending={pending}
        onConfirm={handleSignOutEverywhere}
      />
    </div>
  );
}

