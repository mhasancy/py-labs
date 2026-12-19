import { Bug, CheckSquare, Code2, Lightbulb, ListOrdered, Shuffle, SquareCheckBig, TextCursorInput, Terminal, type LucideIcon } from "lucide-react";
import type { QuizKind } from "@/lib/quiz-kinds";
import type { KindTone } from "@/lib/lab-kind-meta";

/**
 * The icon and tone of each quiz question kind (design elevation WP-05), for
 * the quiz hub filter and the question header. Meaningful icons only.
 */
export const QUIZ_KIND_META = {
  concept: { icon: Lightbulb, tone: "highlight" },
  "predict-output": { icon: Terminal, tone: "info" },
  syntax: { icon: Code2, tone: "primary" },
  "spot-the-bug": { icon: Bug, tone: "warn" },
  "true-false": { icon: SquareCheckBig, tone: "neutral" },
  "multi-select": { icon: CheckSquare, tone: "primary" },
  "fill-blank": { icon: TextCursorInput, tone: "info" },
  "order-lines": { icon: ListOrdered, tone: "primary" },
  "match-output": { icon: Shuffle, tone: "highlight" },
} satisfies Record<QuizKind, { icon: LucideIcon; tone: KindTone }>;
