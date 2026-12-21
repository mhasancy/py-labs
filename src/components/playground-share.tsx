"use client";

/**
 * Share from the Playground in one step (WI-19). The program is saved to
 * Drive first when it is new or has unsaved changes, then the Files page's
 * share dialog opens for that file. Sharing, revoking, limits and reports are
 * the existing file actions; nothing here grants access on its own.
 */
import { useState } from "react";
import { Share2 } from "lucide-react";
import { Button, Input } from "@/components/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { IconTip } from "@/components/ui/tooltip";
import { ShareModal, type ShareModalProps } from "@/components/share-modal";
import {
  createOwnPublicLink,
  listOwnFileShares,
  revokeOwnFileShare,
  revokeOwnPublicLink,
  shareOwnFileWithAdmin,
  shareOwnFileWithClass,
  shareOwnFileWithUser,
} from "@/app/actions/files";

/** The name a never-saved program gets unless the learner renamed it. */
export const SHARE_DEFAULT_NAME = "playground.py";
const STARTING_NAME = "main.py";

type SavedFile = { id: number; name: string };
type ShareFile = NonNullable<ShareModalProps["file"]>;

export type PlaygroundShareProps = {
  /** The editor's file as it stands: its Drive id (null before the first save), name and unsaved changes. */
  fileState: () => { id: number | null; name: string; dirty: boolean };
  /** Saves with the Playground's own save; a new name saves a new file. Null when the save did not go through. */
  save: (customFilename?: string) => Promise<SavedFile | null>;
  disabled?: boolean;
};

export function PlaygroundShare({ fileState, save, disabled = false }: PlaygroundShareProps) {
  const [step, setStep] = useState<"closed" | "name" | "share" | "error">("closed");
  const [nameInput, setNameInput] = useState(SHARE_DEFAULT_NAME);
  const [file, setFile] = useState<ShareFile | null>(null);
  const [classes, setClasses] = useState<{ id: number; name: string }[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const openShare = async (saved: SavedFile) => {
    const res = await listOwnFileShares(saved.id);
    if (!res.ok) {
      setStatus(res.message);
      setStep("error");
      return;
    }
    setFile({ id: saved.id, name: saved.name, shares: res.shares, publicLinkId: res.publicLinkId, publicLinkGallery: res.publicLinkGallery });
    setClasses(res.classes);
    setStatus(null);
    setStep("share");
  };

  const start = async () => {
    const current = fileState();
    if (current.id === null) {
      setNameInput(current.name === STARTING_NAME ? SHARE_DEFAULT_NAME : current.name);
      setStep("name");
      return;
    }
    setPending(true);
    try {
      const saved = current.dirty ? await save() : { id: current.id, name: current.name };
      // A save that did not go through shows its reason in the Playground already.
      if (saved) await openShare(saved);
    } catch {
      setStatus("The server was busy. Your code is still here. Press Share again.");
      setStep("error");
    } finally {
      setPending(false);
    }
  };

  const saveNamed = async () => {
    const name = nameInput.trim();
    if (!name) return;
    setPending(true);
    try {
      const saved = await save(name);
      if (saved) await openShare(saved);
      // A name already in Drive opens the Playground's duplicate choice instead.
      else setStep("closed");
    } catch {
      setStatus("The server was busy. Your code is still here. Press Share again.");
      setStep("error");
    } finally {
      setPending(false);
    }
  };

  const act = async (run: () => Promise<{ ok: boolean; message?: string }>, after?: (message: string) => string) => {
    if (!file) return;
    setPending(true);
    try {
      const res = await run();
      const message = res.message ?? (res.ok ? "Done." : "That did not work. Please try again.");
      setStatus(res.ok && after ? after(message) : message);
      const refreshed = await listOwnFileShares(file.id);
      if (refreshed.ok) setFile({ ...file, shares: refreshed.shares, publicLinkId: refreshed.publicLinkId, publicLinkGallery: refreshed.publicLinkGallery });
    } catch {
      setStatus("The server was busy. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <IconTip label="Share with a learner or a class">
      <Button
        pending={pending && step === "closed"}
        size="sm"
        variant="outline"
        onClick={() => void start()}
        disabled={disabled || pending}
        aria-label="Share this program"
        className="px-2"
        data-testid="button-share-file"
      >
        <Share2 aria-hidden="true" className="size-4" />
        <span className="sm:hidden">Share</span>
      </Button>
      </IconTip>

      <Dialog open={step === "name"} onOpenChange={(open) => !open && setStep("closed")}>
        <DialogContent className="sm:max-w-md" data-testid="dialog-share-name">
          <DialogHeader className="gap-1 text-left">
            <DialogTitle>Save it to share it</DialogTitle>
            <DialogDescription>
              A program is shared from your PyLabs Drive, so it is saved there first. Pick a name for it.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void saveNamed();
            }}
            className="space-y-3"
          >
            <label className="block space-y-1">
              <span className="text-sm font-medium text-foreground">File name</span>
              <Input
                value={nameInput}
                onChange={(event) => setNameInput(event.target.value)}
                maxLength={120}
                autoCapitalize="none"
                autoCorrect="off"
                data-testid="input-share-name"
              />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStep("closed")}>
                Cancel
              </Button>
              <Button pending={pending} type="submit" disabled={pending || !nameInput.trim()} data-testid="button-share-save">
                Save and share
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={step === "error"} onOpenChange={(open) => !open && setStep("closed")}>
        <DialogContent className="sm:max-w-md" data-testid="dialog-share-error">
          <DialogHeader className="gap-1 text-left">
            <DialogTitle>Sharing did not start</DialogTitle>
            <DialogDescription>{status}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setStep("closed")}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ShareModal
        file={file}
        open={step === "share"}
        onOpenChange={(open) => !open && setStep("closed")}
        onShareWithAdmin={(fileId) => void act(() => shareOwnFileWithAdmin(fileId))}
        onShareWithUser={(fileId, username) =>
          void act(
            () => shareOwnFileWithUser(fileId, username),
            (message) => `${message} They will find it in Files, under Shared with you.`,
          )
        }
        onRevokeShare={(fileId, shareKey) => void act(() => revokeOwnFileShare(fileId, shareKey))}
        onCreatePublicLink={(fileId) => void act(() => createOwnPublicLink(fileId))}
        onRevokePublicLink={(fileId) => void act(() => revokeOwnPublicLink(fileId))}
        classes={classes}
        onShareWithClass={(fileId, classId) =>
          void act(
            () => shareOwnFileWithClass(fileId, classId),
            (message) => `${message} Everyone in the class finds it on the class page.`,
          )
        }
        pending={pending}
        status={status}
      />
    </>
  );
}
