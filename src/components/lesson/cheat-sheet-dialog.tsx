"use client";

/**
 * The lesson's cheat sheet as cards in a modal, opened from the end of the
 * lesson: each row of the Syntax block as code with its note. Links on to the
 * full module cheat sheet when the module has one.
 */
import Link from "next/link";
import { ArrowRight, ScrollText } from "lucide-react";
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
        <Button type="button" variant="outline" className={`press rounded-full ${className ?? ""}`} data-testid="button-lesson-cheat-sheet">
          <ScrollText className="h-4 w-4" aria-hidden="true" /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Lesson cheat sheet</DialogTitle>
          <DialogDescription>Everything this lesson uses, one card per line of code.</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map((row, index) => (
            <li key={index} className="space-y-2 rounded-xl border border-border bg-card p-4 shadow-card">
              <PythonCode code={row.code} className="bg-muted" />
              {row.note ? <p className="text-sm leading-relaxed text-foreground">{row.note}</p> : null}
            </li>
          ))}
        </ul>
        {moduleHref ? (
          <Link href={moduleHref} className="inline-flex items-center gap-2 text-sm font-semibold text-primary-text underline-offset-4 hover:underline">
            Full module cheat sheet <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
