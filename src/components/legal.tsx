import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui";
import { PageHero, SectionHead, Window } from "@/components/run-it";
import { cn } from "@/lib/utils";

/**
 * Run it frame for the Tier 3 legal pages (R6): `/privacy` and `/terms`.
 * Tokens and layout only, so the policy copy stays in the pages and these
 * blocks only place it. Server components.
 */

export type LegalSectionLink = { id: string; title: string };

/** Two-digit section number, used as the eyebrow and in the contents. */
function sectionNumber(index: number): string {
  return String(index + 1).padStart(2, "0");
}

/** The page hero with an "on this page" window of in-page links. */
export function LegalHero({
  id,
  eyebrow,
  title,
  updated,
  lede,
  sections,
}: {
  id: string;
  eyebrow: string;
  title: string;
  /** The "Last updated" date, shown first in the lede. */
  updated: string;
  lede: string;
  sections: LegalSectionLink[];
}) {
  return (
    <PageHero
      id={id}
      eyebrow={eyebrow}
      title={title}
      lede={
        <p>
          <span className="font-mono text-sm text-foreground">Last updated: {updated}.</span> {lede}
        </p>
      }
      panel={
        <Window label="on this page" bodyClassName="p-0">
          <nav aria-label={`${title} sections`}>
            <ol className="divide-y divide-border-subtle text-sm">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-primary-subtle"
                  >
                    <span className="font-mono text-xs text-muted-foreground">{sectionNumber(index)}</span>
                    <span className="min-w-0 flex-1 truncate">{section.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </Window>
      }
    />
  );
}

/** One of the three commitments under the hero. */
export function LegalPrinciple({
  icon: Icon,
  tone,
  badge,
  badgeTone = "neutral",
  title,
  children,
}: {
  icon: LucideIcon;
  tone: "primary" | "success" | "warning";
  badge: string;
  badgeTone?: "neutral" | "primary" | "good";
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <span
          className={cn(
            "flex size-9 items-center justify-center rounded-lg",
            tone === "primary" ? "bg-primary-subtle text-primary-text" : null,
            tone === "success" ? "bg-success-subtle text-success-text" : null,
            tone === "warning" ? "bg-warning-subtle text-warning-text" : null,
          )}
        >
          <Icon size={18} aria-hidden="true" />
        </span>
        <Badge tone={badgeTone} className="text-2xs">
          {badge}
        </Badge>
      </div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}

/** The commitments row: a named group of three `LegalPrinciple` cards. */
export function LegalPrinciples({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-labelledby="legal-principles" className="space-y-3">
      <h2 id="legal-principles" className="sr-only">
        {label}
      </h2>
      <div className="grid gap-4 sm:grid-cols-3">{children}</div>
    </section>
  );
}

/** A numbered policy section: a `SectionHead` (eyebrow 01 to 08) and its body. */
export function LegalSection({
  id,
  index,
  title,
  lede,
  badge,
  badgeTone = "neutral",
  children,
}: {
  id: string;
  index: number;
  title: string;
  lede: string;
  badge: string;
  badgeTone?: "neutral" | "primary" | "good";
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 space-y-5 border-t border-border pt-10">
      <SectionHead
        id={`${id}-title`}
        eyebrow={`Section ${sectionNumber(index)}`}
        title={title}
        lede={lede}
        size="md"
        action={
          <Badge tone={badgeTone} className="text-xs">
            {badge}
          </Badge>
        }
      />
      {children}
    </section>
  );
}

/**
 * A card inside a section. `tone` is meaning, not decoration: `success` for
 * what the platform does to protect you, `danger` for an irreversible action.
 */
export function LegalBox({
  icon: Icon,
  iconTone = "primary",
  title,
  tag,
  tone = "neutral",
  children,
}: {
  icon?: LucideIcon;
  iconTone?: "primary" | "success" | "warning";
  title?: string;
  /** A small badge on the right of the title (a limit, a job). */
  tag?: { label: string; tone?: "neutral" | "good" | "warn" };
  tone?: "neutral" | "success" | "danger";
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "space-y-2 rounded-xl border p-4 text-sm",
        tone === "neutral" ? "border-border bg-muted" : null,
        tone === "success" ? "border-success-border bg-success-subtle" : null,
        tone === "danger" ? "border-danger-border bg-danger-subtle" : null,
      )}
    >
      {title ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            className={cn(
              "flex items-center gap-2 font-semibold",
              tone === "success" ? "text-success-text" : null,
              tone === "danger" ? "text-danger-text" : null,
              tone === "neutral" ? "text-foreground" : null,
            )}
          >
            {Icon ? (
              <Icon
                size={16}
                aria-hidden="true"
                className={cn(
                  "shrink-0",
                  tone === "neutral" && iconTone === "primary" ? "text-primary-text" : null,
                  tone === "neutral" && iconTone === "success" ? "text-success-text" : null,
                  tone === "neutral" && iconTone === "warning" ? "text-warning-text" : null,
                )}
              />
            ) : null}
            <span>{title}</span>
          </h3>
          {tag ? (
            <Badge tone={tag.tone ?? "neutral"} className="text-2xs">
              {tag.label}
            </Badge>
          ) : null}
        </div>
      ) : null}
      <div className="space-y-2 leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}

/** A bulleted list inside a `LegalBox`. */
export function LegalList({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-4 marker:text-muted-foreground">{children}</ul>;
}

/** A mono token inside policy copy (a cookie flag, a storage name). */
export function LegalCode({ children }: { children: ReactNode }) {
  return <code className="font-mono text-xs text-foreground">{children}</code>;
}
