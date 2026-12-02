import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export type MinimapLesson = { id: string; title: string; done?: boolean };
export type MinimapModule = { id: string; title: string; lessons: readonly MinimapLesson[] };

/** Bar width in percent for a line of text, as an editor's minimap would draw it. */
const width = (text: string) => Math.round(Math.min(96, 16 + text.length * 2.1));

/**
 * The curriculum seen from far away, like the minimap of an editor: a bar for
 * each module title and, indented under it, a bar for each lesson title.
 * Filled bars are complete and the pointer is on the next lesson. It is a
 * picture of names and counts written beside it, so it is hidden from
 * assistive technology unless `label` names it.
 */
export function Minimap({
  modules,
  nextId,
  className,
  label,
  style,
  heads = true,
}: {
  modules: readonly MinimapModule[];
  /** The lesson that gets the pointer. */
  nextId?: string;
  className?: string;
  label?: string;
  style?: CSSProperties;
  /** Draw a bar for the module title too (off when the title is written beside it). */
  heads?: boolean;
}) {
  return (
    <div
      className={cn("minimap", className)}
      style={style}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {modules.map((unit) => (
        <div key={unit.id} className="minimap">
          {heads ? <span className="mm-head" style={{ "--w": width(unit.title) } as CSSProperties} /> : null}
          {unit.lessons.map((lesson) => (
            <span
              key={lesson.id}
              className={cn("mm-bar", heads && "mm-lesson")}
              data-state={lesson.done ? "done" : lesson.id === nextId ? "now" : undefined}
              style={{ "--w": width(lesson.title) } as CSSProperties}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
