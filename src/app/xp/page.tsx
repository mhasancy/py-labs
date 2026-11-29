import type { Metadata } from "next";
import { Trophy } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { Pointer, SectionHead } from "@/components/run-it";
import { Counter } from "@/components/motion";
import { ClientDate } from "@/components/client-date";
import { LevelMeter } from "@/components/xp/level-meter";
import { SeasonBadges } from "@/components/xp/season-badges";
import { getCourse } from "@/content";
import {
  rankForUser,
  seasonBadgesForUser,
  seasonRankForUser,
  seasonXpForUser,
  streakForUser,
  xpForUser,
} from "@/db/queries/analytics";
import { currentUser } from "@/lib/session";
import { levelForXp, xpForLevel } from "@/lib/xp/levels";
import { XP_TABLE } from "@/lib/xp/rules";
import { currentSeason, parseSeasonId, seasonLabel } from "@/lib/xp/seasons";
import { getUserXpBreakdown, getUserXpEvents } from "@/lib/xp/service";

export const metadata: Metadata = {
  title: "XP and level",
  description: "How PyLabs XP is earned from verified learning: your level, season standing, season badges and XP history.",
};

/** History labels per ledger source (migrations 0030 and 0031). */
const SOURCE_LABELS: Record<string, string> = {
  legacy: "XP earned before the current rules",
  event: "Earlier reward",
  lesson: "Lesson completed",
  quiz: "Lesson quiz",
  quiz_perfect: "Perfect lesson quiz",
  module_exam: "Module exam passed",
  module_exam_perfect: "Perfect module exam",
  course_final: "Course final passed",
};

const CATEGORIES: { label: string; sources: string[] }[] = [
  { label: "Lessons", sources: ["lesson"] },
  { label: "Lesson quizzes", sources: ["quiz", "quiz_perfect"] },
  { label: "Exams and finals", sources: ["module_exam", "module_exam_perfect", "course_final"] },
  { label: "Before the current rules", sources: ["legacy", "event"] },
];

const HISTORY_SIZE = 50;
const LEVEL_STEPS = [1, 2, 3, 4, 5, 10, 15, 20];

const shortSeason = (id: string | null) => {
  const season = parseSeasonId(id);
  return season ? `${season.year} Season ${season.index}` : "-";
};

export default async function XpPage() {
  const user = await currentUser();
  const season = currentSeason();
  const board = { seasonId: season.id, courseId: null };

  const data = user
    ? await (async () => {
        const [xp, streak, rank, seasonXp, seasonRank, badges, events, breakdown] = await Promise.all([
          xpForUser(user.id),
          streakForUser(user.id),
          rankForUser(user.id),
          seasonXpForUser(user.id, board),
          seasonRankForUser(user.id, board),
          seasonBadgesForUser(user.id),
          getUserXpEvents(user.id, HISTORY_SIZE),
          getUserXpBreakdown(user.id),
        ]);
        return { xp, streak, rank, seasonXp, seasonRank, badges, events, breakdown };
      })()
    : null;

  return (
    <div className="space-y-14" data-testid="xp-tracker-page">
      <section aria-labelledby="xp-title" className="grid gap-x-16 gap-y-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <h1 id="xp-title" className={data ? "text-display" : "text-headline"}>
            {data ? `Level ${levelForXp(data.xp)}` : "XP and level"}
          </h1>
          <p className="mt-4 max-w-2xl text-lede text-muted-foreground">
            XP rewards verified learning: server-marked quizzes and exams, plus a small step for each lesson you complete. Lifetime XP and your level never go down; season boards start again every four months.
          </p>
          {data ? null : (
            <div className="mt-6 flex flex-wrap gap-2.5">
              <ButtonLink href="/signin?next=%2Fxp" size="lg">
                <Pointer /> Sign in to track XP
              </ButtonLink>
              <ButtonLink href="/signup?next=%2Fxp" size="lg" variant="outline">
                Create an ID
              </ButtonLink>
            </div>
          )}
        </div>

        <div className="lg:col-span-5" data-testid="xp-level-panel">
          {data ? (
            <>
              <p className="text-headline tabular-nums">
                <Counter value={data.xp} /> <span className="text-xl font-bold text-muted-foreground">XP</span>
              </p>
              <LevelMeter xp={data.xp} className="mt-3" />
            </>
          ) : (
            <p className="scope py-1 text-base leading-relaxed text-muted-foreground">
              Sign in to earn XP for verified results. Your level comes from lifetime XP: level 1 at 50 XP, level 5 at 750 and level 10 at 2,750.
            </p>
          )}
        </div>
      </section>

      {data ? (
        <>
          <section aria-labelledby="xp-standing">
            <h2 id="xp-standing" className="sr-only">
              Your standing
            </h2>
            <dl className="grid grid-cols-2 overflow-hidden border-y border-border sm:grid-cols-3 lg:grid-cols-6" data-testid="xp-stats">
              {[
                { label: "Lifetime XP", value: data.xp.toLocaleString() },
                { label: "Level", value: String(levelForXp(data.xp)) },
                { label: "Season XP", value: data.seasonXp.toLocaleString(), hint: seasonLabel(season) },
                { label: "Season rank", value: data.seasonRank ? `#${data.seasonRank.toLocaleString()}` : "-", hint: "All courses" },
                { label: "All-time rank", value: data.rank ? `#${data.rank.toLocaleString()}` : "-" },
                { label: "Streak", value: `${data.streak} ${data.streak === 1 ? "day" : "days"}`, hint: "Badges only, no XP" },
              ].map((stat) => (
                <div key={stat.label} className="-mb-px -ml-px border-b border-l border-border px-4 py-4">
                  <dt className="text-sm text-muted-foreground">{stat.label}</dt>
                  <dd className="mt-0.5 text-2xl font-bold tracking-tight tabular-nums">{stat.value}</dd>
                  {stat.hint ? <dd className="mt-0.5 text-xs text-muted-foreground">{stat.hint}</dd> : null}
                </div>
              ))}
            </dl>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-base text-muted-foreground">
              <p>Streaks and Lab tasks count toward badges, never XP.</p>
              <ButtonLink href="/leaderboard" variant="ghost" size="sm">
                <Trophy aria-hidden="true" /> Season leaderboard
              </ButtonLink>
            </div>
          </section>

          <section aria-labelledby="xp-badges" className="grid gap-x-16 gap-y-5 lg:grid-cols-12">
            <SectionHead
              id="xp-badges"
              title="Season badges"
              lede="When a season closes, the top 3, the top 10 and the top 10% of each course board earn a badge. Badges carry no XP."
              className="lg:col-span-4"
            />
            <div className="lg:col-span-8">
              <SeasonBadges badges={data.badges} />
            </div>
          </section>

          <section aria-labelledby="xp-categories" className="grid gap-x-16 gap-y-5 lg:grid-cols-12">
            <SectionHead id="xp-categories" title="XP by category" className="lg:col-span-4" />
            <dl className="border-b border-border-subtle lg:col-span-8">
              {CATEGORIES.map((category) => {
                const amount = category.sources.reduce((sum, source) => sum + (data.breakdown[source] ?? 0), 0);
                return (
                  <div key={category.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 border-t border-border-subtle py-3">
                    <dt className="text-base">{category.label}</dt>
                    <dd className="text-lg font-bold tabular-nums">{amount.toLocaleString()} XP</dd>
                    <span
                      className="col-span-2 mt-1.5 block h-1.5 rounded-[1px] bg-primary"
                      style={{ width: `${data.xp > 0 ? Math.max(amount > 0 ? 1 : 0, (amount / data.xp) * 100) : 0}%` }}
                      aria-hidden="true"
                    />
                  </div>
                );
              })}
            </dl>
          </section>

          <section aria-labelledby="xp-history" className="space-y-5">
            <SectionHead
              id="xp-history"
              title="XP history"
              lede={`Every award is one ledger row, written once by the request that earned it. Your latest ${HISTORY_SIZE} are below.`}
            />
            {data.events.length === 0 ? (
              <p className="scope py-1 text-base text-muted-foreground">
                No XP awards yet. Complete a lesson or pass a quiz to see your history.
              </p>
            ) : (
              <div className="max-h-[28rem] overflow-auto border-b border-border" tabIndex={0} role="region" aria-label="XP history">
                <table className="w-full min-w-[640px] border-collapse text-left text-base" data-testid="xp-history">
                  <caption className="sr-only">Your latest XP awards, newest first</caption>
                  <thead className="sticky top-0 bg-background text-sm text-muted-foreground">
                    <tr>
                      <th scope="col" className="py-2 pr-6 font-medium">When</th>
                      <th scope="col" className="py-2 pr-6 font-medium">Award</th>
                      <th scope="col" className="py-2 pr-6 font-medium">Course</th>
                      <th scope="col" className="py-2 pr-6 font-medium">Season</th>
                      <th scope="col" className="py-2 text-right font-medium">XP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.events.map((event) => (
                      <tr key={event.id} className="border-t border-border-subtle">
                        <td className="py-2.5 pr-6 text-sm whitespace-nowrap text-muted-foreground">
                          <ClientDate stamp={event.createdAt} />
                        </td>
                        <td className="py-2.5 pr-6 font-medium">{SOURCE_LABELS[event.source] ?? "XP award"}</td>
                        <td className="py-2.5 pr-6 text-muted-foreground">
                          {event.courseId ? (getCourse(event.courseId)?.name ?? event.courseId) : "-"}
                        </td>
                        <td className="py-2.5 pr-6 text-sm whitespace-nowrap text-muted-foreground">{shortSeason(event.seasonId)}</td>
                        <td className="py-2.5 text-right font-bold whitespace-nowrap tabular-nums">+{event.amount.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}

      <section aria-labelledby="xp-rules" className="space-y-6">
        <SectionHead
          id="xp-rules"
          title="How PyLabs XP works"
          lede="Only server-graded results and completed lessons earn XP. There are no penalties: XP you have earned is never taken away, and lifetime XP never resets."
        />
        {/* Focusable so keyboard users can scroll the table on a narrow screen. */}
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="XP per action">
          <table className="w-full min-w-[560px] border-b border-border-subtle text-base" data-testid="xp-rules-table">
            <caption className="sr-only">XP per action</caption>
            <thead className="text-left text-sm text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 pr-6 font-medium">Action</th>
                <th scope="col" className="py-2 pr-6 font-medium">XP</th>
                <th scope="col" className="py-2 font-medium">Rule</th>
              </tr>
            </thead>
            <tbody>
              {XP_TABLE.map((row) => (
                <tr key={row.action} className="border-t border-border-subtle align-baseline">
                  <th scope="row" className="py-3 pr-6 text-left font-semibold">{row.action}</th>
                  <td className={`py-3 pr-6 font-bold whitespace-nowrap tabular-nums ${row.xp === "0" ? "text-muted-foreground" : ""}`}>{row.xp} XP</td>
                  <td className="py-3 text-muted-foreground">{row.rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid gap-x-16 gap-y-8 lg:grid-cols-2">
          <div className="space-y-3 border-t-2 border-foreground pt-4">
            <h3 className="text-lg font-bold tracking-tight">Levels</h3>
            <p className="text-base leading-relaxed text-muted-foreground">
              Level <span className="font-mono">n</span> needs <span className="font-mono">25 × n × (n + 1)</span> lifetime XP. Your level is worked out from lifetime XP each time, so it always matches your awards.
            </p>
            <ol className="grid grid-cols-4 gap-x-6" data-testid="xp-level-steps">
              {LEVEL_STEPS.map((level) => (
                <li key={level} className="border-t border-border-subtle py-2 tabular-nums">
                  <span className="block text-sm text-muted-foreground">Lv {level}</span>
                  <span className="text-base font-bold">{xpForLevel(level).toLocaleString()}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="space-y-3 border-t-2 border-foreground pt-4">
            <h3 className="text-lg font-bold tracking-tight">Seasons</h3>
            <p className="text-base leading-relaxed text-muted-foreground">
              Three seasons a year, in UTC: January to April, May to August and September to December. Each award counts on its course board and the all-courses board for the season it was earned in. When a season ends its final standings are kept, and lifetime XP carries on.
            </p>
            <p className="text-base">
              Now: <span className="font-bold">{seasonLabel(season)}</span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
