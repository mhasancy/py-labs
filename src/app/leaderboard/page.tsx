import type { Metadata } from "next";
import Link from "next/link";
import { Award, Crown, Medal } from "lucide-react";
import { Badge, EmptyState } from "@/components/ui";
import { Eyebrow } from "@/components/run-it";
import { SeasonPicker } from "@/components/leaderboard/season-picker";
import { COURSES } from "@/content";
import {
  LEADERBOARD_TOP,
  closedSeasons,
  leaderboardSnapshot,
  rankForUser,
  seasonArchiveBoard,
  seasonArchiveRankForUser,
  seasonLeaderboardSnapshot,
  seasonRankForUser,
  seasonXpForUser,
  xpForUser,
} from "@/db/queries/analytics";
import { ALL_TIME, leaderboardHref, leaderboardView, type LeaderboardView } from "@/lib/leaderboard-view";
import { currentUser } from "@/lib/session";
import { seasonLabel } from "@/lib/xp/seasons";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "Season leaderboards for every PyLabs course, past seasons' final standings and the all-time board.",
};

const iconFor = (position: number) => (position === 1 ? Crown : position === 2 ? Medal : Award);

/** "1 lesson" reads better than "1 lessons" on the podium cards. */
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "1 h 23 min" / "45 min"; never below 1 min. */
function untilLabel(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
}
const utcClock = (ms: number) => `${new Date(ms).toISOString().slice(11, 16)} UTC`;
const utcDate = (ms: number) =>
  new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** One board row, whatever the board: all-time rows also carry their activity columns. */
type BoardRow = {
  userId: number;
  name: string;
  xp: number;
  position: number;
  isYou: boolean;
  /** Podium line under the name. */
  detail: string;
  allTime?: { lessons: number; exercises: number; quizzes: number; accuracy: number; otherXp: number };
  seasonLessons?: number;
};

type Board = {
  rows: BoardRow[];
  note: string;
  yourRank: number | null;
  yourXp: number | null;
};

const releasedCourses = () => COURSES.filter((course) => course.released).map((course) => ({ id: course.id, name: course.name }));

async function loadBoard(view: LeaderboardView, userId: number | null, now: number, closedAt: number | undefined): Promise<Board> {
  const mark = <T extends { userId: number }>(row: T) => ({ ...row, isYou: row.userId === userId });

  if (view.kind === "all-time") {
    const board = await leaderboardSnapshot(now);
    const rows: BoardRow[] = board.rows.map((row, index) =>
      mark({
        userId: row.userId,
        name: row.name,
        xp: row.xp,
        position: index + 1,
        detail: `${plural(row.lessonsCompleted, "lesson")} · ${plural(row.exercisesPassed, "exercise")}`,
        allTime: {
          lessons: row.lessonsCompleted,
          exercises: row.exercisesPassed,
          quizzes: row.quizzesTaken,
          accuracy: row.accuracy,
          otherXp: row.otherXp,
        },
      }),
    );
    const you = rows.find((row) => row.isYou);
    const [yourRank, yourXp] = userId
      ? await Promise.all([you ? you.position : rankForUser(userId), you ? you.xp : xpForUser(userId)])
      : [null, null];
    return {
      rows,
      yourRank,
      yourXp,
      note: `Top ${LEADERBOARD_TOP} by lifetime XP, refreshed every 2 hours. Last updated ${utcClock(board.updatedAt)}; next refresh in ${untilLabel(board.msUntilRefresh)} (${utcClock(board.nextRefreshAt)}).`,
    };
  }

  const boardKey = { seasonId: view.season!.id, courseId: view.courseId };
  if (view.kind === "final") {
    const archive = await seasonArchiveBoard(boardKey, LEADERBOARD_TOP);
    const rows: BoardRow[] = archive.map((row) =>
      mark({ userId: row.userId, name: row.name, xp: row.xp, position: row.position, detail: `Final rank #${row.position}` }),
    );
    const you = rows.find((row) => row.isYou);
    const [yourRank, yourXp] = userId
      ? await Promise.all([you ? you.position : seasonArchiveRankForUser(userId, boardKey), seasonXpForUser(userId, boardKey)])
      : [null, null];
    return {
      rows,
      yourRank,
      yourXp,
      note: `Final standings${closedAt ? `, closed ${utcDate(closedAt)}` : ""}. Ranks are final: a learner who later leaves the board is not replaced, so a rank can be missing.`,
    };
  }

  const live = await seasonLeaderboardSnapshot(boardKey, now);
  const rows: BoardRow[] = live.rows.map((row, index) =>
    mark({
      userId: row.userId,
      name: row.name,
      xp: row.xp,
      position: index + 1,
      detail: `${plural(row.lessonsCompleted, "lesson")} this season`,
      seasonLessons: row.lessonsCompleted,
    }),
  );
  const you = rows.find((row) => row.isYou);
  const [yourRank, yourXp] = userId
    ? await Promise.all([you ? you.position : seasonRankForUser(userId, boardKey), seasonXpForUser(userId, boardKey)])
    : [null, null];
  return {
    rows,
    yourRank,
    yourXp,
    note: `Top ${LEADERBOARD_TOP} by season XP, then lessons completed this season and who reached it first. Refreshed every 2 hours; last updated ${utcClock(live.updatedAt)}, next refresh in ${untilLabel(live.msUntilRefresh)}.`,
  };
}

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams?: Promise<{ season?: string | string[]; course?: string | string[] }>;
}) {
  const now = Date.now();
  const [params, user, closed] = await Promise.all([searchParams ?? Promise.resolve({}), currentUser(), closedSeasons(12)]);
  const courses = releasedCourses();
  const view = leaderboardView(params, { now, closedSeasonIds: closed.map((season) => season.seasonId), courses });
  const closedAt = view.season ? closed.find((season) => season.seasonId === view.season!.id)?.closedAt : undefined;
  const board = await loadBoard(view, user?.id ?? null, now, closedAt);

  const pickedValue = view.season?.id ?? ALL_TIME;
  const courseName = view.courseId ? (courses.find((course) => course.id === view.courseId)?.name ?? view.courseId) : "All courses";
  const boardTitle = view.kind === "all-time" ? "All time" : `${seasonLabel(view.season!)}, ${courseName}`;
  const xpLabel = view.kind === "all-time" ? "Lifetime XP" : view.kind === "final" ? "Final XP" : "Season XP";
  const lede =
    view.kind === "all-time"
      ? "Lifetime XP across every course. Lifetime XP never resets; season boards do."
      : view.kind === "final"
        ? "Final standings of a closed season. Season badges go to the top 3, the top 10 and the top 10% of each course board."
        : "Season XP from verified learning: lessons, server-marked quizzes and exams. Every board starts again when a new season begins.";
  const pickerOptions = view.options.map((option) => ({
    value: option.value,
    label: option.label,
    href: leaderboardHref({ season: option.value, courseId: view.courseId }, now),
  }));

  // Podium order on wide screens: second, first, third, so the winner stands in the middle.
  const podium = board.rows.slice(0, 3);
  const podiumOrder = ["sm:order-2", "sm:order-1", "sm:order-3"];

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <section aria-labelledby="leaderboard-title" className="grid gap-8 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-12 lg:p-10">
        <div className="space-y-4 lg:col-span-8">
          <Eyebrow>{view.kind === "all-time" ? "All time" : view.kind === "final" ? "Final standings" : "Season board"}</Eyebrow>
          <h1 id="leaderboard-title" className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
            Leaderboard
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground">{lede}</p>
        </div>
        {user ? (
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border lg:col-span-4" data-testid="leaderboard-you">
            <div className="bg-background p-4">
              <dt className="text-xs text-muted-foreground">Your rank</dt>
              <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-primary-text">
                {board.yourRank ? `#${board.yourRank.toLocaleString()}` : "-"}
              </dd>
            </div>
            <div className="bg-background p-4">
              <dt className="text-xs text-muted-foreground">
                {view.kind === "all-time" ? "Your lifetime XP" : view.kind === "final" ? "Your final XP" : "Your season XP"}
              </dt>
              <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-primary-text">
                {board.yourXp ? board.yourXp.toLocaleString() : "-"}
              </dd>
            </div>
          </dl>
        ) : null}
      </section>

      <section aria-label="Choose a board" className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <label htmlFor="leaderboard-season" className="text-sm font-medium">
            Season
          </label>
          <SeasonPicker options={pickerOptions} value={pickedValue} />
        </div>
        {view.kind === "all-time" ? (
          <p className="text-sm text-muted-foreground" data-testid="leaderboard-courses-note">
            All time is one board across every course. Pick a season to see a course board.
          </p>
        ) : (
          <nav aria-label="Course boards" data-testid="leaderboard-courses">
            <ul className="flex flex-wrap gap-2">
              {[{ id: null, name: "All courses" }, ...courses].map((course) => {
                const current = course.id === view.courseId;
                return (
                  <li key={course.id ?? "all"}>
                    <Link
                      href={leaderboardHref({ season: pickedValue, courseId: course.id }, now)}
                      aria-current={current ? "page" : undefined}
                      scroll={false}
                      className={`press inline-flex items-center rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors duration-(--motion-quick) ease-crisp ${
                        current
                          ? "border-primary-border bg-primary-subtle text-primary-text"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {course.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </section>

      {!board.rows.length ? (
        <EmptyState
          title="No learners on this board yet"
          body={
            view.kind === "final"
              ? "Nobody finished this season on this board."
              : view.kind === "live"
                ? "Complete a lesson or pass a quiz this season to be the first learner here."
                : "Complete a lesson or pass a quiz to become one of the first learners here."
          }
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground" data-testid="leaderboard-refresh-note">
            {board.note}
          </p>

          <section className="grid items-end gap-4 sm:grid-cols-3" aria-label="Top learners">
            {podium.map((row, index) => {
              const Icon = iconFor(row.position);
              const first = row.position === 1;
              return (
                <article
                  key={row.userId}
                  className={`relative overflow-hidden rounded-xl border p-5 sm:p-6 ${podiumOrder[index]} ${
                    first ? "border-highlight-border bg-highlight-subtle sm:pb-12" : "border-border bg-card sm:pb-8"
                  } ${row.isYou ? "ring-2 ring-primary" : ""}`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium ${
                        first ? "border-highlight-border bg-background text-highlight-text" : "border-border bg-background text-foreground"
                      }`}
                    >
                      #{row.position} {first ? "Champion" : row.position === 2 ? "Runner-up" : "Third"}
                    </span>
                    <span
                      className={`flex size-10 items-center justify-center rounded-full ${
                        first ? "bg-highlight text-highlight-foreground" : "border border-border bg-background text-muted-foreground"
                      }`}
                      aria-hidden="true"
                    >
                      <Icon size={18} />
                    </span>
                  </div>
                  <p className="mt-5 truncate text-lg font-bold text-foreground">
                    {row.name}
                    {row.isYou ? (
                      <Badge tone="primary" className="ml-2">
                        You
                      </Badge>
                    ) : null}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{row.detail}</p>
                  <p className="mt-4 font-mono text-3xl font-medium tabular-nums text-foreground">
                    {row.xp.toLocaleString()} <span className="text-sm text-primary-text">XP</span>
                  </p>
                </article>
              );
            })}
          </section>

          <div className="overflow-hidden rounded-xl border border-border bg-popover shadow-card">
            <p className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5 text-xs">
              <span className="font-mono text-muted-foreground">top {LEADERBOARD_TOP}</span>
              {user ? <span className="text-muted-foreground">Your row is lit</span> : null}
            </p>
            <div className="overflow-x-auto">
              <table className={`w-full border-collapse text-left text-sm ${view.kind === "all-time" ? "min-w-[860px]" : "min-w-[480px]"}`}>
                <caption className="sr-only">
                  {boardTitle}: top {LEADERBOARD_TOP} learners by {xpLabel}
                </caption>
                {view.kind === "all-time" ? <AllTimeHead /> : <SeasonHead xpLabel={xpLabel} live={view.kind === "live"} />}
                <tbody>
                  {board.rows.map((row) => (
                    <tr
                      key={row.userId}
                      data-testid={`row-leaderboard-${row.userId}`}
                      aria-current={row.isYou ? "true" : undefined}
                      className={`row-sweep border-t border-border-subtle ${row.isYou ? "bg-primary-subtle" : ""}`}
                    >
                      <td className="px-4 py-3 font-mono tabular-nums text-muted-foreground">#{row.position}</td>
                      <td className="px-4 py-3 font-medium">
                        {row.name}
                        {row.isYou ? (
                          <Badge tone="primary" className="ml-2">
                            You
                          </Badge>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-medium tabular-nums text-primary-text">
                        {row.xp.toLocaleString()}
                        <span className="ml-0.5 text-3xs font-semibold">XP</span>
                      </td>
                      {row.allTime ? <AllTimeCells activity={row.allTime} /> : null}
                      {row.seasonLessons !== undefined ? (
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {row.seasonLessons > 0 ? row.seasonLessons : <span className="text-muted-foreground">-</span>}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function SeasonHead({ xpLabel, live }: { xpLabel: string; live: boolean }) {
  return (
    <thead className="bg-muted text-xs text-muted-foreground">
      <tr className="border-b border-border">
        <th scope="col" className="px-4 py-3 font-semibold">Rank</th>
        <th scope="col" className="px-4 py-3 font-semibold">Name</th>
        <th scope="col" className="px-4 py-3 text-right font-semibold">{xpLabel}</th>
        {live ? <th scope="col" className="px-4 py-3 text-right font-semibold">Lessons this season</th> : null}
      </tr>
    </thead>
  );
}

function AllTimeHead() {
  return (
    <thead className="bg-muted text-xs text-muted-foreground">
      <tr className="border-b border-border-subtle">
        <th scope="col" className="px-4 pt-3 pb-0 font-semibold" rowSpan={2}>Rank</th>
        <th scope="col" className="px-4 pt-3 pb-0 font-semibold" rowSpan={2}>Name</th>
        <th scope="col" className="px-4 pt-3 pb-0 text-right font-semibold tabular-nums" rowSpan={2}>Lifetime XP</th>
        <th
          scope="colgroup"
          colSpan={3}
          className="border-b border-border-subtle px-4 pt-2 pb-0 text-center text-3xs font-bold uppercase tracking-wider text-muted-foreground"
        >
          Activity
        </th>
        <th scope="col" className="px-3 pt-3 pb-0 text-center font-semibold" rowSpan={2}>Accuracy</th>
        <th scope="col" className="px-4 pt-3 pb-0 text-right font-semibold" rowSpan={2}>Platform XP</th>
      </tr>
      <tr className="border-b border-border">
        <th scope="col" className="whitespace-nowrap px-3 py-1.5 text-center font-medium">Lessons</th>
        <th scope="col" className="whitespace-nowrap px-3 py-1.5 text-center font-medium">Exercises</th>
        <th scope="col" className="whitespace-nowrap px-3 py-1.5 text-center font-medium">Quizzes</th>
      </tr>
    </thead>
  );
}

function AllTimeCells({ activity }: { activity: NonNullable<BoardRow["allTime"]> }) {
  return (
    <>
      {[activity.lessons, activity.exercises, activity.quizzes].map((value, index) => (
        <td key={index} className="px-3 py-3 text-center font-mono tabular-nums">
          {value > 0 ? value : <span className="text-muted-foreground">-</span>}
        </td>
      ))}
      <td className="px-3 py-3 text-center tabular-nums">
        {activity.quizzes > 0 ? (
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono text-xs font-medium tabular-nums ${
              activity.accuracy >= 80
                ? "bg-success-subtle text-success-text"
                : activity.accuracy >= 50
                  ? "bg-warning-subtle text-warning-text"
                  : "bg-muted text-muted-foreground"
            }`}
          >
            {activity.accuracy}%
          </span>
        ) : (
          <span className="text-muted-foreground">-</span>
        )}
      </td>
      <td className="px-4 py-3 text-right font-mono tabular-nums">
        {activity.otherXp > 0 ? (
          <span className="text-xs text-muted-foreground">
            {activity.otherXp.toLocaleString()}
            <span className="text-3xs"> XP</span>
          </span>
        ) : (
          <span className="text-muted-foreground">-</span>
        )}
      </td>
    </>
  );
}
