import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import type { Metadata } from "next";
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
import {
  Badge,
  ButtonLink,
  Card,
  PageHeader,
  Progress,
  Stat,
} from "@/components/ui";
import { MODULES } from "@/content";
import { ACHIEVEMENTS } from "@/lib/achievements";
import type { Achievement, AchievementStats } from "@/lib/achievements";
import { achievementStatsFor, listNotes, reviewStats, syncAchievements } from "@/db/queries/learning";
import { playgroundRunsCount, progressSnapshot } from "@/db/queries/analytics";
import { currentUser } from "@/lib/session";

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

import { formatDateTime } from "@/lib/date";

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
    finalExamPassed: Boolean(
      snapshot.quizzes["final:all"] &&
      snapshot.quizzes["final:all"].best /
        snapshot.quizzes["final:all"].total >=
        FINAL_PASS_RATIO,
    ),
    finalExamScore: snapshot.quizzes["final:all"]
      ? Math.round(
          (snapshot.quizzes["final:all"].best /
            snapshot.quizzes["final:all"].total) *
            100,
        )
      : 0,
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
    <Card
      className={`flex min-w-0 flex-col p-4 ${
        earned ? "earned-badge-glow" : ""
      } ${
        !earned && stats ? "opacity-65" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div
          className={`rounded-lg p-2 ${
            earned ? "bg-accent text-primary-text" : "bg-muted text-muted-foreground"
          }`}
        >
          <Icon size={18} />
        </div>
        {earned ? (
          <Badge tone="good">Earned {formatDate(earnedAt)}</Badge>
        ) : stats ? (
          <Badge tone="neutral">In progress</Badge>
        ) : (
          <Badge tone="neutral">Sign in</Badge>
        )}
      </div>
      <h2 className="mt-2.5 text-sm font-semibold">{achievement.title}</h2>
      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground line-clamp-2">{achievement.body}</p>
      {stats ? (
        <div className="mt-3 space-y-1.5">
          {progress ? (
            <>
              <div className="flex justify-between gap-3 text-2xs text-muted-foreground">
                <span>Progress</span>
                <span className="tabular-nums font-medium">
                  {progress.value.toLocaleString()}/
                  {progress.target.toLocaleString()}
                </span>
              </div>
              <Progress
                value={percentage(progress.value, progress.target)}
                label={`${achievement.title} progress`}
              />
            </>
          ) : achievement.code === "final-exam" &&
            stats.finalExamScore !== undefined ? (
            // The final-exam badge is intentionally binary, so instead of a
            // count it reports the best score against the pass mark.
            <>
              <div className="flex justify-between gap-3 text-2xs text-muted-foreground">
                <span>Progress</span>
                <span className="tabular-nums font-medium">
                  {stats.finalExamScore}/{Math.round(FINAL_PASS_RATIO * 100)}
                </span>
              </div>
              <Progress
                value={stats.finalExamScore}
                label={`${achievement.title} progress`}
              />
            </>
          ) : (
            <Progress
              value={earned ? 100 : 0}
              label={`${achievement.title} progress`}
            />
          )}
        </div>
      ) : null}
      {achievement.code === "final-exam" && earned ? (
        <div className="mt-3.5 pt-2 border-t border-border-subtle">
          <ButtonLink
            href="/certificate"
            size="sm"
            variant="outline"
            className="w-full text-xs gap-1.5"
            data-testid="link-badge-certificate"
          >
            <Award size={13} className="text-primary-text" />
            <span>View Certificate</span>
          </ButtonLink>
        </div>
      ) : null}
    </Card>
  );
}

export default async function AchievementsPage() {
  const user = await currentUser();

  if (!user) {
    const all = ACHIEVEMENTS;
    return (
      <div className="mx-auto max-w-5xl space-y-8">
        <PageHeader
          eyebrow="Achievement catalogue"
          title="Milestones worth keeping"
          lead="Browse every course badge, then sign in to track your own progress."
          actions={
            <div className="flex items-center gap-2">
              <ButtonLink href="/certificate" variant="outline" size="sm">
                <Award size={14} /> Certificate
              </ButtonLink>
              <ButtonLink href="/signin?next=/achievements" size="sm">
                Sign in to track progress
              </ButtonLink>
            </div>
          }
        />
        <Card className="border-primary-border bg-primary-subtle p-4 text-sm text-muted-foreground">
          You are viewing the full catalogue. Sign in to see earned dates and
          progress toward each milestone.
        </Card>
        <section
          className="grid gap-3 sm:grid-cols-2 md:grid-cols-3"
          aria-label="Achievement catalogue"
        >
          {all.map((achievement, i) => (
            <div key={achievement.code} className={`float-up float-up-${(i % 9) + 1}`}>
              <AchievementCard achievement={achievement} />
            </div>
          ))}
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
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Your milestones"
        title="Achievements"
        lead="Each badge reflects a piece of the learning work you have put in."
        actions={
          <ButtonLink href="/certificate" variant="outline" size="sm">
            <Award size={14} /> Course Certificate
          </ButtonLink>
        }
      />
      <section
        className="grid gap-3 sm:grid-cols-3"
        aria-label="Achievement summary"
      >
        <Stat
          label="Earned"
          value={`${earnedCount}/${all.length}`}
          hint="Milestones unlocked"
        />
        <Stat
          label="In progress"
          value={inProgressList.length}
          hint="Badges you have started"
        />
        <Stat
          label="Still ahead"
          value={lockedList.length}
          hint="Keep practising to unlock more"
        />
      </section>

      {/* 1. Unlocked Milestones (Top tier) */}
      {earnedList.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h3 className="flex items-center gap-2 text-base font-semibold">
              <Trophy size={17} className="text-primary-text" aria-hidden="true" />{" "}
              Unlocked milestones
            </h3>
            <Badge tone="good" className="text-xs font-bold">
              {earnedList.length}
            </Badge>
          </div>
          <section
            className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-3"
            aria-label="Unlocked achievements"
          >
            {earnedList.map((achievement, i) => (
              <div key={achievement.code} className={`float-up float-up-${(i % 9) + 1}`}>
                <AchievementCard
                  achievement={achievement}
                  earnedAt={earnedByCode.get(achievement.code)}
                />
              </div>
            ))}
          </section>
        </div>
      )}

      {/* 2. In Progress (Middle tier) */}
      {inProgressList.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h3 className="flex items-center gap-2 text-base font-semibold">
              <RefreshCw size={17} className="text-primary-text" aria-hidden="true" />{" "}
              In progress
            </h3>
            <Badge tone="primary" className="text-xs font-bold">
              {inProgressList.length}
            </Badge>
          </div>
          <section
            className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-3"
            aria-label="In-progress achievements"
          >
            {inProgressList.map((achievement, i) => (
              <div key={achievement.code} className={`float-up float-up-${(i % 9) + 1}`}>
                <AchievementCard
                  achievement={achievement}
                  stats={stats}
                />
              </div>
            ))}
          </section>
        </div>
      )}

      {/* 3. Locked Milestones (Bottom tier) */}
      {lockedList.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h3 className="flex items-center gap-2 text-base font-semibold text-muted-foreground">
              <Target size={17} className="text-primary-text" aria-hidden="true" />{" "}
              Still ahead
            </h3>
            <Badge tone="neutral" className="text-xs">
              {lockedList.length}
            </Badge>
          </div>
          <section
            className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-3"
            aria-label="Locked achievements"
          >
            {lockedList.map((achievement, i) => (
              <div key={achievement.code} className={`float-up float-up-${(i % 9) + 1}`}>
                <AchievementCard
                  achievement={achievement}
                  stats={stats}
                />
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
