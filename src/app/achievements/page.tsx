import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  ArrowRight,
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
import { Badge, ButtonLink, Progress } from "@/components/ui";
import { PageHero, SectionHead, StatStrip, Window } from "@/components/run-it";
import { MODULES } from "@/content";
import { ACHIEVEMENTS } from "@/lib/achievements";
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
    <article
      className={cn(
        "flex h-full min-w-0 flex-col rounded-xl border bg-card p-4",
        earned ? "earned-badge-glow border-primary-border" : "border-border",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          className={cn(
            "rounded-lg p-2",
            earned ? "bg-primary-subtle text-primary-text" : "bg-muted text-muted-foreground",
          )}
        >
          <Icon size={18} aria-hidden="true" />
        </div>
        {earned ? (
          <Badge tone="good">Earned {formatDate(earnedAt)}</Badge>
        ) : stats ? (
          <Badge tone="neutral">In progress</Badge>
        ) : (
          <Badge tone="neutral">Sign in</Badge>
        )}
      </div>
      <h3 className="mt-3 text-sm font-semibold">{achievement.title}</h3>
      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{achievement.body}</p>
      {stats ? (
        <div className="mt-auto space-y-1.5 pt-3">
          {progress ? (
            <>
              <div className="flex justify-between gap-3 text-2xs text-muted-foreground">
                <span>Progress</span>
                <span className="font-mono font-medium tabular-nums">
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
                <span className="font-mono font-medium tabular-nums">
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
        <div className="mt-4 border-t border-border-subtle pt-2">
          <ButtonLink
            href="/certificate"
            size="sm"
            variant="outline"
            className="press w-full rounded-full text-xs"
            data-testid="link-badge-certificate"
          >
            <Award size={13} className="text-highlight-text" aria-hidden="true" />
            <span>View Certificate</span>
          </ButtonLink>
        </div>
      ) : null}
    </article>
  );
}

/** One tier of badges: a Run it section head over a three-column list. */
function AchievementTier({
  id,
  eyebrow,
  title,
  lede,
  achievements,
  render,
}: {
  id: string;
  eyebrow: string;
  title: string;
  lede?: string;
  achievements: Achievement[];
  render: (achievement: Achievement) => ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="space-y-5">
      <SectionHead id={id} eyebrow={`${eyebrow} · ${achievements.length}`} title={title} lede={lede} />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {achievements.map((achievement, i) => (
          <li key={achievement.code} className={`float-up float-up-${(i % 9) + 1}`}>
            {render(achievement)}
          </li>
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
      <div className="mx-auto max-w-6xl space-y-12">
        <PageHero
          id="achievements-title"
          eyebrow="Achievement catalogue"
          title="Milestones worth keeping"
          lede={`Browse every course badge, then sign in to track your own progress. ${NO_XP_NOTE}`}
          actions={
            <>
              <ButtonLink href="/signin?next=/achievements" className="press rounded-full">
                Sign in to track progress <ArrowRight size={16} aria-hidden="true" />
              </ButtonLink>
              <ButtonLink href="/certificate" variant="outline" className="press rounded-full">
                <Award size={15} aria-hidden="true" /> Certificate
              </ButtonLink>
            </>
          }
          panel={
            <Window label="catalogue" status={<Trophy size={14} className="text-primary-text" aria-hidden="true" />}>
              <p className="font-mono text-4xl font-medium tabular-nums text-foreground">
                {all.length} <span className="text-base text-primary-text">badges</span>
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                You are viewing the full catalogue. Sign in to see earned dates and
                progress toward each milestone.
              </p>
            </Window>
          }
        />
        <section aria-labelledby="achievements-catalogue" className="space-y-5">
          <SectionHead id="achievements-catalogue" eyebrow={`Every badge · ${all.length}`} title="The catalogue" />
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {all.map((achievement, i) => (
              <li key={achievement.code} className={`float-up float-up-${(i % 9) + 1}`}>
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
    <div className="mx-auto max-w-6xl space-y-12">
      <PageHero
        id="achievements-title"
        eyebrow="Your milestones"
        title="Achievements"
        lede={`Each badge reflects a piece of the learning work you have put in. ${NO_XP_NOTE}`}
        actions={
          <ButtonLink href="/certificate" variant="outline" className="press rounded-full">
            <Award size={15} aria-hidden="true" /> Course Certificate
          </ButtonLink>
        }
        panel={
          <Window
            label="badges earned"
            status={<Trophy size={14} className="text-primary-text" aria-hidden="true" />}
            tone="primary"
            testId="achievements-panel"
          >
            <p className="font-mono text-4xl font-medium tabular-nums text-foreground">
              {earnedCount}
              <span className="text-base text-muted-foreground">/{all.length}</span>
            </p>
            <Progress value={percentage(earnedCount, all.length)} label="Achievements earned" className="mt-4" />
          </Window>
        }
      />
      <StatStrip
        label="Achievement summary"
        stats={[
          { label: "Earned", value: `${earnedCount}/${all.length}`, hint: "Milestones unlocked" },
          { label: "In progress", value: inProgressList.length, hint: "Badges you have started" },
          { label: "Still ahead", value: lockedList.length, hint: "Keep practising to unlock more" },
        ]}
      />

      {/* 1. Unlocked Milestones (Top tier) */}
      {earnedList.length > 0 && (
        <AchievementTier
          id="achievements-earned"
          eyebrow="Earned"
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
          eyebrow="Started"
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
          eyebrow="Locked"
          title="Still ahead"
          achievements={lockedList}
          render={(achievement) => <AchievementCard achievement={achievement} stats={stats} />}
        />
      )}
    </div>
  );
}
