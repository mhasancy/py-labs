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
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { MessageSquarePlus, X, Send, Loader2 } from "lucide-react";
import { submitFeedback } from "@/app/actions/feedback";

const LS_KEY = "MahadiLabs_feedback_seen";

/** The store never changes after hydration, so there is nothing to subscribe to. */
const subscribe = () => () => {};
const hydratedSnapshot = () => true;
const serverSnapshot = () => false;

export function FeedbackButton() {
  const hydrated = useSyncExternalStore(subscribe, hydratedSnapshot, serverSnapshot);

  // Read localStorage exactly once, via a lazy initialiser. This runs during
  // the first client render only, so it is neither an effect-driven cascading
  // render nor a ref mutation during render (both of which the React compiler
  // rejects, correctly). On the server the initialiser still runs but `window`
  // is absent, so it resolves to `false` and the component renders nothing
  // until `hydrated` flips.
  const [firstVisit] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(LS_KEY) === null;
    } catch {
      // Private-mode browsers can throw on localStorage access. Treat the
      // visitor as returning so the prompt stays out of the way.
      return false;
    }
  });

  // `null` = the visitor has not toggled the panel yet, so fall back to the
  // first-visit default. A concrete boolean is an explicit user choice.
  const [override, setOverride] = useState<boolean | null>(null);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!firstVisit) return;
    try {
      window.localStorage.setItem(LS_KEY, "1");
    } catch {
      // Non-fatal: the prompt will simply appear again next visit.
    }
  }, [firstVisit]);

  if (!hydrated) return null;

  const open = override ?? firstVisit;

  function handleSubmit() {
    const trimmed = message.trim();
    if (!trimmed) return;
    startTransition(async () => {
      await submitFeedback(trimmed);
      setSent(true);
      setMessage("");
      setTimeout(() => {
        setOverride(false);
        setSent(false);
      }, 2000);
    });
  }

  function handleClose() {
    setOverride(false);
  }

  // Collapsed: small round button
  if (!open) {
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
      className="fixed right-4 bottom-4 z-50 w-72 rounded-xl border border-border bg-card p-4 shadow-lg"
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
            placeholder="What could be better?"
            className="mt-3 w-full resize-none rounded-lg border border-border bg-bg px-3 py-2 text-sm outline-none transition-colors focus:border-primary"
            rows={3}
            maxLength={1000}
            data-testid="input-feedback"
          />
          <button
            onClick={handleSubmit}
            disabled={isPending || !message.trim()}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-50"
            data-testid="button-feedback-submit"
          >
            {isPending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            {isPending ? "Sending…" : "Send"}
          </button>
        </>
      )}
    </div>
  );
}
