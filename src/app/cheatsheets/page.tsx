import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText } from "lucide-react";
import { Badge, Card, PageHeader } from "@/components/ui";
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
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Quick Reference"
        title="Python Cheat Sheets"
        lead={`${STATS.cheatsheetRows} quick-reference rows you can keep open while you write code.`}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {CHEATSHEET_CARDS.map((sheet) => (
          <Link
            key={sheet.moduleId}
            href={`/cheatsheet/${sheet.moduleId}`}
            className="block"
          >
            <Card className="flex h-full flex-col gap-3 transition-colors hover:border-primary-border hover:bg-primary-subtle">
              <div className="flex items-start justify-between gap-3">
                <FileText size={20} className="text-primary-text" />
                <Badge tone="primary">{sheet.rows} rows</Badge>
              </div>
              <div className="space-y-1">
                <h2 className="font-semibold">{sheet.title}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {sheet.intro}
                </p>
              </div>
              <div className="mt-auto flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {sheet.moduleTitle}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-primary-text">
                  Open <ArrowRight size={15} />
                </span>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
