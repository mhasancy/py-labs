import {
  BookOpen,
  Brain,
  Bug,
  Cpu,
  Gamepad2,
  Globe,
  Heart,
  Lightbulb,
  Music,
  Palette,
  Repeat,
  Rocket,
  Star,
  Terminal,
  Zap,
  type LucideIcon,
} from "lucide-react";

/** Icon names authored lesson activities may use; `script/content/activities.mjs` holds the same list. */
const ICONS: Record<string, LucideIcon> = {
  book: BookOpen,
  brain: Brain,
  bug: Bug,
  cpu: Cpu,
  gamepad: Gamepad2,
  globe: Globe,
  heart: Heart,
  lightbulb: Lightbulb,
  music: Music,
  palette: Palette,
  repeat: Repeat,
  rocket: Rocket,
  star: Star,
  terminal: Terminal,
  zap: Zap,
};

export const ACTIVITY_ICON_NAMES = Object.keys(ICONS);

export function ActivityIcon({ name, className }: { name?: string; className?: string }) {
  const Icon = name ? ICONS[name] : undefined;
  return Icon ? <Icon className={className} aria-hidden="true" /> : null;
}
