"use client";

import { useState, useTransition } from "react";
import { AtSign, Eye, LogOut, Power, Shield, Trash2 } from "lucide-react";
import {
  removeUser,
  revokeSessions,
  updateActive,
  updateRole,
} from "@/app/actions/admin";
import { Button, ButtonLink } from "@/components/ui";
import { AdminEditUsernameModal } from "@/components/admin-edit-username-modal";

type AdminUserActionsProps = {
  userId: number;
  active: boolean;
  name: string;
  username?: string | null;
  role?: string;
  /** False on the learner detail page, where the link points at the page itself. */
  showView?: boolean;
};

export function AdminUserActions({
  userId,
  active,
  name,
  username = null,
  role = "learner",
  showView = true,
}: AdminUserActionsProps) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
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
    if (typeof window !== "undefined" && !window.confirm(`Delete ${name} and all of their progress? This cannot be undone.`)) {
      return;
    }
    invoke(() => removeUser(userId));
  };

  const handleSignOutEverywhere = () => {
    if (typeof window !== "undefined" && !window.confirm(`Sign ${name} out of every device?`)) {
      return;
    }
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
        onClick={() =>
          invoke(() =>
            updateRole(userId, role === "admin" ? "learner" : "admin"),
          )
        }
        data-testid={`button-role-${userId}`}
      >
        <Shield size={14} />
        {role === "admin" ? "Demote" : "Promote"}
      </Button>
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
        onClick={handleSignOutEverywhere}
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
        onClick={handleDeleteAccount}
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
    </div>
  );
}

