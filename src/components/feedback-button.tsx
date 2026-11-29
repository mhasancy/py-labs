"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { MessageSquarePlus, X, Send, Loader2, Camera, Trash2 } from "lucide-react";
import { submitFeedback } from "@/app/actions/feedback";
import { Button } from "@/components/ui";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { FEEDBACK_MAX_SCREENSHOT_BYTES } from "@/lib/feedback-validation";

/** Export fresh pixels; the server independently strips JPEG metadata. */
async function processImageFile(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) throw new Error("Choose a JPEG, PNG or WebP image under 8 MiB.");
  const bitmap = await createImageBitmap(file);
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 20_000_000) throw new Error("The image dimensions are too large.");
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not process the screenshot.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.8, 0.6, 0.4]) {
      const result = canvas.toDataURL("image/jpeg", quality);
      if (result.length <= Math.ceil(FEEDBACK_MAX_SCREENSHOT_BYTES / 3) * 4 + 23) return result;
    }
    throw new Error("Choose a smaller screenshot.");
  } finally { bitmap.close(); }
}

export function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [processingImage, setProcessingImage] = useState(false);
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      document.body.setAttribute("data-feedback-open", "true");
    } else {
      document.body.removeAttribute("data-feedback-open");
    }
    return () => {
      document.body.removeAttribute("data-feedback-open");
    };
  }, [open]);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setSent(false);
    }
  }

  function close() {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  async function attach(file: File) {
    setError("");
    setProcessingImage(true);
    try { setScreenshot(await processImageFile(file)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "The screenshot could not be processed."); }
    finally { setProcessingImage(false); }
  }

  function submit() {
    if (!message.trim() || isPending || processingImage) return;
    setError("");
    startTransition(async () => {
      try {
        const result = await submitFeedback(message.trim(), screenshot ?? undefined, {
          url: (window.location.pathname + window.location.search + window.location.hash) || "/",
          viewport: `${window.innerWidth}x${window.innerHeight}`,
          language: navigator.language,
        });
        if (!result.ok) { setError(result.error); return; }
        setSent(true); setMessage(""); setScreenshot(null);
      } catch { setError("Feedback could not be sent. Your message is still here; try again later."); }
    });
  }

  return (
    <div>
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <button
            ref={triggerRef}
            type="button"
            aria-label="Send feedback"
            aria-expanded={open}
            aria-controls="feedback-panel"
            data-testid="button-feedback-collapsed"
            className="dock-button relative"
          >
            <MessageSquarePlus size={16} aria-hidden="true" />
            <span className="dock-label" aria-hidden="true">
              Feedback
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          side="top"
          sideOffset={12}
          style={{ zoom: "calc(1 / var(--font-scale, 1))" }}
          className="w-88 max-w-[calc(100vw-2rem)] max-h-[85vh] overflow-y-auto p-4 rounded-lg border border-border bg-popover shadow-card z-50"
          // The portal mounts after `open` commits, so an effect cannot reach the
          // textarea yet. Replace Radix's default first-tabbable focus (the Close
          // button) so keyboard users can type straight away.
          onOpenAutoFocus={(event) => {
            if (!messageRef.current) return;
            event.preventDefault();
            messageRef.current.focus();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              close();
            }
          }}
        >
          <section id="feedback-panel" role="region" aria-labelledby="feedback-title" data-testid="panel-feedback">
            <div
              className="flex items-center justify-between pb-2"
            >
              <h2 id="feedback-title" className="text-lg font-bold tracking-tight text-foreground">Send feedback</h2>
              <Button variant="ghost" size="sm" onClick={close} aria-label="Close feedback" className="h-7 w-7 p-0 cursor-pointer"><X size={14} /></Button>
            </div>
            <p
              id="feedback-privacy"
              className="text-xs text-muted-foreground leading-relaxed"
            >
              Messages and optional screenshots are kept for 30 days with basic browser details. Remove passwords and personal information before sending.
            </p>
            <p role="status" aria-live="polite" className="mt-2 text-sm text-success-text font-medium" data-testid="text-feedback-sent">{sent ? "Thanks for your feedback!" : processingImage ? "Preparing screenshot…" : ""}</p>
            {error ? <p role="alert" className="mt-2 text-xs text-danger-text">{error}</p> : null}
            {!sent ? (
              <>
                <div
                  className="mt-3"
                >
                  <label htmlFor="feedback-message" className="block text-xs font-medium text-foreground">Your feedback</label>
                  <textarea
                    ref={messageRef}
                    id="feedback-message"
                    aria-describedby="feedback-privacy"
                    value={message}
                    onChange={event => setMessage(event.target.value)}
                    onPaste={event => {
                      const imageItem = Array.from(event.clipboardData.items).find(item => item.type.startsWith("image/"));
                      const file = imageItem?.getAsFile();
                      if (file) { event.preventDefault(); void attach(file); }
                    }}
                    placeholder="What happened, and what did you expect?"
                    className="mt-1 w-full resize-y rounded-md border border-border bg-background px-3 py-2 text-base md:text-sm"
                    rows={3}
                    maxLength={2000}
                    data-testid="input-feedback"
                  />
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  ref={fileInputRef}
                  aria-label="Choose a feedback screenshot"
                  onChange={event => { const file = event.target.files?.[0]; if (file) void attach(file); event.target.value = ""; }}
                  className="hidden"
                />
                <div
                  className="mt-2"
                >
                  {screenshot ? (
                    <div className="relative rounded-lg border border-border p-1 bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={screenshot} alt="Screenshot to be sent with feedback" className="max-h-28 w-full rounded object-contain" />
                      <Button type="button" variant="ghost" size="sm" onClick={() => setScreenshot(null)} aria-label="Remove screenshot" className="absolute top-1 right-1 bg-card shadow-sm cursor-pointer"><Trash2 size={14} /></Button>
                    </div>
                  ) : (
                    <Button variant="ghost" size="sm" type="button" disabled={processingImage || isPending} onClick={() => fileInputRef.current?.click()} className="cursor-pointer text-xs text-muted-foreground hover:text-foreground"><Camera size={13} className="mr-1" />Attach screenshot</Button>
                  )}
                </div>
                <div
                  className="mt-3"
                >
                  <Button
                    type="button"
                    onClick={submit}
                    disabled={isPending || processingImage || !message.trim()}
                    className="w-full cursor-pointer"
                    data-testid="button-feedback-submit"
                  >
                    {isPending ? <Loader2 size={14} className="animate-spin mr-1" /> : <Send size={14} className="mr-1" />}{isPending ? "Sending…" : "Send"}
                  </Button>
                </div>
              </>
            ) : null}
          </section>
        </PopoverContent>
      </Popover>
    </div>
  );
}
