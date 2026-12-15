/**
 * One lesson's three pages, side by side: its reading, its Lab tasks and its
 * quiz (owner decision 2026-12-07, docs/NAVIGATION_AND_CLEANUP_PLAN.md D14).
 * The same switch stands on all three pages, the current one marked. Plain
 * links rendered on the server, in the shared `tabs` style.
 */
import Link from "@/components/link";
import { BookOpen, FlaskConical, ListChecks } from "lucide-react";
import type { LessonPages } from "@/lib/course-url";

const ITEMS = [
  { key: "read", label: "Read", Icon: BookOpen },
  { key: "lab", label: "Lab", Icon: FlaskConical },
  { key: "quiz", label: "Quiz", Icon: ListChecks },
] as const;

export function LessonSwitch({
  pages,
  current,
  title,
  className,
}: {
  pages: LessonPages;
  current: keyof LessonPages;
  title: string;
  className?: string;
}) {
  return (
    <nav aria-label={`${title}: reading, Lab and quiz`} data-testid="lesson-switch" className={className}>
      <ul className="tabs">
        {ITEMS.map(({ key, label, Icon }) => (
          <li key={key}>
            <Link
              href={pages[key]}
              aria-current={key === current ? "page" : undefined}
              className="tab inline-flex items-center gap-1.5"
              data-testid={`lesson-switch-${key}`}
            >
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
