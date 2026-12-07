import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookOpen } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { PageHero, SectionHead } from "@/components/run-it";
import { PythonCode } from "@/components/python-code";
import { getCheatSheet, getModule } from "@/content";
import { Crumbs } from "@/components/crumbs";
import { cheatSheetHref, CHEATSHEETS_PATH, moduleHref } from "@/lib/course-url";
import { moduleParams, requireModule } from "@/lib/routes";

export function generateStaticParams() {
  return moduleParams((courseModule) => Boolean(getCheatSheet(courseModule.id)));
}

type Params = Promise<{ course: string; module: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const sheet = getCheatSheet((await params).module);
  if (!sheet) return { title: "Cheat sheet not found" };
  return { title: sheet.title, description: sheet.intro };
}

/** A section heading's in-page anchor. */
const anchor = (heading: string) => `sheet-${heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

export default async function CheatSheetPage({ params }: { params: Params }) {
  const segments = await params;
  const { course, courseModule } = requireModule(segments.course, segments.module, cheatSheetHref);
  const sheet = getCheatSheet(courseModule.id);
  if (!sheet) notFound();

  return (
    <div className="frame-xl max-xl:gap-y-block">
      <div className="xl:col-span-12">
        <PageHero
          crumbs={<Crumbs items={[{ label: "Cheat sheets", href: CHEATSHEETS_PATH }, { label: sheet.title }]} />}
          id="cheatsheet-title"
          title={sheet.title}
          lede={sheet.intro}
          actions={
            courseModule ? (
              <ButtonLink href={moduleHref(course.id, courseModule.id)} variant="outline" size="sm">
                <BookOpen aria-hidden="true" /> Open module: {courseModule.title}
              </ButtonLink>
            ) : null
          }
        />
      </div>
      <nav aria-label="On this sheet" className="xl:reader-rail max-xl:border-b max-xl:border-border-subtle max-xl:pb-block xl:col-span-3 xl:self-start">
        <ol className="rail-out max-xl:grid max-xl:grid-cols-2">
          {sheet.sections.map((section) => (
            <li key={section.heading}>
              <a href={`#${anchor(section.heading)}`} className="rail-link max-xl:min-h-11">
                {section.heading}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="min-w-0 space-y-section xl:col-span-9">
        {sheet.sections.map((section) => (
          <section key={section.heading} aria-labelledby={anchor(section.heading)} className="scroll-mt-20">
            <SectionHead id={anchor(section.heading)} title={section.heading} className="scroll-mt-20 pb-4" />
            <div className="border-b border-border-subtle">
              {section.rows.map((row) => (
                <div key={row.code} className="grid gap-x-column gap-y-2 border-t border-border-subtle py-3 md:grid-cols-2 md:items-center">
                  <PythonCode code={row.code} />
                  <div
                    className="prose-lesson text-base text-muted-foreground"
                    dangerouslySetInnerHTML={{ __html: row.note }}
                  />
                </div>
              ))}
            </div>
          </section>
        ))}
        <ButtonLink href="/cheatsheets" variant="outline">
          All cheat sheets
        </ButtonLink>
      </div>
    </div>
  );
}
