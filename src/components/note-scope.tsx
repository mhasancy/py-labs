"use client";

import { useEffect, useSyncExternalStore } from "react";

/** The note a page is about: the dock's Notes button opens this one. */
export type NoteContext = { key: string; label: string };

let current: NoteContext | null = null;
const listeners = new Set<() => void>();

function publish(next: NoteContext | null) {
  current = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The current page's note context, or null where only the general note applies. */
export function useNoteScope(): NoteContext | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}

/** Rendered by a lesson, module or course page, so the dock never parses URLs. */
export function NoteScope({ noteKey, label }: { noteKey: string; label: string }) {
  useEffect(() => {
    const mine = { key: noteKey, label };
    publish(mine);
    return () => {
      // A page that replaced this one keeps its own context.
      if (current === mine) publish(null);
    };
  }, [noteKey, label]);
  return null;
}
