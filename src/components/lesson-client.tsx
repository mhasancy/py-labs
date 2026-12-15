"use client";

/**
 * The lesson page's learner island: it marks the lesson viewed (the daily
 * streak), prepares a Python interpreter for the lesson's editors, and owns
 * the "mark lesson complete" control and module progress.
 *
 * Practice and the scored quiz are not on the lesson page: the lesson points
 * to the Lab and the quiz page instead (owner decision 2026-11-27).
 */
import { withTimeout } from "@/lib/with-timeout";
import { useCallback, useEffect, useState } from "react";
import Link from "@/components/link";
import { Circle, CircleCheck } from "lucide-react";
import { Button, ButtonLink, Progress } from "@/components/ui";
import { prewarmPython } from "@/lib/python";
import { touchLesson, viewLesson } from "@/app/actions/learn";
import { emitBadgeEarned, emitXpToast } from "@/components/xp-toast";
import { XP_RULES } from "@/lib/xp/rules";
import type { LessonMomentum } from "@/db/queries/analytics";

/** What a free account adds, shown to guests on the completion card (WI-2c). */
const GUEST_BENEFITS = "Free account: save your progress, keep a daily streak, earn badges and a certificate.";

type Props = {
  lessonId: string;
  /** This lesson's page, for the sign-in and sign-up return path. */
  lessonPath: string;
  signedIn: boolean;
  completed: boolean;
  moduleLessonIds: string[];
  initialModuleCompleted: number;
};

export function LessonClient({ lessonId, lessonPath, signedIn, completed, moduleLessonIds, initialModuleCompleted }: Props) {
  const [note, setNote] = useState<string | null>(null);
  const [locallyCompleted, setDone] = useState(completed);
  const done = completed || locallyCompleted;
  const [saving, setSaving] = useState(false);
  const [locallyCompletedCount, setModuleCompleted] = useState(initialModuleCompleted);
  const moduleCompleted = Math.max(initialModuleCompleted, locallyCompletedCount);
  const lessonXp = XP_RULES.lessonComplete;
  const [momentum, setMomentum] = useState<LessonMomentum | null>(null);

  const markComplete = useCallback(async () => {
    setSaving(true);
    try {
      const res = await withTimeout(touchLesson(lessonId, true));
      if (res?.ok) {
        setDone(true);
        const awarded = res.data?.xpAwarded ?? 0;
        if (awarded > 0) {
          emitXpToast(awarded, "Lesson completed");
          setNote(null);
        } else {
          // The transition was already recorded (e.g. a retried click after a
          // slow response): sync the UI without claiming fresh XP.
          setNote("Already recorded as complete, no additional XP.");
        }
        emitBadgeEarned(res.data.newAchievements);
        setMomentum(res.data.momentum ?? null);
        setModuleCompleted(moduleLessonIds.filter((id) => res.data.lessons[id]?.completed).length);
      } else setNote(res?.message ?? "The lesson could not be marked complete. Try again in a moment.");
    } catch {
      setNote("Could not reach the server. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }, [lessonId, moduleLessonIds]);

  // Prepare one unused isolated interpreter while reading; release it on navigation.
  useEffect(() => prewarmPython(), []);

  // Viewing a lesson while signed in is what feeds the daily streak.
  useEffect(() => {
    if (!signedIn) return;
    void viewLesson(lessonId);
  }, [signedIn, lessonId]);

  return (
    <div
      className={`rounded-lg border p-panel transition-colors duration-(--motion-quick) ease-crisp ${
        done ? "border-success-border bg-success-subtle" : "border-border"
      }`}
      data-testid="lesson-completion-panel"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          {done ? (
            <CircleCheck className="size-6 mt-0.5 shrink-0 text-success-text" aria-hidden="true" />
          ) : (
            <Circle className="size-6 mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          )}
          <div>
            <h3 className="text-subtitle text-foreground">{done ? "Lesson complete" : "Finished this lesson?"}</h3>
            <p className="text-base text-muted-foreground">
              {done
                ? `Saved to your progress. You earned ${lessonXp} XP for this lesson.`
                : signedIn
                  ? "Mark it complete to save your progress."
                  : "Create an ID or sign in to save your progress across devices."}
            </p>
            {done || signedIn ? null : (
              <p className="mt-1 text-sm text-muted-foreground" data-testid="text-guest-benefits">
                {GUEST_BENEFITS}
              </p>
            )}
          </div>
        </div>
        {done ? null : signedIn ? (
          <Button type="button" onClick={markComplete} disabled={saving} data-testid="button-complete">
            <CircleCheck aria-hidden="true" className="size-4" />
            {saving ? "Saving…" : `Mark complete (+${lessonXp} XP)`}
          </Button>
        ) : (
          <ButtonLink href={`/signup?next=${encodeURIComponent(lessonPath)}`} data-testid="button-create-id-completion">
            Create a free ID
          </ButtonLink>
        )}
      </div>
      {momentum ? <MomentumLine momentum={momentum} /> : null}
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-sm text-muted-foreground">
          <span>Lessons done in this module</span>
          <span className="tabular-nums">
            {moduleCompleted}/{moduleLessonIds.length} complete
          </span>
        </div>
        <Progress value={(moduleCompleted / moduleLessonIds.length) * 100} label="Lessons done in this module" />
      </div>
      {note ? (
        <p className="mt-3 rounded-md border border-warning-border bg-warning-subtle px-3 py-2 text-base text-foreground">
          {note}
          {!signedIn ? (
            <>
              {" "}
              <Link href={`/signin?next=${encodeURIComponent(lessonPath)}`} className="font-medium underline">
                Sign in
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

/** The streak sentence for the lesson page. No guilt: a new or one-day streak is a start. */
export function streakSentence(streak: number): string {
  return streak <= 1
    ? "You started a streak today. Come back tomorrow to keep it going."
    : `Day ${streak} of your streak.`;
}

/** The daily goal sentence, in the dashboard's terms ("activities completed today"). */
export function goalSentence({ goal, done, met }: Pick<LessonMomentum, "goal" | "done" | "met">): string {
  return met
    ? `Today: ${done} of ${goal} ${goal === 1 ? "activity" : "activities"}, goal reached.`
    : `Today: ${done} of ${goal} ${goal === 1 ? "activity" : "activities"}.`;
}

/**
 * Display only (improvement guide WI-2b): the streak and today's goal after a
 * completion, the same figures the dashboard shows. Nothing here pays XP.
 */
function MomentumLine({ momentum }: { momentum: LessonMomentum }) {
  return (
    <div className="mt-4" data-testid="lesson-momentum">
      <p className="mb-1.5 text-base text-foreground">
        {streakSentence(momentum.streak)} {goalSentence(momentum)}
      </p>
      <Progress value={momentum.pct} label="Daily goal progress" />
    </div>
  );
}
