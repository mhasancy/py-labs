/**
 * A module's lessons as numbered lines, the open lesson marked as the current
 * page and finished ones ticked. Shown at the end of every lesson, and on
 * phones behind a button at the top, as W3Schools and Programiz keep a lesson
 * list beside each lesson (owner's yes, 2026-12-12). Server-rendered links.
 */
import Link from "@/components/link";
import { Check } from "lucide-react";
import { pathForLesson } from "@/lib/routes";

export type OutlineLesson = { id: string; title: string };

export function ModuleOutlineList({
  lessons,
  currentId,
  completed,
  testIdPrefix,
  className,
  firstNumber = 1,
}: {
  lessons: readonly OutlineLesson[];
  currentId: string;
  completed: ReadonlySet<string>;
  testIdPrefix: string;
  className?: string;
  /** The course-wide number of the first lesson, so this list matches the module page. */
  firstNumber?: number;
}) {
  return (
    <ol className={className ? `lines ${className}` : "lines"}>
      {lessons.map((item, index) => {
        const here = item.id === currentId;
        const done = completed.has(item.id);
        return (
          <li key={item.id} className="line" data-state={here ? "now" : done ? "done" : undefined}>
            <span className="line-no pl-3" aria-hidden="true">
              {firstNumber + index}
            </span>
            <Link
              href={pathForLesson(item.id)}
              aria-current={here ? "page" : undefined}
              className="line-hit flex min-h-12 items-center justify-between gap-4 py-2 pr-3"
              data-testid={`${testIdPrefix}${item.id}`}
            >
              <span className="text-base font-medium">
                {item.title}
                {done ? <span className="sr-only">, completed</span> : null}
              </span>
              {done ? <Check size={17} className="shrink-0 text-success-text" aria-hidden="true" /> : null}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
