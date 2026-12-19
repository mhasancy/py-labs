import type { Metadata } from "next";
import Link from "@/components/link";
import { PageHero } from "@/components/run-it";
import { ButtonLink } from "@/components/ui";
import { CHEATSHEETS, COURSES, MODULES, getModule, STATS } from "@/content";
import { pathForCheatSheet } from "@/lib/routes";

/** A module's place in course order (released course order, then module order). */
const moduleOrder = (moduleId: string) => {
  const courseModule = getModule(moduleId);
  const course = courseModule ? COURSES.findIndex((item) => item.id === courseModule.course) : -1;
  const position = MODULES.findIndex((item) => item.id === moduleId);
  return (course < 0 ? COURSES.length : course) * 1000 + (position < 0 ? 999 : position);
};

export const metadata: Metadata = {
  title: "Python cheat sheets",
  description:
    `${CHEATSHEETS.length} concise Python cheat sheets, one for every course module, with code you can copy, run in the Playground or print.`,
};

// In course order, Foundations first, then Practical Python, then Python in Depth.
const CHEATSHEET_CARDS = [...CHEATSHEETS].sort((a, b) => moduleOrder(a.moduleId) - moduleOrder(b.moduleId)).map((sheet) => {
  const courseModule = getModule(sheet.moduleId);
  const rows = sheet.sections.reduce(
    (total, section) => total + section.rows.length,
    0,
  );
  return {
    ...sheet,
    moduleTitle: courseModule?.title ?? "Course reference",
    rows,
  };
});

export default function CheatSheetsPage() {
  return (
    <div className="page-stack">
      <PageHero
        id="cheatsheets-title"
        title="Python cheat sheets"
        lede={`One page of syntax per module: ${CHEATSHEET_CARDS.length} sheets, ${STATS.cheatsheetRows} rows. Keep one open while you write code.`}
        actions={
          <ButtonLink href="/cheatsheets/all" variant="outline" size="sm" data-testid="link-all-sheets">
            Every sheet on one printable page
          </ButtonLink>
        }
      />
      {/* Sizes and the 40px before the first row as on staging (owner, 2026-12-01). */}
      <ol className="lines lines-apart" aria-label="Cheat sheets">
        {CHEATSHEET_CARDS.map((sheet, index) => (
          <li key={sheet.moduleId} className="line">
            <span className="line-no pl-3" aria-hidden="true">
              {index + 1}
            </span>
            <Link
              href={pathForCheatSheet(sheet.moduleId)}
              className="line-hit grid gap-x-column gap-y-1 py-4 pr-3 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)_auto] lg:items-baseline"
            >
              <span>
                <h2 className="text-xl leading-snug font-bold tracking-tight">
                  {sheet.moduleTitle}
                  <span className="sr-only">, cheat sheet</span>
                </h2>
              </span>
              <span className="text-base text-muted-foreground">{sheet.intro}</span>
              <span className="text-sm tabular-nums text-muted-foreground lg:min-w-20 lg:text-right">{sheet.rows} rows</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
