"use client";

/**
 * A floating feedback button. On first visit it shows an expanded prompt with
 * a text area; after the first dismissal or submission it collapses into a
 * small round icon button at the bottom-right corner. The expanded/collapsed
 * state is persisted in localStorage so each visitor only sees the full prompt
 * once.
 *
 * Hydration note: `localStorage` does not exist during server rendering, so the
 * first-visit decision cannot be part of the server-rendered markup. Previously
 * this component tracked a `mounted` flag and called `setMounted(true)` inside
 * an effect, which the React compiler correctly flags as a cascading render.
 * Instead, `useSyncExternalStore` reports "not hydrated" on the server and
 * "hydrated" on the client — the supported way to render differently after
 * hydration — and the localStorage read is a lazy ref initialisation during
 * render, which is stable across re-renders and StrictMode double-invocation.
 */
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { MessageSquarePlus, X, Send, Loader2, Camera, Trash2 } from "lucide-react";
import { submitFeedback } from "@/app/actions/feedback";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

const LS_KEY = "MahadiLabs_feedback_seen";

/** The store never changes after hydration, so there is nothing to subscribe to. */
const subscribe = () => () => {};
const hydratedSnapshot = () => true;
const serverSnapshot = () => false;

/** Resizes image via canvas to stay lightweight and within quota limits */
function processImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = () => reject(new Error("Failed to process image"));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export function FeedbackButton() {
  const hydrated = useSyncExternalStore(subscribe, hydratedSnapshot, serverSnapshot);

  const [firstVisit] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(LS_KEY) === null;
    } catch {
      return false;
    }
  });

  const [override, setOverride] = useState<boolean | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!firstVisit) return;
    try {
      window.localStorage.setItem(LS_KEY, "1");
    } catch {
      // Non-fatal
    }
    const timer = window.setTimeout(() => {
      if (override === null && !message.trim()) {
        setIsClosing(true);
        window.setTimeout(() => {
          setOverride(false);
          setIsClosing(false);
        }, 220);
      }
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [firstVisit, override, message]);

  function handleClose() {
    setIsClosing(true);
    setTimeout(() => {
      setOverride(false);
      setIsClosing(false);
    }, 220);
  }

  if (!hydrated) return null;

  const open = override ?? firstVisit;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const dataUrl = await processImageFile(file);
      setScreenshot(dataUrl);
    } catch {
      // Ignore image processing error
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          try {
            const dataUrl = await processImageFile(file);
            setScreenshot(dataUrl);
          } catch {
            // Ignore error
          }
          break;
        }
      }
    }
  };

  function handleSubmit() {
    const trimmed = message.trim();
    if (!trimmed) return;
    startTransition(async () => {
      const clientMeta = {
        url: typeof window !== "undefined" ? window.location.href : undefined,
        screen: typeof window !== "undefined" ? `${window.screen.width}x${window.screen.height}` : undefined,
        viewport: typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}` : undefined,
        language: typeof navigator !== "undefined" ? navigator.language : undefined,
        timezone: typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined,
        platform: typeof navigator !== "undefined" ? ((navigator as unknown as { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform) : undefined,
      };
      await submitFeedback(trimmed, screenshot ?? undefined, clientMeta);
      setSent(true);
      setMessage("");
      setScreenshot(null);
      setTimeout(() => {
        setOverride(false);
        setSent(false);
      }, 2000);
    });
  }

  // Collapsed: small round button
  if (!open && !isClosing) {
    return (
      <button
        onClick={() => {
          setOverride(true);
          setSent(false);
        }}
        className="fixed right-4 bottom-4 z-50 flex size-11 items-center justify-center rounded-full bg-primary text-primary-fg shadow-lg transition-transform hover:scale-110 active:scale-95"
        aria-label="Send feedback"
        data-testid="button-feedback-collapsed"
      >
        <MessageSquarePlus size={18} />
      </button>
    );
  }

  // Expanded panel
  return (
    <div
      className={cn(
        "fixed right-4 bottom-4 z-50 w-80 rounded-xl border border-border bg-card p-4 shadow-xl",
        isClosing ? "animate-feedback-out" : "animate-feedback-in",
      )}
      data-testid="panel-feedback"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Send feedback</h3>
        <button
          onClick={handleClose}
          className="rounded-md p-1 text-muted-fg transition-colors hover:bg-accent hover:text-fg"
          aria-label="Close feedback"
        >
          <X size={14} />
        </button>
      </div>
      {sent ? (
        <p className="mt-3 text-sm text-good" data-testid="text-feedback-sent">
          Thanks for your feedback!
        </p>
      ) : (
        <>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onPaste={handlePaste}
            placeholder="What could be better? (You can paste screenshots here)"
            className="mt-3 w-full resize-none rounded-lg border border-border bg-bg px-3 py-2 text-sm outline-none transition-colors focus:border-primary"
            rows={3}
            maxLength={1000}
            data-testid="input-feedback"
          />

          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
          />

          {screenshot ? (
            <div className="relative mt-2 overflow-hidden rounded-lg border border-border bg-bg p-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={screenshot}
                alt="Screenshot preview"
                className="max-h-28 w-full rounded object-cover"
              />
              <button
                type="button"
                onClick={() => setScreenshot(null)}
                className="absolute top-2 right-2 rounded-full bg-bg/80 p-1 text-bad hover:bg-bg shadow-sm"
                title="Remove screenshot"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ) : (
            <div className="mt-1 flex items-center justify-between">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs text-muted-fg transition-colors hover:text-primary"
              >
                <Camera size={13} />
                <span>Attach screenshot</span>
              </button>
              <span className="text-[10px] text-muted-fg">or paste image</span>
            </div>
          )}

          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isPending || !message.trim()}
            className="mt-3 w-full"
            data-testid="button-feedback-submit"
          >
            {isPending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            {isPending ? "Sending…" : "Send"}
          </Button>
        </>
      )}
    </div>
  );
}
