import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText } from "lucide-react";
import { Badge } from "@/components/ui";
import { PageHero, StatStrip } from "@/components/run-it";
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
    <div className="mx-auto max-w-6xl space-y-10">
      <PageHero
        id="cheatsheets-title"
        eyebrow="Quick Reference"
        title="Python Cheat Sheets"
        lede={`${STATS.cheatsheetRows} quick-reference rows you can keep open while you write code.`}
      />
      <StatStrip
        label="Cheat sheets in numbers"
        stats={[
          { label: "Sheets", value: CHEATSHEET_CARDS.length },
          { label: "Rows", value: STATS.cheatsheetRows },
          {
            label: "Sections",
            value: CHEATSHEET_CARDS.reduce((total, sheet) => total + sheet.sections.length, 0),
          },
        ]}
      />
      <ul className="grid gap-3 sm:grid-cols-2" aria-label="Cheat sheets">
        {CHEATSHEET_CARDS.map((sheet, index) => (
          <li key={sheet.moduleId}>
            <Link
              href={`/cheatsheet/${sheet.moduleId}`}
              className="group flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5 transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                  <FileText size={18} className="text-primary-text" aria-hidden="true" />
                  {String(index + 1).padStart(2, "0")}
                </span>
                <Badge tone="primary" className="font-mono">{sheet.rows} rows</Badge>
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-semibold">{sheet.title}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {sheet.intro}
                </p>
              </div>
              <div className="mt-auto flex items-center justify-between border-t border-border-subtle pt-3 text-sm">
                <span className="text-muted-foreground">
                  {sheet.moduleTitle}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-primary-text">
                  Open <ArrowRight size={15} aria-hidden="true" className="transition-transform duration-(--motion-quick) ease-crisp group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
