"use client";

import { useState, useTransition } from "react";
import { AtSign, Eye, LogOut, Power, Trash2 } from "lucide-react";
import {
  removeUser,
  revokeSessions,
  updateActive,
} from "@/app/actions/admin";
import { Button, ButtonLink } from "@/components/ui";
import { AdminEditUsernameModal } from "@/components/admin-edit-username-modal";
import { AdminConfirmModal } from "@/components/admin-confirm-modal";

type AdminUserActionsProps = {
  userId: number;
  active: boolean;
  name: string;
  username?: string | null;
  role?: string;
  /** False on the learner detail page, where the link points at the page itself. */
  showView?: boolean;
  mode?: "cells" | "inline";
};

export function AdminUserActions({
  userId,
  active,
  name,
  username = null,
  showView = true,
  mode = "inline",
}: AdminUserActionsProps) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [editUsernameOpen, setEditUsernameOpen] = useState(false);
  const [confirmBanOpen, setConfirmBanOpen] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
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

  const handleConfirmDelete = () => invoke(() => removeUser(userId));
  const handleConfirmSignOut = () => invoke(() => revokeSessions(userId));
  const handleConfirmToggleActive = () => invoke(() => updateActive(userId, !active));

  const modals = (
    <>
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

      <AdminConfirmModal
        open={confirmBanOpen}
        onOpenChange={setConfirmBanOpen}
        title={active ? `Ban ${name}?` : `Unban ${name}?`}
        description={
          active
            ? `Are you sure you want to ban ${name}? They will be immediately signed out and blocked from logging in.`
            : `Restore account access for ${name}? They will be allowed to log in again.`
        }
        confirmLabel={active ? "Ban Account" : "Unban Account"}
        tone={active ? "warn" : "neutral"}
        icon={active ? "ban" : "unban"}
        onConfirm={handleConfirmToggleActive}
      />

      <AdminConfirmModal
        open={confirmSignOutOpen}
        onOpenChange={setConfirmSignOutOpen}
        title={`Sign ${name} out of every device?`}
        description={`This will immediately terminate all active sessions and cookies across every phone, tablet, and browser for this learner.`}
        confirmLabel="Sign out"
        tone="warn"
        icon="logout"
        onConfirm={handleConfirmSignOut}
      />

      <AdminConfirmModal
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title={`Delete ${name}'s account?`}
        description={`This cannot be undone. All of ${name}'s learning progress, quiz scores, exercise submissions, notes, and uploaded files will be permanently deleted.`}
        confirmLabel="Delete Account"
        tone="danger"
        icon="delete"
        onConfirm={handleConfirmDelete}
      />
    </>
  );

  const viewButton = showView ? (
    <ButtonLink
      href={`/admin/users/${userId}`}
      size="sm"
      variant="outline"
      className="cursor-pointer"
      title="View learner profile"
      data-testid={`link-user-${userId}`}
    >
      <Eye size={14} />
      View
    </ButtonLink>
  ) : null;

  const banButton = (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={() => setConfirmBanOpen(true)}
      className="cursor-pointer"
      title={active ? "Ban learner account" : "Unban learner account"}
      data-testid={`button-active-${userId}`}
    >
      <Power size={14} />
      {active ? "Ban" : "Unban"}
    </Button>
  );

  const signOutButton = (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={() => setConfirmSignOutOpen(true)}
      className="cursor-pointer"
      title="Sign out of every device"
      data-testid={`button-revoke-${userId}`}
    >
      <LogOut size={14} />
      Sign out
    </Button>
  );

  const editIdButton = (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={() => setEditUsernameOpen(true)}
      className="cursor-pointer"
      data-testid={`button-edit-username-${userId}`}
      title="Change learner's username"
    >
      <AtSign size={14} />
      Edit ID
    </Button>
  );

  const deleteButton = (
    <Button
      type="button"
      size="sm"
      variant="danger"
      disabled={pending}
      onClick={() => setConfirmDeleteOpen(true)}
      className="cursor-pointer"
      title="Delete learner and all progress"
      data-testid={`button-delete-${userId}`}
    >
      <Trash2 size={14} />
      Delete
    </Button>
  );

  if (mode === "cells") {
    return (
      <>
        <td className="px-2 py-3 whitespace-nowrap text-center">
          {viewButton}
        </td>
        <td className="px-2 py-3 whitespace-nowrap text-center">
          {banButton}
        </td>
        <td className="px-2 py-3 whitespace-nowrap text-center">
          {signOutButton}
        </td>
        <td className="px-2 py-3 whitespace-nowrap text-center">
          {editIdButton}
        </td>
        <td className="px-2 py-3 whitespace-nowrap text-center">
          {deleteButton}
          {modals}
        </td>
      </>
    );
  }

  return (
    <div className="flex items-center gap-1.5 whitespace-nowrap">
      {viewButton}
      {banButton}
      {signOutButton}
      {editIdButton}
      {deleteButton}
      {modals}
    </div>
  );
}

