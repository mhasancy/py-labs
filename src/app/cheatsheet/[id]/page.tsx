import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Lightbulb, Terminal } from "lucide-react";
import { ButtonLink, PageHeader } from "@/components/ui";
import { PythonCode } from "@/components/python-code";
import { getCheatSheet, getModule, CHEATSHEETS } from "@/content";
import { Crumbs } from "@/components/crumbs";
import { SaveButton } from "@/components/save-button";
import { currentUser } from "@/lib/session";
import { isBookmarked } from "@/db/queries/learning";
import { CheatSheetTimer } from "@/components/cheatsheet-timer";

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
    <div className="mx-auto max-w-4xl space-y-7">
      <Crumbs
        items={[
          { label: "Cheat sheets", href: "/cheatsheets" },
          { label: sheet.title },
        ]}
      />
      <PageHeader
        eyebrow={courseModule?.title ?? "Course reference"}
        title={sheet.title}
        lead={sheet.intro}
        actions={
          <>
            {courseModule ? (
              <ButtonLink
                href={`/module/${courseModule.id}`}
                variant="outline"
              >
                <BookOpen size={16} /> Open module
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
      />
      <CheatSheetTimer signedIn={Boolean(user)} />
      <div className="space-y-7">
        {sheet.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold">
              <span className="rounded-md bg-primary-subtle p-1.5 text-primary-text">
                <Terminal size={14} />
              </span>
              {section.heading}
            </h2>
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              {section.rows.map((row) => (
                <div
                  key={row.code}
                  className="grid gap-3 border-b border-border p-4 last:border-b-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-6"
                >
                  <PythonCode code={row.code} />
                  <div className="flex items-start gap-2 self-center text-sm leading-relaxed text-muted-foreground">
                    <Lightbulb
                      size={14}
                      className="mt-0.5 shrink-0 text-primary-text"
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
      <ButtonLink href="/cheatsheets" variant="outline">
        <ArrowLeft size={16} /> All cheat sheets
      </ButtonLink>
    </div>
  );
}
