import type { Metadata } from "next";
import { ArrowRight, Flame, Trophy, Zap } from "lucide-react";
import { Badge, ButtonLink } from "@/components/ui";
import { Eyebrow, SectionHead } from "@/components/run-it";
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
    <div className="mx-auto max-w-6xl space-y-12" data-testid="xp-tracker-page">
      <section aria-labelledby="xp-title" className="grid gap-8 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-12 lg:p-10">
        <div className="space-y-4 lg:col-span-7">
          <Eyebrow>XP and level</Eyebrow>
          <h1 id="xp-title" className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
            {data ? `Level ${levelForXp(data.xp)}` : "XP and level"}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
            XP rewards verified learning: server-marked quizzes and exams, plus a small step for each lesson you complete. Lifetime XP and your level never go down; season boards start again every four months.
          </p>
          {data ? null : (
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/signin?next=%2Fxp" className="press rounded-full">
                Sign in to track XP <ArrowRight size={16} aria-hidden="true" />
              </ButtonLink>
              <ButtonLink href="/signup?next=%2Fxp" variant="outline" className="press rounded-full">
                Create an ID
              </ButtonLink>
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-primary-border bg-popover shadow-card lg:col-span-5" data-testid="xp-level-panel">
          <p className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5 text-xs">
            <span className="font-mono text-muted-foreground">{data ? "your level" : "how levels work"}</span>
            <Zap size={14} className="text-primary-text" aria-hidden="true" />
          </p>
          <div className="space-y-4 p-5">
            {data ? (
              <>
                <p className="font-mono text-4xl font-medium tabular-nums text-foreground">
                  <Counter value={data.xp} /> <span className="text-base text-primary-text">XP</span>
                </p>
                <LevelMeter xp={data.xp} />
              </>
            ) : (
              <p className="text-sm leading-relaxed text-muted-foreground">
                Sign in to earn XP for verified results. Your level comes from lifetime XP: level 1 at 50 XP, level 5 at 750 and level 10 at 2,750.
              </p>
            )}
          </div>
        </div>
      </section>

      {data ? (
        <>
          <section aria-labelledby="xp-standing">
            <h2 id="xp-standing" className="sr-only">
              Your standing
            </h2>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3 lg:grid-cols-6" data-testid="xp-stats">
              {[
                { label: "Lifetime XP", value: data.xp.toLocaleString() },
                { label: "Level", value: String(levelForXp(data.xp)) },
                { label: "Season XP", value: data.seasonXp.toLocaleString(), hint: seasonLabel(season) },
                { label: "Season rank", value: data.seasonRank ? `#${data.seasonRank.toLocaleString()}` : "-", hint: "All courses" },
                { label: "All-time rank", value: data.rank ? `#${data.rank.toLocaleString()}` : "-" },
                { label: "Streak", value: `${data.streak} ${data.streak === 1 ? "day" : "days"}`, hint: "Badges only, no XP" },
              ].map((stat) => (
                <div key={stat.label} className="bg-background p-4">
                  <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                  <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-foreground">{stat.value}</dd>
                  {stat.hint ? <dd className="mt-1 text-2xs text-muted-foreground">{stat.hint}</dd> : null}
                </div>
              ))}
            </dl>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
              <Flame size={15} className="text-warning-text" aria-hidden="true" />
              Streaks and Lab tasks count toward badges, never XP.
              <ButtonLink href="/leaderboard" variant="ghost" size="sm" className="press rounded-full">
                <Trophy size={15} aria-hidden="true" /> Season leaderboard
              </ButtonLink>
            </p>
          </section>

          <section aria-labelledby="xp-badges" className="space-y-6">
            <SectionHead
              id="xp-badges"
              eyebrow="Season badges"
              title="Final standings you earned"
              lede="When a season closes, the top 3, the top 10 and the top 10% of each course board earn a badge. Badges carry no XP."
            />
            <SeasonBadges badges={data.badges} />
          </section>

          <section aria-labelledby="xp-categories" className="space-y-6">
            <SectionHead id="xp-categories" eyebrow="Where it came from" title="XP by category" />
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {CATEGORIES.map((category) => (
                <div key={category.label} className="rounded-xl border border-border bg-card p-4">
                  <dt className="text-xs text-muted-foreground">{category.label}</dt>
                  <dd className="mt-1 font-mono text-xl font-medium tabular-nums text-foreground">
                    {category.sources.reduce((sum, source) => sum + (data.breakdown[source] ?? 0), 0).toLocaleString()} XP
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="xp-history" className="space-y-6">
            <SectionHead
              id="xp-history"
              eyebrow="Ledger"
              title="XP history"
              lede={`Every award is one ledger row, written once by the request that earned it. Your latest ${HISTORY_SIZE} are below.`}
            />
            {data.events.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                No XP awards yet. Complete a lesson or pass a quiz to see your history.
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-border bg-popover shadow-card">
                <div className="max-h-[28rem] overflow-auto">
                  <table className="w-full min-w-[640px] border-collapse text-left text-sm" data-testid="xp-history">
                    <caption className="sr-only">Your latest XP awards, newest first</caption>
                    <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
                      <tr className="border-b border-border">
                        <th scope="col" className="px-4 py-3 font-semibold">When</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Award</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Course</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Season</th>
                        <th scope="col" className="px-4 py-3 text-right font-semibold">XP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.events.map((event) => (
                        <tr key={event.id} className="border-t border-border-subtle">
                          <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted-foreground">
                            <ClientDate stamp={event.createdAt} />
                          </td>
                          <td className="px-4 py-2.5 font-medium text-foreground">{SOURCE_LABELS[event.source] ?? "XP award"}</td>
                          <td className="px-4 py-2.5 text-muted-foreground">
                            {event.courseId ? (getCourse(event.courseId)?.name ?? event.courseId) : "-"}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-muted-foreground">{shortSeason(event.seasonId)}</td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-medium tabular-nums text-primary-text">
                            +{event.amount.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </>
      ) : null}

      <section aria-labelledby="xp-rules" className="space-y-6">
        <SectionHead
          id="xp-rules"
          eyebrow="The rules"
          title="How PyLabs XP works"
          lede="Only server-graded results and completed lessons earn XP. There are no penalties: XP you have earned is never taken away, and lifetime XP never resets."
        />
        {/* Focusable so keyboard users can scroll the table on a narrow screen. */}
        <div className="overflow-x-auto rounded-xl border border-border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" tabIndex={0} role="region" aria-label="XP per action">
          <table className="w-full min-w-[560px] text-sm" data-testid="xp-rules-table">
            <caption className="sr-only">XP per action</caption>
            <thead className="bg-muted">
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th scope="col" className="px-4 py-3 font-semibold">Action</th>
                <th scope="col" className="px-4 py-3 font-semibold">XP</th>
                <th scope="col" className="px-4 py-3 font-semibold">Rule</th>
              </tr>
            </thead>
            <tbody>
              {XP_TABLE.map((row) => (
                <tr key={row.action} className="border-b border-border-subtle last:border-0">
                  <th scope="row" className="px-4 py-3 text-left font-medium text-foreground">{row.action}</th>
                  <td className="px-4 py-3 tabular-nums">
                    <Badge tone={row.xp === "0" ? "neutral" : "good"} className="font-mono font-semibold">{row.xp} XP</Badge>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{row.rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-border bg-card p-5">
            <h3 className="font-semibold">Levels</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Level <span className="font-mono">n</span> needs <span className="font-mono">25 × n × (n + 1)</span> lifetime XP. Your level is worked out from lifetime XP each time, so it always matches your awards.
            </p>
            <ol className="grid grid-cols-4 gap-2 font-mono text-xs tabular-nums" data-testid="xp-level-steps">
              {LEVEL_STEPS.map((level) => (
                <li key={level} className="rounded-lg border border-border-subtle bg-muted px-2 py-1.5">
                  <span className="block text-muted-foreground">Lv {level}</span>
                  <span className="text-foreground">{xpForLevel(level).toLocaleString()}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="space-y-3 rounded-xl border border-border bg-card p-5">
            <h3 className="font-semibold">Seasons</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Three seasons a year, in UTC: January to April, May to August and September to December. Each award counts on its course board and the all-courses board for the season it was earned in. When a season ends its final standings are kept, and lifetime XP carries on.
            </p>
            <p className="text-sm text-foreground">
              Now: <span className="font-medium">{seasonLabel(season)}</span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
