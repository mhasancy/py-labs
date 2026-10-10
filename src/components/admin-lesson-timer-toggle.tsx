"use client";

import { useState, useTransition } from "react";
import { setLessonTimer, setLessonTimers } from "@/app/actions/admin";
import { Card } from "@/components/ui";

type TimerModule = { id: string; title: string; lessons: { id: string; title: string }[] };

const pill = (on: boolean) =>
  `shrink-0 rounded-full border px-3 py-1 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 ${
    on ? "border-success-border bg-success-subtle text-success-text" : "border-warning-border bg-warning-subtle text-warning-text"
  }`;

/** All timer switches for one learner; module and "all" switches share the per-lesson state. */
export function AdminLessonTimers({
  userId,
  modules,
  initialOffIds,
}: {
  userId: number;
  modules: TimerModule[];
  initialOffIds: string[];
}) {
  const [off, setOff] = useState(() => new Set(initialOffIds));
  const [pending, startTransition] = useTransition();

  const apply = (ids: string[], on: boolean, save: () => Promise<{ ok: boolean }>) => {
    const before = off;
    setOff((cur) => {
      const next = new Set(cur);
      for (const id of ids) {
        if (on) next.delete(id);
        else next.add(id);
      }
      return next;
    });
    startTransition(async () => {
      if (!(await save()).ok) setOff(before);
    });
  };

  const bulk = (label: string, ids: string[], testId: string) => {
    // Any lesson still on → the switch turns them all off; otherwise it turns them all on.
    const anyOn = ids.some((id) => !off.has(id));
    return (
      <button
        type="button"
        role="switch"
        aria-checked={anyOn}
        aria-label={label}
        disabled={pending}
        onClick={() => apply(ids, !anyOn, () => setLessonTimers(userId, ids, !anyOn))}
        data-testid={testId}
        className={pill(anyOn)}
      >
        {anyOn ? "Turn all off" : "Turn all on"}
      </button>
    );
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">All modules</span>
        {bulk("Study timer for all lessons in all modules", modules.flatMap((m) => m.lessons.map((l) => l.id)), "toggle-timer-all")}
      </div>
      {modules.map((courseModule) => (
        <Card key={courseModule.id} className="min-w-0 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{courseModule.title}</h2>
            {bulk(
              `Study timer for all lessons in ${courseModule.title}`,
              courseModule.lessons.map((l) => l.id),
              `toggle-timer-module-${courseModule.id}`,
            )}
          </div>
          <ul className="mt-3 divide-y divide-border" role="list">
            {courseModule.lessons.map((lesson) => {
              const on = !off.has(lesson.id);
              return (
                <li key={lesson.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate text-sm">{lesson.title}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`Study timer for ${lesson.title}`}
                    disabled={pending}
                    onClick={() => apply([lesson.id], !on, () => setLessonTimer(userId, lesson.id, !on))}
                    data-testid={`toggle-timer-${lesson.id}`}
                    className={pill(on)}
                  >
                    Timer {on ? "on" : "off"}
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </>
  );
}
