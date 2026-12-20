import { Eye, Flame, PenLine, Puzzle, RefreshCw, Table2, Wrench, type LucideIcon } from "lucide-react";
import type { LabTaskKind } from "@/lib/lab-tasks";

/** A Badge tone name (src/components/ui.tsx), kept as a string so this file imports no kit. */
export type KindTone = "neutral" | "primary" | "good" | "warn" | "bad" | "info" | "highlight";

/**
 * The icon and tone of each Lab task kind, one place for the hub, the task
 * header and the dashboard (design elevation WP-05). Tones follow meaning: a
 * fix is a warning, a prediction and a challenge are the second emphasis.
 */
export const LAB_KIND_META = {
  write: { icon: PenLine, tone: "primary" },
  complete: { icon: Puzzle, tone: "info" },
  fix: { icon: Wrench, tone: "warn" },
  predict: { icon: Eye, tone: "highlight" },
  trace: { icon: Table2, tone: "info" },
  refactor: { icon: RefreshCw, tone: "primary" },
  challenge: { icon: Flame, tone: "highlight" },
} satisfies Record<LabTaskKind, { icon: LucideIcon; tone: KindTone }>;

/**
 * The text colour of each tone, for an icon drawn on its own (the Lab filter
 * tabs). Written out so Tailwind sees each class name.
 */
export const KIND_TONE_TEXT: Record<KindTone, string> = {
  neutral: "text-muted-foreground",
  primary: "text-primary-text",
  good: "text-success-text",
  warn: "text-warning-text",
  bad: "text-danger-text",
  info: "text-info-text",
  highlight: "text-highlight-text",
};
