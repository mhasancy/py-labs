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
