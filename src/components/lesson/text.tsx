import { Fragment, type ReactNode } from "react";
import { parseTierHeading } from "@/lib/level-tiers";

/** Authored lesson text marks code with backticks; each `span` becomes an inline code chip. */
export function inlineCode(text: string): ReactNode {
  return text.split(/(`[^`]+`)/g).map((part, index) =>
    part.length > 2 && part.startsWith("`") && part.endsWith("`") ? (
      <code
        key={index}
        className="mx-0.5 rounded-md border border-border bg-code-ground px-1.5 py-0.5 font-mono text-xs font-semibold text-syn-fg"
      >
        {part.slice(1, -1)}
      </code>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

/** Paragraphs separated by a blank line, each with inline code chips. */
export function Paragraphs({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className ?? "space-y-3 text-base leading-relaxed text-foreground"}>
      {text.split(/\n\s*\n/).map((paragraph, index) => (
        <p key={index}>{inlineCode(paragraph)}</p>
      ))}
    </div>
  );
}

/** Some authored code fields arrive wrapped in a Markdown fence. */
export function stripFences(code: string): string {
  return code
    .trim()
    .replace(/^```(?:python|py)?[ \t]*\n?/, "")
    .replace(/\n?```$/, "")
    .trim();
}

/** A Python file name for an editor caption, derived from a title. */
export function fileName(title: string, suffix = ""): string {
  const stem = title.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "lesson";
  return `${stem}${suffix}.py`;
}

/**
 * Lesson titles carry a difficulty marker ("Level 2 (Building Up): ...",
 * "Beginner Pitfall: ..."). Returns the clean title and the tier chip, if any.
 */
export function TitleWithTier({ title, as: Heading = "h3" }: { title: string; as?: "h3" | "h4" }) {
  const { tier, cleanTitle } = parseTierHeading(title);
  return (
    <div className="space-y-2">
      {tier ? <span className={tier.className}>{tier.label}</span> : null}
      <Heading className="text-lg font-bold leading-snug text-foreground">{cleanTitle || title}</Heading>
    </div>
  );
}

/** Status line for hint, solution and answer reveals (sign-in prompt, throttling). */
export function RevealNotice({ message }: { message: string | null }) {
  return message ? (
    <p role="status" className="text-xs font-semibold text-warning-text">
      {message}
    </p>
  ) : null;
}
