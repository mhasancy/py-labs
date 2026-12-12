"use client";

import { useEffect, useRef, useState, type ComponentType, type MouseEvent, type ReactNode, type SyntheticEvent } from "react";
import type { GlossaryTerm } from "@/content";

export type GlossaryPopoverProps = {
  term: GlossaryTerm;
  anchor: HTMLElement;
  onClose: () => void;
};

const load = () => import("./glossary-popover").then((module) => module.GlossaryPopover);

/** The term button an event came from, if any. */
const termButton = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLButtonElement>("button[data-term]") : null;

/**
 * Opens the short definition behind a glossary term. The term buttons are in
 * build-time HTML (script/content/glossary.mjs), so this listens around them
 * instead of rendering them. The popover and its positioning code load when a
 * term is reached for (pointer over, focus or a press), as `OnIntent` does for
 * menus; a page nobody taps downloads none of it.
 */
export function GlossaryTerms({ terms, children }: { terms: GlossaryTerm[]; children: ReactNode }) {
  const loading = useRef<Promise<ComponentType<GlossaryPopoverProps>> | null>(null);
  const [Popover, setPopover] = useState<ComponentType<GlossaryPopoverProps> | null>(null);
  const [open, setOpen] = useState<{ term: GlossaryTerm; anchor: HTMLButtonElement } | null>(null);

  const start = () => {
    loading.current ??= load().then(
      (Control) => {
        setPopover(() => Control);
        return Control;
      },
      (error) => {
        // Offline or a replaced build: the next reach tries again.
        loading.current = null;
        throw error;
      },
    );
    return loading.current;
  };

  const reach = (event: SyntheticEvent) => {
    if (termButton(event.target)) start().catch(() => undefined);
  };

  const press = (event: MouseEvent) => {
    const button = termButton(event.target);
    const term = button ? terms.find((entry) => entry.id === button.dataset.term) : undefined;
    if (!button || !term) return;
    event.preventDefault();
    // A second press on the open term closes it.
    if (open?.anchor === button) {
      setOpen(null);
      return;
    }
    start().then(
      () => setOpen({ term, anchor: button }),
      () => undefined,
    );
  };

  useEffect(() => {
    if (!open) return;
    open.anchor.setAttribute("aria-expanded", "true");
    return () => open.anchor.setAttribute("aria-expanded", "false");
  }, [open]);

  return (
    <div className="contents" onPointerOver={reach} onFocus={reach} onClick={press}>
      {children}
      {Popover && open ? <Popover key={open.term.id} term={open.term} anchor={open.anchor} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

/** Terms the concept text never names, as one line of the same buttons after the notes. */
export function MoreTerms({ terms }: { terms: GlossaryTerm[] }) {
  if (terms.length === 0) return null;
  return (
    <div className="prose-lesson text-base text-foreground" data-testid="more-terms">
      <p>
        Also in the reference:{" "}
        {terms.map((term, index) => (
          <span key={term.id}>
            {index > 0 ? ", " : null}
            <button type="button" className="term" data-term={term.id} aria-haspopup="dialog">
              <code>{term.name}</code>
            </button>
          </span>
        ))}
      </p>
    </div>
  );
}
