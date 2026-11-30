"use client";

/**
 * The lesson's cheat sheet as cards in a modal, opened from the end of the
 * lesson: each row of the Syntax block as code with its note. Links on to the
 * full module cheat sheet when the module has one.
 */
import Link from "@/components/link";
import { ScrollText } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui";
import { PythonCode } from "@/components/python-code";
import type { CheatRow } from "@/lib/lesson-cheat-sheet";

export function LessonCheatSheet({ rows, moduleHref, label = "Lesson cheat sheet", className }: {
  rows: CheatRow[];
  moduleHref?: string;
  /** The trigger button's text. */
  label?: string;
  className?: string;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className={className} data-testid="button-lesson-cheat-sheet">
          <ScrollText className="h-4 w-4" aria-hidden="true" /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Lesson cheat sheet</DialogTitle>
          <DialogDescription>Everything this lesson uses, one card per line of code.</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {rows.map((row, index) => (
            <li key={index} className="space-y-2 border-t border-border-subtle py-4">
              <PythonCode code={row.code} className="bg-muted" />
              {row.note ? <p className="text-sm leading-relaxed text-foreground">{row.note}</p> : null}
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
