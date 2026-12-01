import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import type { ReactNode } from "react";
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
import { ButtonLink, Progress } from "@/components/ui";
import { PageHero, Pointer, SectionHead } from "@/components/run-it";
import { MODULES } from "@/content";
import { ACHIEVEMENTS, bestFinalRatio } from "@/lib/achievements";
import type { Achievement, AchievementStats } from "@/lib/achievements";
import { achievementStatsFor, listNotes, reviewStats, syncAchievements } from "@/db/queries/learning";
import { playgroundRunsCount, progressSnapshot } from "@/db/queries/analytics";
import { formatDateTime } from "@/lib/date";
import { currentUser } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Achievements",
  description: "Track every PyLabs milestone and badge.",
};

// Content stores compact icon names, so this explicit map retains static imports
// instead of looking up arbitrary exports from lucide-react at runtime.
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

type AchievementIconName = keyof typeof ACHIEVEMENT_ICONS;

const formatDate = (stamp: number) => formatDateTime(stamp);

const percentage = (value: number, target: number) =>
  target ? Math.min(100, Math.round((value / target) * 100)) : 0;

/** Mirrors the pure snapshot used by syncAchievements so progress stays accurate. */
async function achievementProgressStats(userId: number): Promise<AchievementStats> {
  const snapshot = await progressSnapshot(userId);
  const quizzes = Object.values(snapshot.quizzes);
  const [reviews, playgroundRuns, notes] = await Promise.all([
    reviewStats(userId),
    playgroundRunsCount(userId),
    listNotes(userId),
  ]);

  return {
    lessonsCompleted: Object.values(snapshot.lessons).filter(
      (lesson) => lesson.completed,
    ).length,
    exercisesPassed: Object.values(snapshot.exercises).filter(
      (exercise) => exercise.passed,
    ).length,
    quizzesTaken: quizzes.length,
    perfectQuizzes: quizzes.filter(
      (quiz) => quiz.best > 0 && quiz.best === quiz.total,
    ).length,
    modulesCompleted: MODULES.filter((courseModule) =>
      courseModule.lessons.every(
        (lesson) => snapshot.lessons[lesson.id]?.completed,
      ),
    ).length,
    finalExamPassed: bestFinalRatio(snapshot.quizzes) >= FINAL_PASS_RATIO,
    finalExamScore: Math.round(bestFinalRatio(snapshot.quizzes) * 100),
    streak: snapshot.streak,
    xp: snapshot.xp,
    reviewsCleared: reviews.reviewsCleared,
    notesWritten: notes.length,
    playgroundRuns,
  };
}

function AchievementCard({
  achievement,
  earnedAt,
  stats,
}: {
  achievement: Achievement;
  earnedAt?: number;
  stats?: AchievementStats;
}) {
  const Icon =
    ACHIEVEMENT_ICONS[achievement.icon as AchievementIconName] ?? Award;
  const progress = stats ? achievement.progress?.(stats) : undefined;
  const earned = earnedAt !== undefined;

  return (
    <article className="grid h-full min-w-0 grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 border-t border-border py-4">
      <span
        className={cn(
          "flex size-10 items-center justify-center rounded-md",
          earned ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground",
        )}
      >
        <Icon size={19} aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-col">
        <h3 className="text-lg leading-snug font-bold tracking-tight">{achievement.title}</h3>
        <p className="mt-0.5 text-base leading-relaxed text-muted-foreground">{achievement.body}</p>
        {earned ? <p className="mt-1 text-sm font-semibold text-success-text">Earned {formatDate(earnedAt)}</p> : null}
        {stats ? (
          <div className="mt-auto space-y-1.5 pt-3">
            {progress ? (
              <>
                <div className="flex justify-between gap-3 text-sm text-muted-foreground">
                  <span>{progress.value > 0 ? "In progress" : "Not started"}</span>
                  <span className="font-semibold tabular-nums">
                    {progress.value.toLocaleString()}/{progress.target.toLocaleString()}
                  </span>
                </div>
                <Progress value={percentage(progress.value, progress.target)} label={`${achievement.title} progress`} />
              </>
            ) : achievement.code === "final-exam" && stats.finalExamScore !== undefined ? (
              // The final-exam badge is intentionally binary, so instead of a
              // count it reports the best score against the pass mark.
              <>
                <div className="flex justify-between gap-3 text-sm text-muted-foreground">
                  <span>{stats.finalExamScore > 0 ? "Best score" : "Not started"}</span>
                  <span className="font-semibold tabular-nums">
                    {stats.finalExamScore}/{Math.round(FINAL_PASS_RATIO * 100)}
                  </span>
                </div>
                <Progress value={stats.finalExamScore} label={`${achievement.title} progress`} />
              </>
            ) : (
              <Progress value={earned ? 100 : 0} label={`${achievement.title} progress`} />
            )}
          </div>
        ) : null}
        {achievement.code === "final-exam" && earned ? (
          <ButtonLink href="/certificate" size="sm" variant="outline" className="mt-3 w-fit" data-testid="link-badge-certificate">
            <Award aria-hidden="true" /> View certificate
          </ButtonLink>
        ) : null}
      </div>
    </article>
  );
}

/** One tier of badges: its heading beside a two-column list. */
function AchievementTier({
  id,
  title,
  lede,
  achievements,
  render,
}: {
  id: string;
  title: string;
  lede?: string;
  achievements: Achievement[];
  render: (achievement: Achievement) => ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="frame gap-y-4">
      <SectionHead id={id} title={title} lede={lede ?? `${achievements.length} ${achievements.length === 1 ? "badge" : "badges"}`} className="content-start lg:col-span-3" />
      <ul className="grid gap-x-8 border-b border-border md:grid-cols-2 lg:col-span-9">
        {achievements.map((achievement) => (
          <li key={achievement.code}>{render(achievement)}</li>
        ))}
      </ul>
    </section>
  );
}

const NO_XP_NOTE = "Badges mark milestones and carry no XP: only verified learning earns XP.";

export default async function AchievementsPage() {
  const user = await currentUser();

  if (!user) {
    const all = ACHIEVEMENTS;
    return (
      <div className="space-y-8">
        <PageHero
          id="achievements-title"
          title="Milestones worth keeping"
          lede={`${all.length} badges. Browse every course badge, then sign in to track your own progress. ${NO_XP_NOTE}`}
          actions={
            <>
              <ButtonLink href="/signin?next=/achievements">
                <Pointer /> Sign in to track progress
              </ButtonLink>
              <ButtonLink href="/certificate" variant="outline">
                <Award aria-hidden="true" /> Certificate
              </ButtonLink>
            </>
          }
        />
        <section aria-labelledby="achievements-catalogue" className="space-y-4">
          <SectionHead id="achievements-catalogue" title="Every badge" />
          <ul className="grid gap-x-8 border-b border-border sm:grid-cols-2 lg:grid-cols-3">
            {all.map((achievement) => (
              <li key={achievement.code}>
                <AchievementCard achievement={achievement} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    );
  }

  // Rechecking here repairs badges earned before a new definition was added.
  await syncAchievements(user.id);
  const [{ all, earned }, stats] = await Promise.all([
    achievementStatsFor(user.id),
    achievementProgressStats(user.id),
  ]);
  const earnedByCode = new Map(earned.map((row) => [row.code, row.earnedAt]));
  const earnedCount = earnedByCode.size;

  const earnedList: Achievement[] = [];
  const inProgressList: Achievement[] = [];
  const lockedList: Achievement[] = [];

  for (const achievement of all) {
    if (earnedByCode.has(achievement.code)) {
      earnedList.push(achievement);
    } else {
      const p = achievement.progress?.(stats);
      if (p && p.value > 0) {
        inProgressList.push(achievement);
      } else {
        lockedList.push(achievement);
      }
    }
  }

  // Most recently earned at the top
  earnedList.sort(
    (a, b) => (earnedByCode.get(b.code) ?? 0) - (earnedByCode.get(a.code) ?? 0),
  );

  // Highest completion percentage first among in-progress
  inProgressList.sort((a, b) => {
    const pa = a.progress?.(stats);
    const pb = b.progress?.(stats);
    const pctA = pa ? percentage(pa.value, pa.target) : 0;
    const pctB = pb ? percentage(pb.value, pb.target) : 0;
    return pctB - pctA;
  });

  return (
    <div className="space-y-10">
      <PageHero
        id="achievements-title"
        title="Achievements"
        lede={`Each badge marks a piece of the learning you have done. ${NO_XP_NOTE}`}
        actions={
          <ButtonLink href="/certificate" variant="outline" size="sm">
            <Award aria-hidden="true" /> Course certificate
          </ButtonLink>
        }
        panel={
          <div data-testid="achievements-panel">
            <p className="flex items-baseline justify-between gap-4">
              <span className="text-page tabular-nums">
                {earnedCount}
                <span className="text-muted-foreground">/{all.length}</span>
              </span>
              <span className="text-base text-muted-foreground">
                {inProgressList.length} in progress, {lockedList.length} still ahead
              </span>
            </p>
            <Progress value={percentage(earnedCount, all.length)} label="Achievements earned" className="mt-3" />
          </div>
        }
      />

      {/* 1. Unlocked Milestones (Top tier) */}
      {earnedList.length > 0 && (
        <AchievementTier
          id="achievements-earned"
          title="Unlocked milestones"
          achievements={earnedList}
          render={(achievement) => (
            <AchievementCard achievement={achievement} earnedAt={earnedByCode.get(achievement.code)} />
          )}
        />
      )}

      {/* 2. In Progress (Middle tier) */}
      {inProgressList.length > 0 && (
        <AchievementTier
          id="achievements-progress"
          title="In progress"
          lede="Closest to done first."
          achievements={inProgressList}
          render={(achievement) => <AchievementCard achievement={achievement} stats={stats} />}
        />
      )}

      {/* 3. Locked Milestones (Bottom tier) */}
      {lockedList.length > 0 && (
        <AchievementTier
          id="achievements-ahead"
          title="Still ahead"
          achievements={lockedList}
          render={(achievement) => <AchievementCard achievement={achievement} stats={stats} />}
        />
      )}
    </div>
  );
}
