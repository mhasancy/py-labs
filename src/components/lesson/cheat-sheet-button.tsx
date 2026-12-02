"use client";

import { OnIntent } from "@/components/on-intent";
import { CheatSheetTrigger } from "@/components/lesson/cheat-sheet-trigger";
import type { CheatRow } from "@/lib/lesson-cheat-sheet";

const load = () => import("./cheat-sheet-dialog").then((module) => module.CheatSheetDialog);

/** The lesson's cheat sheet button. The dialog behind it loads when it is reached for. */
export function LessonCheatSheet({ rows, moduleHref, label = "Lesson cheat sheet", className }: {
  rows: CheatRow[];
  moduleHref?: string;
  /** The trigger button's text. */
  label?: string;
  className?: string;
}) {
  return (
    <OnIntent load={load} props={{ rows, moduleHref, label, className }}>
      <CheatSheetTrigger label={label} className={className} aria-haspopup="dialog" aria-expanded={false} />
    </OnIntent>
  );
}
