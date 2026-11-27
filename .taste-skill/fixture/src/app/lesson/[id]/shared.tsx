import React from "react";

export const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

export function renderCodePills(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      const code = part.slice(1, -1);
      return (
        <code
          key={i}
          className="mx-0.5 inline-block rounded-md border border-border/80 bg-bg-subtle/80 dark:bg-card/90 px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground shadow-2xs"
        >
          {code}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

/** Status line for hint, solution and answer reveals (sign-in prompt, throttling). */
export function RevealNotice({ message }: { message: string | null }) {
  return message ? (
    <p role="status" className="text-xs font-semibold text-amber-700 dark:text-amber-300">
      {message}
    </p>
  ) : null;
}
