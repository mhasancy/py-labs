"use client";

import { useState, useTransition } from "react";
import { AtSign, Eye, LogOut, Power, Trash2, User } from "lucide-react";
import {
  removeUser,
  revokeSessions,
  updateActive,
} from "@/app/actions/admin";
import { Button, ButtonLink, Input } from "@/components/ui";
import { AdminEditUsernameModal } from "@/components/admin-edit-username-modal";
import { AdminEditNameModal } from "@/components/admin-edit-name-modal";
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
  const [editNameOpen, setEditNameOpen] = useState(false);
  const [confirmBanOpen, setConfirmBanOpen] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [overrideUsername, setOverrideUsername] = useState<string | null>(null);
  const [overrideName, setOverrideName] = useState<string | null>(null);
  const activeUsername = overrideUsername ?? username;
  const activeName = overrideName ?? name;
  const deleteConfirmTarget = activeUsername || activeName;
  const deleteConfirmed = deleteConfirmation.trim() === deleteConfirmTarget;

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


  // Single compact identity row, shown once inside each modal body
  const learnerIdentityTarget = (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-md border border-border-subtle bg-muted px-3 py-2">
      <span className="truncate font-semibold">{name}</span>
      {activeUsername ? (
        <span className="shrink-0 text-sm text-muted-foreground">@{activeUsername}</span>
      ) : null}
    </div>
  );

  const modals = (
    <>
      {message ? (
        <span className="text-xs text-muted-foreground" role="status">
          {message}
        </span>
      ) : null}

      <AdminEditUsernameModal
        open={editUsernameOpen}
        onOpenChange={setEditUsernameOpen}
        userId={userId}
        name={activeName}
        currentUsername={activeUsername}
        onSuccess={(newUsername) => {
          setOverrideUsername(newUsername);
          setMessage(`Updated to @${newUsername}`);
        }}
      />

      <AdminEditNameModal
        open={editNameOpen}
        onOpenChange={setEditNameOpen}
        userId={userId}
        currentName={activeName}
        username={activeUsername}
        onNameUpdated={(newName) => {
          setOverrideName(newName);
          setMessage(`Updated to ${newName}`);
        }}
      />

      <AdminConfirmModal
        open={confirmBanOpen}
        onOpenChange={setConfirmBanOpen}
        title={active ? "Ban this account?" : "Unban this account?"}
        description={
          active
            ? "This learner will be immediately signed out and blocked from logging in."
            : "This learner will be allowed to log in again."
        }
        confirmLabel={active ? "Ban Account" : "Unban Account"}
        tone={active ? "warn" : "neutral"}
        icon={active ? "ban" : "unban"}
        onConfirm={handleConfirmToggleActive}
      >
        {learnerIdentityTarget}
      </AdminConfirmModal>

      <AdminConfirmModal
        open={confirmSignOutOpen}
        onOpenChange={setConfirmSignOutOpen}
        title="Sign out everywhere?"
        description="This will immediately terminate all active sessions and cookies across every phone, tablet, and browser."
        confirmLabel="Sign out"
        tone="warn"
        icon="logout"
        onConfirm={handleConfirmSignOut}
      >
        {learnerIdentityTarget}
      </AdminConfirmModal>

      <AdminConfirmModal
        open={confirmDeleteOpen}
        onOpenChange={(nextOpen) => {
          setConfirmDeleteOpen(nextOpen);
          if (!nextOpen) setDeleteConfirmation("");
        }}
        title="Delete this account?"
        description="This cannot be undone. All learning progress, quiz scores, exercise submissions, notes, and uploaded files will be permanently deleted."
        confirmLabel="Delete Account"
        tone="danger"
        icon="delete"
        confirmDisabled={!deleteConfirmed}
        onConfirm={handleConfirmDelete}
      >
        <div className="space-y-3">
          {learnerIdentityTarget}
          <div className="space-y-1.5">
            <label htmlFor={`confirm-delete-${userId}`} className="block text-sm text-muted-foreground">
              Type{" "}
              <code className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-sm font-semibold text-foreground">
                {deleteConfirmTarget}
              </code>{" "}
              to confirm deletion.
            </label>
            <Input
              id={`confirm-delete-${userId}`}
              type="text"
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              placeholder={deleteConfirmTarget}
              autoComplete="off"
              spellCheck={false}
              data-testid={`input-confirm-delete-${userId}`}
            />
          </div>
        </div>
      </AdminConfirmModal>
    </>
  );

  // In the table the actions are one cell of icons, so a whole row fits a
  // laptop screen; each keeps its name in a title and for readers.
  const cells = mode === "cells";
  const label = (text: string) => <span className={cells ? "sr-only" : undefined}>{text}</span>;
  const cellSize = cells ? "size-9 p-0" : undefined;

  const viewButton = showView ? (
    <ButtonLink
      href={`/admin/users/${userId}`}
      size="sm"
      variant={cells ? "ghost" : "outline"}
      className={cellSize}
      title="View learner profile"
      data-testid={`link-user-${userId}`}
    >
      <Eye aria-hidden="true" />
      {label("View")}
    </ButtonLink>
  ) : null;

  const banButton = (
    <Button
      type="button"
      size="sm"
      variant={cells ? "ghost" : "outline"}
      disabled={pending}
      onClick={() => setConfirmBanOpen(true)}
      className={cellSize}
      title={active ? "Ban learner account" : "Unban learner account"}
      data-testid={`button-active-${userId}`}
    >
      <Power aria-hidden="true" />
      {label(active ? "Ban" : "Unban")}
    </Button>
  );

  const signOutButton = (
    <Button
      type="button"
      size="sm"
      variant={cells ? "ghost" : "outline"}
      disabled={pending}
      onClick={() => setConfirmSignOutOpen(true)}
      className={cellSize}
      title="Sign out of every device"
      data-testid={`button-revoke-${userId}`}
    >
      <LogOut aria-hidden="true" />
      {label("Sign out")}
    </Button>
  );

  const editIdButton = (
    <Button
      type="button"
      size="sm"
      variant={cells ? "ghost" : "outline"}
      disabled={pending}
      onClick={() => setEditUsernameOpen(true)}
      className={cellSize}
      data-testid={`button-edit-username-${userId}`}
      title="Change learner's username"
    >
      <AtSign aria-hidden="true" />
      {label("Edit ID")}
    </Button>
  );

  const editNameButton = (
    <Button
      type="button"
      size="sm"
      variant={cells ? "ghost" : "outline"}
      disabled={pending}
      onClick={() => setEditNameOpen(true)}
      className={cellSize}
      data-testid={`button-edit-name-${userId}`}
      title="Change learner's name"
    >
      <User aria-hidden="true" />
      {label("Edit name")}
    </Button>
  );

  const deleteButton = (
    <Button
      type="button"
      size="sm"
      variant={cells ? "ghost" : "danger"}
      disabled={pending}
      onClick={() => setConfirmDeleteOpen(true)}
      className={cells ? "size-9 p-0 text-danger-text" : undefined}
      title="Delete learner and all progress"
      data-testid={`button-delete-${userId}`}
    >
      <Trash2 aria-hidden="true" />
      {label("Delete")}
    </Button>
  );

  if (cells) {
    return (
      <td>
        <div className="flex items-center">
          {viewButton}
          {banButton}
          {signOutButton}
          {editIdButton}
          {editNameButton}
          {deleteButton}
        </div>
        {modals}
      </td>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {viewButton}
      {banButton}
      {signOutButton}
      {editIdButton}
      {editNameButton}
      {deleteButton}
      {modals}
    </div>
  );
}

