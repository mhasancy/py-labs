import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";
import { ButtonLink, PageHeader } from "@/components/ui";
import { getCheatSheet, getModule, CHEATSHEETS } from "@/content";
import { Crumbs } from "@/components/crumbs";
import { SaveButton } from "@/components/save-button";
import { currentUser } from "@/lib/session";
import { isBookmarked } from "@/lib/queries";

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
      <div className="space-y-7">
        {sheet.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="mb-3 text-xl font-semibold">{section.heading}</h2>
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              {section.rows.map((row) => (
                <div
                  key={row.code}
                  className="grid gap-3 border-b border-border p-4 last:border-b-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-6"
                >
                  <pre className="overflow-x-auto rounded-md bg-code-bg p-3 font-mono text-sm leading-relaxed text-fg">
                    {row.code}
                  </pre>
                  <div
                    className="self-center text-sm leading-relaxed text-muted-fg"
                    dangerouslySetInnerHTML={{ __html: row.note }}
                  />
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
