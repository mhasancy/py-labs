"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { MessageSquarePlus, X, Send, Loader2, Camera, Trash2 } from "lucide-react";
import { submitFeedback } from "@/app/actions/feedback";
import { Button } from "@/components/ui";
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
  useEffect(() => { if (open) messageRef.current?.focus(); }, [open]);

  function close() { setOpen(false); requestAnimationFrame(() => triggerRef.current?.focus()); }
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

  return <>
    <Button ref={triggerRef} type="button" onClick={() => { setOpen(true); setSent(false); }} aria-label="Send feedback" aria-expanded={open} aria-controls="feedback-panel" data-testid="button-feedback-collapsed" style={{ zoom: "calc(1 / var(--font-scale, 1))" }} className={`fixed right-[max(1rem,env(safe-area-inset-right,1rem))] bottom-[max(1rem,env(safe-area-inset-bottom,1rem))] z-50 size-11 rounded-full shadow-lg ${open ? "hidden" : ""}`}>
      <MessageSquarePlus size={18} />
    </Button>
    {open ? <section id="feedback-panel" role="region" aria-labelledby="feedback-title" onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); close(); } }} style={{ zoom: "calc(1 / var(--font-scale, 1))" }} className="fixed right-[max(1rem,env(safe-area-inset-right,1rem))] bottom-[max(1rem,env(safe-area-inset-bottom,1rem))] z-50 max-h-[85vh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-border bg-card p-4 shadow-xl" data-testid="panel-feedback">
      <div className="flex items-center justify-between">
        <h2 id="feedback-title" className="text-sm font-semibold">Send feedback</h2>
        <Button variant="ghost" size="sm" onClick={close} aria-label="Close feedback"><X size={14} /></Button>
      </div>
      <p id="feedback-privacy" className="mt-2 text-xs text-muted-fg">Messages and optional screenshots are kept for 30 days with basic browser details. Remove passwords and personal information before sending.</p>
      <p role="status" aria-live="polite" className="mt-2 text-sm text-good" data-testid="text-feedback-sent">{sent ? "Thanks for your feedback!" : processingImage ? "Preparing screenshot…" : ""}</p>
      <p role="alert" className="mt-2 text-xs text-bad">{error}</p>
      {!sent ? <>
        <label htmlFor="feedback-message" className="mt-3 block text-xs font-medium">Your feedback</label>
        <textarea ref={messageRef} id="feedback-message" aria-describedby="feedback-privacy" value={message} onChange={event => setMessage(event.target.value)} onPaste={event => {
          const imageItem = Array.from(event.clipboardData.items).find(item => item.type.startsWith("image/"));
          const file = imageItem?.getAsFile();
          if (file) { event.preventDefault(); void attach(file); }
        }} placeholder="What could be better?" className="mt-1 w-full resize-y rounded-lg border border-border bg-bg px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary" rows={3} maxLength={2000} data-testid="input-feedback" />
        <input type="file" accept="image/jpeg,image/png,image/webp" ref={fileInputRef} aria-label="Choose a feedback screenshot" onChange={event => { const file = event.target.files?.[0]; if (file) void attach(file); event.target.value = ""; }} className="hidden" />
        {screenshot ? <div className="relative mt-2 rounded-lg border border-border p-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={screenshot} alt="Screenshot to be sent with feedback" className="max-h-28 w-full rounded object-contain" />
          <Button type="button" variant="ghost" size="sm" onClick={() => setScreenshot(null)} aria-label="Remove screenshot" className="absolute top-1 right-1 bg-card"><Trash2 size={14} /></Button>
        </div> : <Button variant="ghost" size="sm" type="button" disabled={processingImage || isPending} onClick={() => fileInputRef.current?.click()} className="mt-1"><Camera size={13} />Attach screenshot</Button>}
        <Button type="button" onClick={submit} disabled={isPending || processingImage || !message.trim()} className="mt-3 w-full" data-testid="button-feedback-submit">
          {isPending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}{isPending ? "Sending…" : "Send"}
        </Button>
      </> : null}
    </section> : null}
  </>;
}
