"use client";

/**
 * The lesson's cheat sheet as cards in a modal, opened from the end of the
 * lesson: each row of the Syntax block as code with its note. Links on to the
 * full module cheat sheet when the module has one.
 */
import Link from "@/components/link";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CheatSheetTrigger } from "@/components/lesson/cheat-sheet-trigger";
import { PythonCode } from "@/components/python-code";
import type { CheatRow } from "@/lib/lesson-cheat-sheet";

export function CheatSheetDialog({ rows, moduleHref, label, className, defaultOpen = false }: {
  rows: CheatRow[];
  moduleHref?: string;
  label: string;
  className?: string;
  defaultOpen?: boolean;
}) {
  return (
    <Dialog defaultOpen={defaultOpen}>
      <DialogTrigger asChild>
        <CheatSheetTrigger label={label} className={className} />
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Lesson cheat sheet</DialogTitle>
          <DialogDescription>Everything this lesson uses, one card per line of code.</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-x-column sm:grid-cols-2">
          {rows.map((row, index) => (
            <li key={index} className="space-y-2 border-t border-border-subtle py-4">
              <PythonCode code={row.code} label={`Code, row ${index + 1}`} />
              {row.note ? <p className="text-base text-foreground">{row.note}</p> : null}
            </li>
          ))}
        </ul>
        {moduleHref ? (
          <Link href={moduleHref} className="inline-flex min-h-8 items-center text-sm font-semibold underline underline-offset-4">
            Full module cheat sheet
          </Link>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
