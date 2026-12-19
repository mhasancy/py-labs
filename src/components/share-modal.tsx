"use client";

import { useState } from "react";
import { Copy, FileText, Globe, ShieldCheck, UserPlus, Users, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button, Input } from "@/components/ui";
import { Select } from "@/components/ui-select";
import { NavTooltip } from "@/components/nav-tooltip";
import type { FileListItem } from "@/components/file-list";
import { PUBLIC_LINK_MAX_BYTES, isPublishableName, publicLinkPath, type GalleryInfo } from "@/lib/public-links";
import { GalleryRequest } from "@/components/gallery-request";

export type ShareModalProps = {
  file: (Pick<FileListItem, "id" | "name" | "shares"> & { publicLinkId?: string | null; publicLinkGallery?: GalleryInfo | null }) | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShareWithAdmin: (fileId: number) => void;
  onShareWithUser: (fileId: number, username: string) => void;
  onRevokeShare: (fileId: number, shareKey: string) => void;
  pending?: boolean;
  /** The result of the last share or revoke, read out to screen readers. */
  status?: string | null;
  /** Public read-only link (WI-19 step 2); the section shows only when both are given and the file is Python. */
  onCreatePublicLink?: (fileId: number) => void;
  onRevokePublicLink?: (fileId: number) => void;
  /** Classes the owner teaches or is in (migration 0046); the section shows when there is at least one. */
  classes?: { id: number; name: string }[];
  onShareWithClass?: (fileId: number, classId: number) => void;
};

/** How a grant reads in a list: administrators, a learner's ID or a class. */
export function shareLabel(share: { shareKey: string; recipientUsername: string | null; className?: string }): string {
  if (share.shareKey === "admin") return "Administrators";
  if (share.shareKey.startsWith("class:")) return `Class: ${share.className ?? "a class"}`;
  return `@${share.recipientUsername ?? "learner"}`;
}

export function ShareModal({
  file,
  open,
  onOpenChange,
  onShareWithAdmin,
  onShareWithUser,
  onRevokeShare,
  pending = false,
  status = null,
  onCreatePublicLink,
  onRevokePublicLink,
  classes = [],
  onShareWithClass,
}: ShareModalProps) {
  const [username, setUsername] = useState("");
  const [classChoice, setClassChoice] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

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
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // A "Link copied." line from last time would read as news when the dialog opens again.
        if (!next) setCopied(null);
        onOpenChange(next);
      }}
    >
      <DialogContent
        className="sm:max-w-md"
        data-testid={`share-panel-${file.id}`}
      >
        <DialogHeader className="gap-1 text-left">
          <DialogTitle>
            Share this file
          </DialogTitle>
          <DialogDescription>
            Administrators need no ID. For another learner, enter their PyLabs ID exactly. A class shares it with everyone in the class and its teacher.
          </DialogDescription>
          <div className="mt-1 inline-flex max-w-full items-center gap-1.5 font-mono text-sm text-foreground">
            <FileText className="size-3.5 text-primary-text shrink-0" />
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
                          >
              <ShieldCheck className="size-4" />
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
              <span className="sr-only">Learner username</span>
              <Input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Learner username"
                minLength={4}
                maxLength={15}
                pattern={"[A-Za-z][A-Za-z0-9._\\-]{3,14}"}
                autoCapitalize="none"
                autoCorrect="off"
                data-testid={`input-share-id-${file.id}`}
              />
            </label>
            <Button
              type="submit"
              className="shrink-0"
              disabled={pending || !username.trim()}
              data-testid={`button-share-id-${file.id}`}
            >
              <UserPlus className="size-4" /> Share by ID
            </Button>
          </form>

          {onShareWithClass && classes.length ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const chosen = Number(classChoice || classes[0].id);
                if (chosen) onShareWithClass(file.id, chosen);
              }}
              className="flex flex-col gap-2 sm:flex-row"
              data-testid={`share-class-${file.id}`}
            >
              <div className="min-w-0 flex-1">
                <Select
                  aria-label="Class"
                  value={classChoice || String(classes[0].id)}
                  onValueChange={setClassChoice}
                  options={classes.map((item) => ({ value: String(item.id), label: item.name }))}
                  data-testid={`select-share-class-${file.id}`}
                />
              </div>
              <Button
                type="submit"
                variant="outline"
                className="shrink-0"
                disabled={pending}
                data-testid={`button-share-class-${file.id}`}
              >
                <Users className="size-4" /> Share with class
              </Button>
            </form>
          ) : null}

          {onCreatePublicLink && onRevokePublicLink && isPublishableName(file.name) ? (
            <div className="space-y-2 border-t border-border-subtle pt-4" data-testid={`public-link-${file.id}`}>
              <p className="text-base font-semibold">Public link</p>
              {file.publicLinkId ? (
                <>
                  <p className="text-base text-muted-foreground">
                    Anyone with this link can read the code, without an account. Search engines do not list it. The embed code shows it, read-only, on another website such as a school page.
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      readOnly
                      value={publicLinkUrl(file.publicLinkId)}
                      onFocus={(event) => event.currentTarget.select()}
                      aria-label="Public link"
                      className="min-w-0 flex-1 font-mono"
                      data-testid={`input-public-link-${file.id}`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="shrink-0"
                      onClick={() => {
                        const url = publicLinkUrl(file.publicLinkId!);
                        navigator.clipboard?.writeText(url).then(
                          () => setCopied("Link copied."),
                          () => setCopied("Copy did not work. Select the link and copy it."),
                        );
                      }}
                      data-testid={`button-copy-public-link-${file.id}`}
                    >
                      <Copy className="size-4" /> Copy link
                    </Button>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      readOnly
                      value={embedSnippet(file.publicLinkId)}
                      onFocus={(event) => event.currentTarget.select()}
                      aria-label="Embed code for another website"
                      className="min-w-0 flex-1 font-mono"
                      data-testid={`input-embed-code-${file.id}`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="shrink-0"
                      onClick={() => {
                        navigator.clipboard?.writeText(embedSnippet(file.publicLinkId!)).then(
                          () => setCopied("Embed code copied. Paste it into your own web page."),
                          () => setCopied("Copy did not work. Select the embed code and copy it."),
                        );
                      }}
                      data-testid={`button-copy-embed-code-${file.id}`}
                    >
                      <Copy className="size-4" /> Copy embed code
                    </Button>
                  </div>
                  {copied ? <p role="status" className="text-sm text-muted-foreground">{copied}</p> : null}
                  <GalleryRequest key={file.publicLinkId} linkId={file.publicLinkId} initial={file.publicLinkGallery ?? null} />
                  <Button
                    type="button"
                    size="sm"
                    variant="danger-outline"
                    disabled={pending}
                    onClick={() => {
                      setCopied(null);
                      onRevokePublicLink(file.id);
                    }}
                    data-testid={`button-revoke-public-link-${file.id}`}
                  >
                    Turn off public link
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-base text-muted-foreground">
                    Make a read-only link anyone can open, without an account. Python files up to {PUBLIC_LINK_MAX_BYTES / 1024} KB. Search engines do not list it, and you can turn it off at any time.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => onCreatePublicLink(file.id)}
                    data-testid={`button-make-public-link-${file.id}`}
                  >
                    <Globe className="size-4" /> Make a public link
                  </Button>
                </>
              )}
            </div>
          ) : null}

          {status ? (
            <p role="status" className="text-base text-foreground" data-testid={`text-share-status-${file.id}`}>
              {status}
            </p>
          ) : null}

          <div className="border-t border-border-subtle pt-4">
            <p className="text-base font-semibold">
              Who can access it
            </p>
            {file.shares.length ? (
              <ul className="mt-2 flex flex-wrap gap-2">
                {file.shares.map((share) => {
                  const label = shareLabel(share);
                  return (
                    <li
                      key={share.shareKey}
                      className="inline-flex items-center gap-1.5 rounded-sm bg-primary-subtle px-2 py-1 text-sm font-medium text-primary-text"
                    >
                      <span>{label}</span>
                      <NavTooltip label={`Stop sharing with ${label}`} side="top">
                        <button
                          type="button"
                          className="flex size-6 cursor-pointer items-center justify-center rounded-sm text-primary-text hover:text-foreground"
                          disabled={pending}
                          onClick={() => onRevokeShare(file.id, share.shareKey)}
                          aria-label={`Stop sharing with ${label}`}
                          data-testid={`button-revoke-share-${file.id}-${share.shareKey}`}
                        >
                          <X className="size-3" />
                        </button>
                      </NavTooltip>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-1.5 text-base text-muted-foreground">
                {file.publicLinkId
                  ? "No learner or class by name. Anyone with the public link can open a read-only copy."
                  : "Private: only you can access this file."}
              </p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** An iframe for another website (plan T11): the read-only embed route, the one PyLabs page any site may frame. */
function embedSnippet(id: string): string {
  return `<iframe src="${publicLinkUrl(id)}/embed" title="Python program on PyLabs" width="100%" height="420" loading="lazy"></iframe>`;
}

/** The full address to copy; the dialog opens only in the browser, after a press. */
function publicLinkUrl(id: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}${publicLinkPath(id)}`;
}
