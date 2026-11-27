"use client";

import { useEffect, useRef } from "react";

/**
 * Streams terminal text into the DOM by appending only the new tail.
 *
 * Replacing a <pre>'s text on every publication re-shapes and re-lays out the
 * entire transcript; during an output flood that is seconds of main-thread
 * text work and the page stops responding to input. During a run the
 * published snapshots only grow, so appending the delta keeps each
 * publication proportional to the new bytes. A non-monotonic change (a new
 * run's output, an error composition) replaces the node once. The exact full
 * text remains in the DOM for tests, grading and assistive technology.
 */
export function TerminalText({ text }: { text: string }) {
  const hostRef = useRef<HTMLSpanElement>(null);
  const previousRef = useRef("");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const previous = previousRef.current;
    if (text !== previous) {
      if (previous !== "" && text.length > previous.length && text.startsWith(previous)) {
        host.append(text.slice(previous.length));
      } else {
        host.textContent = text;
      }
      previousRef.current = text;
    }
  }, [text]);

  // display:contents keeps the span itself out of the layout, so the text
  // nodes flow as if they were direct children of the terminal <pre>.
  return <span ref={hostRef} className="contents" />;
}
