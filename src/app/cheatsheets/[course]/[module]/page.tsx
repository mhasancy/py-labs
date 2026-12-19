import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookOpen, FlaskConical, GraduationCap, Layers, Play } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { PageHero, SectionHead } from "@/components/run-it";
import { PythonCode } from "@/components/python-code";
import { getCheatSheet, getModule } from "@/content";
import { Crumbs } from "@/components/crumbs";
import { cheatSheetHref, CHEATSHEETS_PATH, flashcardsDeckHref, moduleExamHref, moduleHref, moduleLabHref } from "@/lib/course-url";
import { CopyCodeButton } from "@/components/copy-code-button";
import { PrintPageButton } from "@/components/print-page-button";
import { cheatSheetSnippetId } from "@/lib/cheatsheet-snippet";
import { moduleParams, requireModule } from "@/lib/routes";
import { cheatSheetDescription } from "@/lib/seo-descriptions";

export function generateStaticParams() {
  return moduleParams((courseModule) => Boolean(getCheatSheet(courseModule.id)));
}

type Params = Promise<{ course: string; module: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const sheet = getCheatSheet((await params).module);
  if (!sheet) return { title: "Cheat sheet not found" };
  const courseModule = getModule((await params).module);
  return { title: sheet.title, description: cheatSheetDescription(sheet.intro, courseModule?.title ?? sheet.title) };
}

/** A section heading's in-page anchor. */
const anchor = (heading: string) => `sheet-${heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

export default async function CheatSheetPage({ params }: { params: Params }) {
  const segments = await params;
  const { course, courseModule } = requireModule(segments.course, segments.module, cheatSheetHref);
  const sheet = getCheatSheet(courseModule.id);
  if (!sheet) notFound();
  /** Rows are numbered across the whole sheet, as `cheatSheetSnippet` counts them. */
  let rowNumber = 0;

  return (
    <div className="cheatsheet-page frame-xl max-xl:gap-y-block">
      <div className="xl:col-span-12">
        <p className="sheet-print-only text-sm text-muted-foreground">pylabs.mahadi.net</p>
        <PageHero
          crumbs={<Crumbs items={[{ label: "Cheat sheets", href: CHEATSHEETS_PATH }, { label: sheet.title }]} />}
          id="cheatsheet-title"
          title={sheet.title}
          lede={sheet.intro}
          actions={
            <div data-sheet-actions className="flex flex-wrap gap-2">
              <ButtonLink href={moduleLabHref(course.id, courseModule.id)} size="sm" data-testid="link-sheet-lab">
                <FlaskConical aria-hidden="true" /> Practise this in the Lab
              </ButtonLink>
              <ButtonLink href={moduleHref(course.id, courseModule.id)} variant="outline" size="sm">
                <BookOpen aria-hidden="true" /> Open module: {courseModule.title}
              </ButtonLink>
              <ButtonLink href={flashcardsDeckHref(courseModule.id)} variant="outline" size="sm" data-testid="link-sheet-flashcards">
                <Layers aria-hidden="true" /> Flashcards
              </ButtonLink>
              <ButtonLink href={moduleExamHref(course.id, courseModule.id)} variant="outline" size="sm" data-testid="link-sheet-exam">
                <GraduationCap aria-hidden="true" /> Module exam
              </ButtonLink>
              <PrintPageButton testId="button-print-sheet" />
            </div>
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
              {section.rows.map((row) => {
                const n = (rowNumber += 1);
                const codeId = `sheet-row-${n}`;
                return (
                  <div key={n} className="sheet-entry grid grid-cols-1 gap-x-column gap-y-2 border-t border-border-subtle py-3 md:grid-cols-2 md:items-center" data-testid="sheet-row">
                    <div id={codeId} className="min-w-0">
                      <PythonCode code={row.code} label={`Code, row ${n}`} />
                    </div>
                    <div className="min-w-0 space-y-2">
                      <div
                        className="prose-lesson text-base text-muted-foreground"
                        dangerouslySetInnerHTML={{ __html: row.note }}
                      />
                      {row.fragment ? (
                        <p className="text-sm text-muted-foreground">A shape to copy into your own code, not a whole program.</p>
                      ) : null}
                      <div data-sheet-actions className="flex flex-wrap gap-1">
                        <CopyCodeButton code={row.code} targetId={codeId} label={`row ${n}`} />
                        {/* A fragment is not a whole program, so it would only fail in the Playground. */}
                        {row.fragment ? null : (
                          <ButtonLink
                            href={`/playground?snippet=${encodeURIComponent(cheatSheetSnippetId(courseModule.id, n))}`}
                            variant="ghost"
                            size="sm"
                            aria-label={`Open in Playground, row ${n}`}
                            data-testid="link-row-playground"
                          >
                            <Play aria-hidden="true" /> Open in Playground
                          </ButtonLink>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        <ButtonLink href="/cheatsheets" variant="outline" className="sheet-no-print">
          All cheat sheets
        </ButtonLink>
      </div>
    </div>
  );
}
