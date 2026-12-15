"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type AdminFeedbackImageProps = {
  src: string;
  alt?: string;
};

export function AdminFeedbackImage({
  src,
  alt = "Learner feedback screenshot",
}: AdminFeedbackImageProps) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block max-w-sm cursor-zoom-in overflow-hidden rounded-md border border-border hover:border-foreground"
        title="View full screenshot"
        aria-label="View full screenshot"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="max-h-40 w-full object-contain" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Screenshot</DialogTitle>
          </DialogHeader>
          <div className="flex max-h-[78vh] items-center justify-center overflow-auto rounded-md bg-muted p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              className="max-h-[75vh] w-auto max-w-full rounded-sm object-contain"
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
