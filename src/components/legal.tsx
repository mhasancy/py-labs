import type { ReactNode } from "react";
import { Badge } from "@/components/ui";
import { PageHero } from "@/components/run-it";
import { cn } from "@/lib/utils";

/**
 * The frame of the legal pages, `/privacy` and `/terms`: a compact head, a rail
 * of numbered clauses and one column of text. Tokens and layout only, so the
 * policy copy stays in the pages and these blocks only place it. Server
 * components.
 */

export type LegalSectionLink = { id: string; title: string };

/** The page grid: head across, rail of clauses on the left, text on the right. */
export function LegalPage({ children }: { children: ReactNode }) {
  return <div className="legal-grid">{children}</div>;
}

/** The page head and, beside the text, the in-page links to every clause. */
export function LegalHero({
  id,
  title,
  updated,
  lede,
  sections,
}: {
  id: string;
  title: string;
  /** The "Last updated" date, shown first in the lede. */
  updated: string;
  lede: string;
  sections: LegalSectionLink[];
}) {
  return (
    <>
      <PageHero
        id={id}
        size="compact"
        title={title}
        lede={
          <p>
            <span className="font-semibold text-foreground">Last updated: {updated}.</span> {lede}
          </p>
        }
      />
      <nav aria-label={`${title} sections`} className="pt-6 xl:pt-10">
        <ol className="xl:reader-rail max-xl:grid max-xl:gap-x-8 max-xl:border-b max-xl:border-border-subtle max-xl:pb-6 max-xl:sm:grid-cols-2">
          {sections.map((section, index) => (
            <li key={section.id}>
              <a href={`#${section.id}`} className="rail-link max-xl:min-h-11">
                <span className="w-6 shrink-0 tabular-nums" aria-hidden="true">
                  {index + 1}
                </span>
                {section.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}

/** One of the three commitments under the head. */
export function LegalPrinciple({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5 border-t-2 border-primary pt-3">
      <h3 className="text-lg font-bold tracking-tight text-foreground">{title}</h3>
      <p className="text-base leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}

/** The commitments row: a named group of three `LegalPrinciple` blocks. */
export function LegalPrinciples({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-labelledby="legal-principles" className="pt-8 xl:pt-10">
      <h2 id="legal-principles" className="sr-only">
        {label}
      </h2>
      <div className="grid gap-x-8 gap-y-6 lg:grid-cols-3">{children}</div>
    </section>
  );
}

/** A numbered clause: its number in the gutter, its title, one plain line, and its body. */
export function LegalSection({
  id,
  index,
  title,
  lede,
  children,
}: {
  id: string;
  index: number;
  title: string;
  lede: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-16 space-y-6 pt-14">
      <div className="border-t border-border pt-5">
        <h2 id={`${id}-title`} className="text-title">
          <span className="text-muted-foreground">{index + 1}. </span>
          {title}
        </h2>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted-foreground">{lede}</p>
      </div>
      {children}
    </section>
  );
}

/**
 * A block inside a clause. `tone` is meaning, not decoration: `success` for
 * what the platform does to protect you, `danger` for an irreversible action.
 */
export function LegalBox({
  title,
  tag,
  tone = "neutral",
  children,
}: {
  title?: string;
  /** A short fact beside the title (a limit, a job). */
  tag?: { label: string; tone?: "neutral" | "good" | "warn" };
  tone?: "neutral" | "success" | "danger";
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "space-y-1.5 text-base",
        tone === "neutral" ? "border-t border-border-subtle pt-3" : null,
        tone === "success" ? "rounded-md border border-success-border bg-success-subtle px-5 py-3" : null,
        tone === "danger" ? "rounded-md border border-danger-border bg-danger-subtle px-5 py-3" : null,
      )}
    >
      {title ? (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3
            className={cn(
              "font-bold",
              tone === "success" ? "text-success-text" : null,
              tone === "danger" ? "text-danger-text" : null,
              tone === "neutral" ? "text-foreground" : null,
            )}
          >
            {title}
          </h3>
          {tag ? <Badge tone={tag.tone ?? "neutral"}>{tag.label}</Badge> : null}
        </div>
      ) : null}
      <div className={cn("max-w-3xl space-y-2 leading-relaxed", tone === "neutral" ? "text-muted-foreground" : "text-foreground")}>{children}</div>
    </div>
  );
}

/** A bulleted list inside a `LegalBox`. */
export function LegalList({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-4 marker:text-muted-foreground">{children}</ul>;
}

/** A mono token inside policy copy (a cookie flag, a storage name). */
export function LegalCode({ children }: { children: ReactNode }) {
  return <code className="font-mono text-sm text-foreground">{children}</code>;
}
