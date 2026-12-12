"use client";

import { useSyncExternalStore } from "react";
import type { BanglaNotes } from "@/content/types";
import { cn } from "@/lib/utils";
import { Paragraphs, inlineCode } from "./text";

/**
 * Bangla notes (WI-8): a "বাংলা" toggle in the lesson head shows the Bangla
 * notes under the English text. The choice lives in this browser only
 * (localStorage), so it needs no account and no request. The server render and
 * the first client render show the notes closed, so hydration always matches.
 */
export const BANGLA_STORAGE_KEY = "pylabs:bangla";
const CHANGE_EVENT = "pylabs:bangla-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function readChoice() {
  try {
    return window.localStorage.getItem(BANGLA_STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

export function useBangla() {
  return useSyncExternalStore(subscribe, readChoice, () => false);
}

export function setBangla(on: boolean) {
  try {
    if (on) window.localStorage.setItem(BANGLA_STORAGE_KEY, "on");
    else window.localStorage.removeItem(BANGLA_STORAGE_KEY);
  } catch {
    // Storage can be blocked; the toggle then lasts for this page only.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Says a note is a draft the owner has not checked; only staging builds keep drafts. */
function DraftLabel({ draft }: { draft: boolean }) {
  return draft ? (
    <p lang="en" className="text-sm text-warning-text" data-testid="text-bangla-draft">
      Draft Bangla note, not yet checked.
    </p>
  ) : null;
}

/** The toggle and, when it is on, the Bangla "why it matters" note. */
export function BanglaHead({ notes }: { notes: BanglaNotes }) {
  const on = useBangla();
  return (
    <div className="space-y-2">
      <button
        type="button"
        aria-pressed={on}
        onClick={() => setBangla(!on)}
        className={cn(
          "press tap inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-semibold",
          on ? "border-primary bg-primary-subtle text-primary-text" : "border-input text-foreground hover:border-foreground hover:bg-muted",
        )}
        data-testid="button-bangla"
      >
        <span lang="bn">বাংলা</span>
        <span className="sr-only">notes</span>
      </button>
      {on && notes.why_this_matters ? (
        <div className="measure space-y-1 border-l-2 border-primary-border pl-3" data-testid="bangla-why">
          <DraftLabel draft={notes.draft} />
          <div lang="bn">
            <Paragraphs text={notes.why_this_matters} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** The Bangla takeaways, under the English ones, while the toggle is on. */
export function BanglaTakeaways({ notes }: { notes: BanglaNotes }) {
  const on = useBangla();
  if (!on || !notes.key_takeaways?.length) return null;
  return (
    <div className="measure mt-4 space-y-1 border-l-2 border-primary-border pl-3" data-testid="bangla-takeaways">
      <DraftLabel draft={notes.draft} />
      <ul lang="bn" className="list-disc space-y-1 pl-4 text-base text-foreground">
        {notes.key_takeaways.map((point, index) => (
          <li key={index}>{inlineCode(point)}</li>
        ))}
      </ul>
    </div>
  );
}
