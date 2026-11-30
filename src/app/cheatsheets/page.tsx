import type { Metadata } from "next";
import Link from "@/components/link";
import { PageHero } from "@/components/run-it";
import { CHEATSHEETS, getModule, STATS } from "@/content";

export const metadata: Metadata = {
  title: "Python Cheat Sheets",
  description:
    "Six concise Python cheat sheets, organized to match the course modules.",
};

const CHEATSHEET_CARDS = CHEATSHEETS.map((sheet) => {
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
    <div className="space-y-10">
      <PageHero
        id="cheatsheets-title"
        size="compact"
        title="Python Cheat Sheets"
        lede={`One page of syntax per module: ${CHEATSHEET_CARDS.length} sheets, ${STATS.cheatsheetRows} rows. Keep one open while you write code.`}
      />
      <ol className="lines" aria-label="Cheat sheets">
        {CHEATSHEET_CARDS.map((sheet, index) => (
          <li key={sheet.moduleId} className="line">
            <span className="line-no pl-3" aria-hidden="true">
              {index + 1}
            </span>
            <Link
              href={`/cheatsheet/${sheet.moduleId}`}
              className="line-hit grid gap-x-10 gap-y-1 py-4 pr-3 lg:grid-cols-[minmax(0,4fr)_minmax(0,6fr)_auto] lg:items-baseline"
            >
              <span>
                <h2 className="text-xl leading-snug font-bold tracking-tight">{sheet.title}</h2>
                {sheet.moduleTitle !== sheet.title ? <span className="text-sm text-muted-foreground">{sheet.moduleTitle}</span> : null}
              </span>
              <span className="text-base leading-relaxed text-muted-foreground">{sheet.intro}</span>
              <span className="text-sm tabular-nums text-muted-foreground lg:min-w-20 lg:text-right">{sheet.rows} rows</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
