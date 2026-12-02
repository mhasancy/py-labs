import {
  Award,
  BookMarked,
  BookOpen,
  Compass,
  FileText,
  FlaskConical,
  GraduationCap,
  HardDrive,
  LayoutDashboard,
  Layers,
  ListChecks,
  Medal,
  NotebookPen,
  RotateCcw,
  Shield,
  TerminalSquare,
  Trophy,
  UserRound,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { NavIconName } from "./nav-items";

const ICONS: Record<NavIconName, LucideIcon> = {
  courses: GraduationCap,
  lab: FlaskConical,
  quiz: ListChecks,
  leaderboard: Trophy,
  playground: TerminalSquare,
  reference: BookOpen,
  cheatsheets: FileText,
  review: RotateCcw,
  flashcards: Layers,
  dashboard: LayoutDashboard,
  xp: Zap,
  certificate: Award,
  account: UserRound,
  files: HardDrive,
  achievements: Medal,
  notes: NotebookPen,
  docs: Compass,
  admin: Shield,
};

/** A navigation icon by name. Decorative: the link text names the place. */
export function NavIcon({ name, size = 15, className }: { name: NavIconName; size?: number; className?: string }) {
  const Icon = ICONS[name] ?? BookMarked;
  return <Icon size={size} className={className} aria-hidden="true" />;
}
