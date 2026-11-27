"use client";

import { useState } from "react";
import { Maximize2 } from "lucide-react";
import { Button } from "@/components/ui";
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
    <div className="mt-3">
      <Button variant="ghost"
        type="button"
        onClick={() => setOpen(true)}
        className="group relative block max-w-sm overflow-hidden rounded-lg border border-border bg-background p-1 transition-all hover:border-primary-border hover:shadow-card text-left"
        title="Click to view full screenshot"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className="max-h-40 w-full rounded object-contain transition-transform group-hover:scale-[1.02]"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-muted opacity-0 transition-opacity group-hover:opacity-100">
          <span className="flex items-center gap-1.5 rounded-md bg-card px-2.5 py-1 text-xs font-medium text-foreground shadow">
            <Maximize2 size={13} /> View full image
          </span>
        </div>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] border-border bg-popover p-4 sm:max-w-4xl sm:p-6">
          <DialogHeader className="flex flex-row items-center justify-between pb-2 border-b border-border">
            <DialogTitle className="text-sm font-semibold">
              Feedback Screenshot Preview
            </DialogTitle>
          </DialogHeader>
          <div className="mt-3 flex items-center justify-center overflow-auto max-h-[78vh] rounded-lg bg-muted p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              className="max-h-[75vh] w-auto max-w-full rounded object-contain shadow-sm"
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
