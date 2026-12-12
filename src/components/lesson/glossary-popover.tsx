"use client";

import { useRef } from "react";
import { ArrowRight } from "lucide-react";
import Link from "@/components/link";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import type { GlossaryPopoverProps } from "./glossary-terms";

/**
 * A glossary term's short definition, placed against the term button that
 * opened it. Loaded on demand by `GlossaryTerms`. Escape or a tap elsewhere
 * closes it; Escape puts focus back on the term.
 */
export function GlossaryPopover({ term, anchor, onClose }: GlossaryPopoverProps) {
  const anchorRef = useRef<HTMLElement>(anchor);
  const byEscape = useRef(false);
  return (
    <Popover
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <PopoverAnchor virtualRef={anchorRef} />
      <PopoverContent
        side="bottom"
        align="start"
        aria-label={term.name}
        data-testid="glossary-popover"
        className="space-y-2"
        // The term itself toggles the popover; a press on it is not a press outside.
        onPointerDownOutside={(event) => {
          if (event.target instanceof Node && anchor.contains(event.target)) event.preventDefault();
        }}
        onEscapeKeyDown={() => {
          byEscape.current = true;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (byEscape.current) anchor.focus({ preventScroll: true });
        }}
      >
        <p className="font-mono text-sm font-semibold text-foreground">{term.name}</p>
        <p className="text-sm text-muted-foreground">{term.summary}</p>
        <Link
          href={term.href}
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary-text underline underline-offset-2"
        >
          Open in the reference
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </PopoverContent>
    </Popover>
  );
}
