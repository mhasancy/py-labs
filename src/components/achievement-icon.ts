import {
  Award,
  BookOpen,
  CalendarCheck,
  Crosshair,
  Flame,
  FlaskConical,
  GraduationCap,
  Layers,
  ListChecks,
  NotebookPen,
  PackageCheck,
  Play,
  RefreshCw,
  Rocket,
  Sunrise,
  Target,
  Terminal,
  Trophy,
  Wrench,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

// Content stores compact icon names, so this explicit map retains static imports
// instead of looking up arbitrary exports from lucide-react at runtime. Shared by
// the achievements page and the badge-earned moment.
const ACHIEVEMENT_ICONS = {
  Sunrise,
  Play,
  BookOpen,
  GraduationCap,
  Terminal,
  Wrench,
  ListChecks,
  Target,
  Crosshair,
  PackageCheck,
  Layers,
  Award,
  Flame,
  CalendarCheck,
  Trophy,
  RefreshCw,
  NotebookPen,
  FlaskConical,
  Zap,
  Rocket,
} satisfies Record<string, LucideIcon>;

/** The icon for a badge's stored icon name; Award for a name not in the map. */
export function achievementIcon(name: string): LucideIcon {
  return ACHIEVEMENT_ICONS[name as keyof typeof ACHIEVEMENT_ICONS] ?? Award;
}
