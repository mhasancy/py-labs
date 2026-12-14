import "server-only";
import { COURSES, courseModules } from "@/content";
import { lessonLabHref } from "@/lib/course-url";
import { DAILY_CHALLENGE_KINDS, dailyChallengeId } from "@/lib/daily-challenge";
import { LAB_KIND_INFO, labTaskProgressId, type LabTaskKind } from "@/lib/lab-tasks";

/** Today's challenge as a page shows it: the lesson, the kind and a link to the task. */
export type DailyChallenge = {
  /** The progress id (`lab:<lesson>:<task>`), so a page can show it as done. */
  progressId: string;
  lessonTitle: string;
  kindLabel: string;
  href: string;
};

type Candidate = DailyChallenge;

let candidates: Map<string, Candidate> | undefined;

/** Every lesson Lab task of a challenge kind in a released course, read once from the list metadata. */
function allCandidates(): Map<string, Candidate> {
  if (candidates) return candidates;
  const kinds = DAILY_CHALLENGE_KINDS as readonly string[];
  const found = new Map<string, Candidate>();
  for (const course of COURSES.filter((item) => item.released)) {
    for (const courseModule of courseModules(course.id)) {
      for (const lesson of courseModule.lessons) {
        (lesson.labIndex ?? []).forEach((task, index) => {
          if (!kinds.includes(task.kind)) return;
          const progressId = labTaskProgressId(lesson.id, task.id);
          found.set(progressId, {
            progressId,
            lessonTitle: lesson.title,
            kindLabel: LAB_KIND_INFO[task.kind as LabTaskKind].label,
            // The Lab page numbers its tasks from 1 in this same order.
            href: `${lessonLabHref(course.id, courseModule.id, lesson.id)}#lab-task-${index + 1}`,
          });
        });
      }
    }
  }
  candidates = found;
  return found;
}

/** The challenge for a UTC date, or null when no released lesson has a suitable task. */
export function dailyChallengeFor(dateUtc: string): DailyChallenge | null {
  const all = allCandidates();
  if (all.size === 0) return null;
  return all.get(dailyChallengeId(dateUtc, [...all.keys()])) ?? null;
}
