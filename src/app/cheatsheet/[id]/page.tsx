import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Lightbulb } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { PageHero, SectionHead, Window } from "@/components/run-it";
import { PythonCode } from "@/components/python-code";
import { getCheatSheet, getModule, CHEATSHEETS } from "@/content";
import { Crumbs } from "@/components/crumbs";
import { SaveButton } from "@/components/save-button";
import { currentUser } from "@/lib/session";
import { isBookmarked } from "@/db/queries/learning";

export function generateStaticParams() {
  return CHEATSHEETS.map((sheet) => ({ id: sheet.moduleId }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const sheet = getCheatSheet(id);
  if (!sheet) return { title: "Cheat sheet not found" };
  return { title: sheet.title, description: sheet.intro };
}

/** A section heading's in-page anchor. */
const anchor = (heading: string) => `sheet-${heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

export default async function CheatSheetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sheet = getCheatSheet(id);
  const courseModule = getModule(id);
  if (!sheet) notFound();

  const user = await currentUser();
  const isSaved = user
    ? await isBookmarked(user.id, "cheatsheet", sheet.moduleId)
    : false;

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <Crumbs
        items={[
          { label: "Cheat sheets", href: "/cheatsheets" },
          { label: sheet.title },
        ]}
      />
      <PageHero
        id="cheatsheet-title"
        eyebrow={courseModule?.title ?? "Course reference"}
        title={sheet.title}
        lede={sheet.intro}
        actions={
          <>
            {courseModule ? (
              <ButtonLink
                href={`/module/${courseModule.id}`}
                variant="outline"
                className="press rounded-full"
              >
                <BookOpen size={16} aria-hidden="true" /> Open module
              </ButtonLink>
            ) : null}
            {user ? (
              <SaveButton
                kind="cheatsheet"
                targetId={sheet.moduleId}
                initialSaved={isSaved}
              />
            ) : null}
          </>
        }
        panel={
          <Window label="on this sheet" bodyClassName="p-0">
            <ol className="divide-y divide-border-subtle text-sm">
              {sheet.sections.map((section, index) => (
                <li key={section.heading}>
                  <a
                    href={`#${anchor(section.heading)}`}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-primary-subtle"
                  >
                    <span className="font-mono text-xs text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1 truncate">{section.heading}</span>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">{section.rows.length}</span>
                  </a>
                </li>
              ))}
            </ol>
          </Window>
        }
      />
      <div className="space-y-10">
        {sheet.sections.map((section, index) => (
          <section key={section.heading} aria-labelledby={anchor(section.heading)} className="scroll-mt-20 space-y-4">
            <SectionHead
              id={anchor(section.heading)}
              eyebrow={String(index + 1).padStart(2, "0")}
              title={section.heading}
              size="md"
            />
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              {section.rows.map((row) => (
                <div
                  key={row.code}
                  className="grid gap-3 border-b border-border-subtle p-4 last:border-b-0 md:grid-cols-2 md:gap-6"
                >
                  <PythonCode code={row.code} />
                  <div className="flex items-start gap-2 self-center text-sm leading-relaxed text-muted-foreground">
                    <Lightbulb
                      size={14}
                      className="mt-0.5 shrink-0 text-highlight-text"
                      aria-hidden="true"
                    />
                    <div dangerouslySetInnerHTML={{ __html: row.note }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      <ButtonLink href="/cheatsheets" variant="outline" className="press rounded-full">
        <ArrowLeft size={16} aria-hidden="true" /> All cheat sheets
      </ButtonLink>
    </div>
  );
}
