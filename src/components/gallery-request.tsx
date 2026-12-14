"use client";

import { useState } from "react";
import { requestGalleryAction, withdrawGalleryAction } from "@/app/actions/files";
import { Button, Input } from "@/components/ui";
import { GALLERY_TITLE_MAX, type GalleryInfo } from "@/lib/public-links";

/** What the owner reads about their program and the gallery (plan T12). */
export function galleryLine(gallery: GalleryInfo | null): string {
  if (!gallery?.state) return "Ask to show this program in the Made by learners gallery on the Playground. It shows the title you give, never your name.";
  if (gallery.state === "requested") return "Waiting for an administrator to check it.";
  if (gallery.state === "approved" && gallery.current) return "Shown in the Made by learners gallery.";
  if (gallery.state === "approved") return "You changed the file after it was approved, so it left the gallery. Ask again to have the new version checked.";
  return "An administrator did not add it to the gallery. You can change it and ask again.";
}

/**
 * The gallery part of the share dialog: ask with a title, or take it out.
 * Calls the actions itself and keeps the answer, so the dialog around it needs
 * no new callback.
 */
export function GalleryRequest({ linkId, initial }: { linkId: string; initial: GalleryInfo | null }) {
  const [gallery, setGallery] = useState<GalleryInfo | null>(initial);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const waiting = gallery?.state === "requested" || (gallery?.state === "approved" && gallery.current);

  const run = async (call: () => ReturnType<typeof withdrawGalleryAction>) => {
    setPending(true);
    try {
      const result = await call();
      setMessage(result.message);
      if (result.ok) setGallery(result.gallery);
    } catch {
      setMessage("The server was busy. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-2" data-testid={`gallery-request-${linkId}`}>
      <p className="text-base text-muted-foreground">{galleryLine(gallery)}</p>
      {waiting ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => void run(() => withdrawGalleryAction(linkId))}
          data-testid={`button-gallery-withdraw-${linkId}`}
        >
          Take it out of the gallery
        </Button>
      ) : (
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => requestGalleryAction(linkId, title));
          }}
        >
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={GALLERY_TITLE_MAX}
            aria-label="Gallery title"
            placeholder="A short title, such as Times table quiz"
            className="min-w-0 flex-1"
            data-testid={`input-gallery-title-${linkId}`}
          />
          <Button
            type="submit"
            size="sm"
            variant="outline"
            className="shrink-0"
            disabled={pending || !title.trim()}
            data-testid={`button-gallery-request-${linkId}`}
          >
            Ask to show in the gallery
          </Button>
        </form>
      )}
      {message ? <p role="status" className="text-sm text-muted-foreground">{message}</p> : null}
    </div>
  );
}
