import type { Metadata } from "next";
import Link from "@/components/link";
import { Badge, EmptyState } from "@/components/ui";
import { FactList, PageHero, Pointer } from "@/components/run-it";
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
        detail: `${plural(row.lessonsCompleted, "lesson")}, ${plural(row.exercisesPassed, "exercise")}`,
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
  // All courses on a season shows only each course's leader; the full list lives on the course board.
  const leadersOnly = view.kind !== "all-time" && view.courseId === null;
  const [board, leaders] = await Promise.all([
    loadBoard(view, user?.id ?? null, now, closedAt),
    leadersOnly
      ? Promise.all(
          courses.map(async (course) => ({
            course,
            top: (await loadBoard({ ...view, courseId: course.id }, null, now, closedAt)).rows[0] ?? null,
          })),
        )
      : null,
  ]);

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

  // The first three stand on their own, so the table goes on from the fourth; all time has more columns than a place can hold.
  const podium = view.kind === "all-time" ? [] : board.rows.slice(0, 3);
  const listed = board.rows.slice(podium.length);
  const topXp = Math.max(1, board.rows[0]?.xp ?? 1);

  return (
    <div className="page-stack">
      <PageHero
        id="leaderboard-title"
        ledeSize="lede"
        title="Leaderboard"
        lede={
          <p>
            {view.kind === "live" ? null : (
              <>
                <span className="font-semibold">{view.kind === "all-time" ? "All time" : "Final standings"}.</span>{" "}
              </>
            )}
            {lede}
          </p>
        }
        panel={
          user ? (
            <FactList
              testId="leaderboard-you"
              facts={[
                { label: "Your rank", value: board.yourRank ? `#${board.yourRank.toLocaleString()}` : "-" },
                {
                  label: view.kind === "all-time" ? "Your lifetime XP" : view.kind === "final" ? "Your final XP" : "Your season XP",
                  value: board.yourXp ? board.yourXp.toLocaleString() : "-",
                },
              ]}
            />
          ) : undefined
        }
      />

      <section aria-label="Choose a board" className="grid gap-x-column gap-y-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        {view.kind === "all-time" ? (
          <p className="text-base text-muted-foreground" data-testid="leaderboard-courses-note">
            All time is one board across every course. Pick a season to see a course board.
          </p>
        ) : (
          <nav aria-label="Course boards" data-testid="leaderboard-courses" className="max-lg:order-2">
            <ul className="tabs">
              {[{ id: null, name: "All courses" }, ...courses].map((course) => (
                <li key={course.id ?? "all"}>
                  <Link
                    href={leaderboardHref({ season: pickedValue, courseId: course.id }, now)}
                    aria-current={course.id === view.courseId ? "page" : undefined}
                    scroll={false}
                    className="tab"
                  >
                    {course.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="flex min-w-0 items-center gap-3">
          <label htmlFor="leaderboard-season" className="text-sm font-medium">
            Season
          </label>
          <SeasonPicker options={pickerOptions} value={pickedValue} />
        </div>
      </section>

      {leaders ? (
        <div className="stack-near">
          <p className="pb-3 text-sm text-muted-foreground" data-testid="leaderboard-refresh-note">
            {view.kind === "final" ? "The winner of each course this season." : "The leader of each course right now."} Pick a course to see
            its full board.
          </p>
          <section aria-label="Course leaders" data-testid="leaderboard-leaders" className="grid gap-x-column gap-y-group md:grid-cols-3">
            {leaders.map(({ course, top }) => {
              const href = leaderboardHref({ season: pickedValue, courseId: course.id }, now);
              const you = top !== null && top.userId === user?.id;
              return (
                <article key={course.id} className="flex flex-col justify-between gap-3 border-t border-border-subtle py-3">
                  <div className="min-w-0">
                    <p className="text-sm text-muted-foreground">{course.name}</p>
                    {top ? (
                      <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
                        <p className="text-subtitle wrap-break-word">
                          {top.name}
                          {you ? (
                            <Badge tone="primary" className="ml-2">
                              You
                            </Badge>
                          ) : null}
                        </p>
                        <p className="text-subtitle whitespace-nowrap tabular-nums">
                          {top.xp.toLocaleString()} <span className="text-sm font-semibold text-muted-foreground">XP</span>
                        </p>
                      </div>
                    ) : (
                      <p className="mt-1 text-base text-muted-foreground">No learner on this board yet.</p>
                    )}
                    {top ? <p className="mt-0.5 text-sm text-muted-foreground">{view.kind === "final" ? "Winner" : "Leader"}, {top.detail}</p> : null}
                  </div>
                  <Link href={href} scroll={false} className="text-link text-sm">
                    See the full {course.name} board
                  </Link>
                </article>
              );
            })}
          </section>
        </div>
      ) : !board.rows.length ? (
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
          {/* The first three side by side, each with a line as long as their XP. */}
          {podium.length ? (
          <section aria-label="Top learners" className="stack-near grid gap-x-column md:grid-cols-3">
            {podium.map((row) => {
              const first = row.position === 1;
              return (
                <article key={row.userId} className="flex flex-col justify-between py-3">
                  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-3">
                    <span className="text-subtitle tabular-nums text-muted-foreground">
                      <span className="sr-only">Rank </span>
                      {row.position}
                    </span>
                    <div className="min-w-0">
                      <p className={first ? "text-title wrap-break-word" : "text-subtitle wrap-break-word"}>{row.name}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {first ? "Champion" : row.position === 2 ? "Runner-up" : "Third"}, {row.detail}
                        {row.isYou ? (
                          <Badge tone="primary" className="ml-2">
                            You
                          </Badge>
                        ) : null}
                      </p>
                    </div>
                    <p className={`${first ? "text-title" : "text-subtitle"} whitespace-nowrap tabular-nums`}>
                      {row.xp.toLocaleString()} <span className="text-sm font-semibold text-muted-foreground">XP</span>
                    </p>
                  </div>
                  <span
                    className={`mt-2 block h-2 rounded-xs ${first ? "bg-highlight" : "bg-primary"}`}
                    style={{ width: `${Math.max(1, (row.xp / topXp) * 100)}%` }}
                    aria-hidden="true"
                  />
                </article>
              );
            })}
          </section>
          ) : null}

          <div className="stack-near">
            <p className="pb-3 text-sm text-muted-foreground" data-testid="leaderboard-refresh-note">
              {board.note}
              {user ? " Your row is lit." : ""}
            </p>
            {listed.length ? (
            <div className="scroll-cue">
              <table className={`w-full border-collapse border-b border-border-subtle text-left text-base ${view.kind === "all-time" ? "min-w-[860px]" : "min-w-[320px]"}`}>
                <caption className="sr-only">
                  {boardTitle}: top {LEADERBOARD_TOP} learners by {xpLabel}
                </caption>
                {view.kind === "all-time" ? <AllTimeHead /> : <SeasonHead xpLabel={xpLabel} live={view.kind === "live"} />}
                <tbody>
                  {listed.map((row) => (
                    <tr
                      key={row.userId}
                      data-testid={`row-leaderboard-${row.userId}`}
                      aria-current={row.isYou ? "true" : undefined}
                      className={`row-sweep border-t border-border-subtle ${row.isYou ? "bg-primary-subtle" : ""}`}
                    >
                      <td className="relative w-16 py-2 pr-2 pl-panel text-right tabular-nums text-muted-foreground">
                        {row.isYou ? <Pointer className="absolute top-1/2 left-1 -translate-y-1/2 text-primary-text" /> : null}
                        {row.position}
                      </td>
                      <td className="px-4 py-2 font-medium">
                        {row.name}
                        {row.isYou ? (
                          <Badge tone="primary" className="ml-2">
                            You
                          </Badge>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right font-semibold tabular-nums">
                        {row.xp.toLocaleString()}
                        <span className="ml-1 text-xs font-normal text-muted-foreground">XP</span>
                      </td>
                      {row.allTime ? <AllTimeCells activity={row.allTime} /> : null}
                      {row.seasonLessons !== undefined ? (
                        <td className="px-4 py-2 text-right tabular-nums max-sm:hidden">
                          {row.seasonLessons > 0 ? row.seasonLessons : <span className="text-muted-foreground">-</span>}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

function SeasonHead({ xpLabel, live }: { xpLabel: string; live: boolean }) {
  return (
    <thead className="text-sm text-muted-foreground">
      <tr>
        <th scope="col" className="py-2 pr-2 pl-panel text-right font-medium">Rank</th>
        <th scope="col" className="px-4 py-2 font-medium">Name</th>
        <th scope="col" className="px-4 py-2 text-right font-medium">{xpLabel}</th>
        {live ? <th scope="col" className="px-4 py-2 text-right font-medium max-sm:hidden">Lessons this season</th> : null}
      </tr>
    </thead>
  );
}

function AllTimeHead() {
  return (
    <thead className="text-sm text-muted-foreground">
      <tr>
        <th scope="col" className="pt-3 pr-2 pb-0 pl-panel text-right font-medium" rowSpan={2}>Rank</th>
        <th scope="col" className="px-4 pt-3 pb-0 font-medium" rowSpan={2}>Name</th>
        <th scope="col" className="px-4 pt-3 pb-0 text-right font-medium tabular-nums" rowSpan={2}>Lifetime XP</th>
        <th
          scope="colgroup"
          colSpan={3}
          className="border-b border-border-subtle px-4 pt-2 pb-0 text-center font-medium"
        >
          Activity
        </th>
        <th scope="col" className="px-3 pt-3 pb-0 text-right font-medium" rowSpan={2}>Accuracy</th>
        <th scope="col" className="px-4 pt-3 pb-0 text-right font-medium" rowSpan={2}>Platform XP</th>
      </tr>
      <tr className="border-b border-border">
        <th scope="col" className="whitespace-nowrap px-3 py-1.5 text-right font-medium">Lessons</th>
        <th scope="col" className="whitespace-nowrap px-3 py-1.5 text-right font-medium">Exercises</th>
        <th scope="col" className="whitespace-nowrap px-3 py-1.5 text-right font-medium">Quizzes</th>
      </tr>
    </thead>
  );
}

function AllTimeCells({ activity }: { activity: NonNullable<BoardRow["allTime"]> }) {
  return (
    <>
      {[activity.lessons, activity.exercises, activity.quizzes].map((value, index) => (
        <td key={index} className="px-3 py-3 text-right tabular-nums">
          {value > 0 ? value : <span className="text-muted-foreground">-</span>}
        </td>
      ))}
      <td className="px-3 py-3 text-right tabular-nums">
        {activity.quizzes > 0 ? (
          <span
            className={`inline-flex items-center rounded-sm px-1.5 py-0.5 text-sm font-medium tabular-nums ${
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
      <td className="px-4 py-3 text-right tabular-nums">
        {activity.otherXp > 0 ? (
          <span className="text-xs text-muted-foreground">
            {activity.otherXp.toLocaleString()}
            <span> XP</span>
          </span>
        ) : (
          <span className="text-muted-foreground">-</span>
        )}
      </td>
    </>
  );
}
