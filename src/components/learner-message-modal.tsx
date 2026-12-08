"use client";

import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui";
import { formatDateTime } from "@/lib/date";
import type { LearnerMessage } from "@/lib/message-validation";

/** The dialog closes itself after this long unless the learner points at it or moves focus inside. */
export const MESSAGE_AUTO_CLOSE_MS = 10_000;

/**
 * One-time messages from PyLabs, loaded on demand by MessageLoader after they
 * were claimed, so each is shown exactly once. Several stack, newest first.
 * Focus starts on Close, Escape closes, and focus returns where it was. The
 * dialog closes after ten seconds; pointing at it, or moving focus inside it
 * after it opens, stops the clock until the pointer or focus leaves.
 */
export function LearnerMessageModal({ messages, onClose }: { messages: LearnerMessage[]; onClose: () => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const remaining = useRef(MESSAGE_AUTO_CLOSE_MS);
  const opened = useRef(false);
  const paused = hovered || focused;

  useEffect(() => {
    if (paused) return;
    const started = Date.now();
    const timer = window.setTimeout(onClose, remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - started));
    };
  }, [paused, onClose]);

  const newestFirst = [...messages].sort((a, b) => b.id - a.id);

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        showCloseButton={false}
        data-testid="learner-message"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          closeRef.current?.focus();
          opened.current = true;
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={(event) => {
          // The opening focus on Close is ours; only the learner's own moves stop the clock.
          if (opened.current && (event.target as Node) !== closeRef.current) setFocused(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Tab") setFocused(true);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
        }}
      >
        <DialogHeader>
          <DialogTitle>Message from PyLabs</DialogTitle>
          <DialogDescription className="text-sm">
            Shown once. It closes by itself in 10 seconds; point at it or move into it to keep it open.
          </DialogDescription>
        </DialogHeader>
        <ol className="grid gap-3" aria-label={messages.length > 1 ? `${messages.length} messages, newest first` : undefined}>
          {newestFirst.map((message) => (
            <li key={message.id} className="grid gap-1 border-t border-border-subtle pt-3 first:border-t-0 first:pt-0">
              <p className="text-base break-words whitespace-pre-wrap">{message.body}</p>
              <p className="text-sm text-muted-foreground">
                <time dateTime={new Date(message.createdAt).toISOString()}>{formatDateTime(message.createdAt)}</time>
              </p>
            </li>
          ))}
        </ol>
        <div className="h-0.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="message-countdown h-full bg-primary" data-paused={paused || undefined} />
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button ref={closeRef} data-testid="learner-message-close">
              Close
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
