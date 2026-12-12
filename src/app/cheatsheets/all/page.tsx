import type { Metadata } from "next";
import Link from "@/components/link";
import { PageHero } from "@/components/run-it";
import { PythonCode } from "@/components/python-code";
import { Crumbs } from "@/components/crumbs";
import { PrintPageButton } from "@/components/print-page-button";
import { COURSES, STATS, courseModules, getCheatSheet } from "@/content";
import { CHEATSHEETS_PATH } from "@/lib/course-url";
import { pathForCheatSheet } from "@/lib/routes";

const TITLE = "Python cheat sheet: every topic on one printable page";
const DESCRIPTION =
  "The whole Python syntax cheat sheet on one page: variables, strings, lists, dictionaries, loops, functions, files, classes, generators and more. Free to print.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: `${CHEATSHEETS_PATH}/all` },
};

/** Every module's sheet, in course and module order, under its course. */
function sheetsByCourse() {
  return COURSES.filter((course) => course.released).map((course) => ({
    course,
    sheets: courseModules(course.id)
      .map((courseModule) => ({ courseModule, sheet: getCheatSheet(courseModule.id) }))
      .filter((entry): entry is { courseModule: typeof entry.courseModule; sheet: NonNullable<typeof entry.sheet> } => Boolean(entry.sheet)),
  }));
}

export default function AllCheatSheetsPage() {
  const groups = sheetsByCourse();
  return (
    <div className="cheatsheet-page page-stack">
      <p className="sheet-print-only text-sm text-muted-foreground">pylabs.mahadi.net</p>
      <PageHero
        crumbs={<Crumbs items={[{ label: "Cheat sheets", href: CHEATSHEETS_PATH }, { label: "All on one page" }]} />}
        id="all-sheets-title"
        title="Python cheat sheet"
        lede={`Every row of every module sheet on one page: ${STATS.cheatsheetRows} rows from beginner to advanced. Print it, or search it with Ctrl+F.`}
        actions={
          <div data-sheet-actions className="flex flex-wrap gap-2">
            <PrintPageButton testId="button-print-all-sheets" />
          </div>
        }
      />
      {groups.map(({ course, sheets }) => (
        <section key={course.id} aria-labelledby={`sheets-${course.id}`} className="space-y-section">
          <h2 id={`sheets-${course.id}`} className="text-title">
            {course.name}
          </h2>
          {sheets.map(({ courseModule, sheet }) => (
            <section key={courseModule.id} aria-labelledby={`sheet-${courseModule.id}`} className="space-y-3">
              <h3 id={`sheet-${courseModule.id}`} className="text-subtitle">
                <Link href={pathForCheatSheet(courseModule.id)} className="text-link">
                  {sheet.title}
                </Link>
              </h3>
              {sheet.sections.map((section) => (
                <div key={section.heading} className="border-b border-border-subtle">
                  <h4 className="pb-2 text-item font-semibold">{section.heading}</h4>
                  {section.rows.map((row, index) => (
                    <div
                      key={index}
                      className="sheet-entry grid grid-cols-1 gap-x-column gap-y-2 border-t border-border-subtle py-3 md:grid-cols-2 md:items-center"
                      data-testid="all-sheet-row"
                    >
                      <div className="min-w-0">
                        <PythonCode code={row.code} label={`${section.heading}, code ${index + 1}`} />
                      </div>
                      <div
                        className="prose-lesson min-w-0 text-base text-muted-foreground"
                        dangerouslySetInnerHTML={{ __html: row.note }}
                      />
                    </div>
                  ))}
                </div>
              ))}
            </section>
          ))}
        </section>
      ))}
    </div>
  );
}
