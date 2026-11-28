"use client";

/**
 * Which of a lesson's hands-on activities the learner has finished, shown as
 * ticks and a counter in the lesson's jump bar. Kept in this browser only
 * (localStorage, best effort); it records nothing on the server and earns
 * nothing.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type Progress = { ids: string[]; done: ReadonlySet<string>; mark: (id: string) => void };

const ActivityProgress = createContext<Progress | null>(null);
const key = (lessonId: string) => `pylabs.activities.${lessonId}`;

export function ActivityProgressProvider({ lessonId, ids, children }: { lessonId: string; ids: string[]; children: ReactNode }) {
  const [done, setDone] = useState<ReadonlySet<string>>(() => new Set());
  const idList = ids.join("|");
  // Read after mount so the server HTML and the first client render agree.
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(key(lessonId)) ?? "[]");
      if (Array.isArray(saved)) setDone(new Set(saved.filter((id): id is string => typeof id === "string" && idList.split("|").includes(id))));
    } catch {
      /* storage unavailable: progress lasts for this visit only */
    }
  }, [lessonId, idList]);
  const mark = useCallback(
    (id: string) =>
      setDone((previous) => {
        if (previous.has(id)) return previous;
        const next = new Set(previous).add(id);
        try {
          window.localStorage.setItem(key(lessonId), JSON.stringify([...next]));
        } catch {
          /* storage unavailable */
        }
        return next;
      }),
    [lessonId],
  );
  const value = useMemo(() => ({ ids, done, mark }), [ids, done, mark]);
  return <ActivityProgress.Provider value={value}>{children}</ActivityProgress.Provider>;
}

/** The lesson's activity progress, or null outside a lesson with activities. */
export function useActivityProgress(): Progress | null {
  return useContext(ActivityProgress);
}

/** Calls `mark` once when `finished` first becomes true. */
export function useMarkWhen(id: string | undefined, finished: boolean) {
  const progress = useContext(ActivityProgress);
  useEffect(() => {
    if (id && finished) progress?.mark(id);
  }, [id, finished, progress]);
}

/**
 * Marks an activity finished for activities with no game state: `view` once
 * most of it has been on screen, `run` once a Run button inside it is pressed.
 */
export function ActivityFrame({ id, track, children }: { id: string; track: "view" | "run" | "self"; children: ReactNode }) {
  const progress = useContext(ActivityProgress);
  const node = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (track !== "view" || !progress || progress.done.has(id) || typeof IntersectionObserver === "undefined" || !node.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          progress.mark(id);
          observer.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(node.current);
    return () => observer.disconnect();
  }, [id, track, progress]);
  return (
    <div
      ref={node}
      onClickCapture={
        track === "run"
          ? (event) => {
              if ((event.target as HTMLElement).closest('[data-testid="button-run"]')) progress?.mark(id);
            }
          : undefined
      }
    >
      {children}
    </div>
  );
}
