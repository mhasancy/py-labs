import { GuideLink } from "@/components/guide-link";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Trophy } from "lucide-react";
import { Badge, EmptyState } from "@/components/ui";
import { FactList, PageHero, Pointer } from "@/components/run-it";
import { PlaceCard, Podium, courseTone } from "@/components/leaderboard/podium";
import { SeasonPicker } from "@/components/leaderboard/season-picker";
import { COURSES } from "@/content";
import {
  BOARD_DEPTH,
  LEADERBOARD_TOP,
  boardNames,
  boardStanding,
  closedSeasons,
  leaderboardSnapshot,
  seasonArchiveBoard,
  seasonArchiveRankForUser,
  seasonLeaderboardSnapshot,
  seasonXpForUser,
  xpForUser,
} from "@/db/queries/analytics";
import { ALL_TIME, leaderboardHref, leaderboardView, shortBoardName, type LeaderboardView } from "@/lib/leaderboard-view";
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
  /** The learner's public name, first name and last initial (src/lib/public-name.ts): never a username or full name. */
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
  /** XP the viewer still needs to pass the last stored place, when below it. */
  yourGap: number | null;
};

const releasedCourses = () => COURSES.filter((course) => course.released).map((course) => ({ id: course.id, name: course.name }));

async function loadBoard(view: LeaderboardView, userId: number | null, now: number, closedAt: number | undefined): Promise<Board> {
  const board = await loadRankedBoard(view, userId, now, closedAt);
  const names = await boardNames(board.rows.map((row) => row.userId));
  return { ...board, rows: board.rows.map((row) => ({ ...row, name: names.get(row.userId) ?? "A learner" })) };
}

async function loadRankedBoard(view: LeaderboardView, userId: number | null, now: number, closedAt: number | undefined): Promise<Board> {
  const mark = <T extends { userId: number }>(row: T) => ({ ...row, name: "", isYou: row.userId === userId });

  if (view.kind === "all-time") {
    const board = await leaderboardSnapshot(now);
    const rows: BoardRow[] = board.rows.map((row, index) =>
      mark({
        userId: row.userId,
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
    const [standing, yourXp] = userId
      ? await Promise.all([boardStanding(userId, "all-time", now), you ? you.xp : xpForUser(userId)])
      : [null, null];
    return {
      rows,
      yourRank: you ? you.position : (standing?.rank ?? null),
      yourXp,
      yourGap: you ? null : (standing?.toTop ?? null),
      note: `Top ${LEADERBOARD_TOP} by lifetime XP, refreshed every hour. Last updated ${utcClock(board.updatedAt)}; next refresh in ${untilLabel(board.msUntilRefresh)} (${utcClock(board.nextRefreshAt)}).`,
    };
  }

  const boardKey = { seasonId: view.season!.id, courseId: view.courseId };
  if (view.kind === "final") {
    const archive = await seasonArchiveBoard(boardKey, LEADERBOARD_TOP);
    const rows: BoardRow[] = archive.map((row) =>
      mark({ userId: row.userId, xp: row.xp, position: row.position, detail: `Final rank #${row.position}` }),
    );
    const you = rows.find((row) => row.isYou);
    const [yourRank, yourXp] = userId
      ? await Promise.all([you ? you.position : seasonArchiveRankForUser(userId, boardKey), seasonXpForUser(userId, boardKey)])
      : [null, null];
    return {
      rows,
      yourRank,
      yourXp,
      yourGap: null,
      note: `Final standings${closedAt ? `, closed ${utcDate(closedAt)}` : ""}. Ranks are final: a learner who later leaves the board is not replaced, so a rank can be missing.`,
    };
  }

  const live = await seasonLeaderboardSnapshot(boardKey, now);
  const rows: BoardRow[] = live.rows.map((row, index) =>
    mark({
      userId: row.userId,
      xp: row.xp,
      position: index + 1,
      detail: `${plural(row.lessonsCompleted, "lesson")} this season`,
      seasonLessons: row.lessonsCompleted,
    }),
  );
  const you = rows.find((row) => row.isYou);
  const standing = userId ? await boardStanding(userId, boardKey, now) : null;
  return {
    rows,
    yourRank: you ? you.position : (standing?.rank ?? null),
    yourXp: standing ? standing.xp : null,
    yourGap: you ? null : (standing?.toTop ?? null),
    note: `Top ${LEADERBOARD_TOP} by season XP, then lessons completed this season and who reached it first. Refreshed every hour; last updated ${utcClock(live.updatedAt)}, next refresh in ${untilLabel(live.msUntilRefresh)}.`,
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
  // All courses on a season shows each course's champion, then the overall board read for your rank (B-15).
  const leadersOnly = view.kind !== "all-time" && view.courseId === null;
  const [board, leaders] = await Promise.all([
    loadBoard(view, user?.id ?? null, now, closedAt),
    leadersOnly
      ? Promise.all(
          courses.map(async (course) => ({
            course,
            top: (await loadBoard({ ...view, courseId: course.id }, null, now, closedAt)).rows
              .slice(0, 1)
              .map((row) => ({ ...row, isYou: row.userId === user?.id })),
          })),
        )
      : null,
  ]);
  const isFinal = view.kind === "final";
  const openNote = isFinal
    ? "Nobody earned XP on this board that season."
    : "Finish a lesson or pass a quiz this season to take this place.";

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
                {
                  label: "Your rank",
                  value: board.yourRank ? `#${board.yourRank.toLocaleString()}` : board.yourGap ? `Below #${BOARD_DEPTH}` : "-",
                },
                {
                  label: view.kind === "all-time" ? "Your lifetime XP" : view.kind === "final" ? "Your final XP" : "Your season XP",
                  value: board.yourXp ? board.yourXp.toLocaleString() : "-",
                },
                ...(board.yourGap ? [{ label: `XP to reach the top ${BOARD_DEPTH}`, value: board.yourGap.toLocaleString() }] : []),
              ]}
            />
          ) : undefined
        }
      >
        <GuideLink id="leaderboard" label="How the leaderboard works" />
      </PageHero>

      <section aria-label="Choose a board" className="grid gap-x-column gap-y-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        {view.kind === "all-time" ? (
          <p className="text-base text-muted-foreground" data-testid="leaderboard-courses-note">
            All time is one board across every course. Pick a season to see a course board.
          </p>
        ) : (
          <nav aria-label="Course boards" data-testid="leaderboard-courses" className="max-lg:order-2">
            <ul className="tabs">
              {[{ id: null, name: "All courses", short: "All" }, ...courses.map((course) => ({ ...course, short: shortBoardName(course.name) }))].map((course) => (
                <li key={course.id ?? "all"}>
                  <Link
                    href={leaderboardHref({ season: pickedValue, courseId: course.id }, now)}
                    aria-current={course.id === view.courseId ? "page" : undefined}
                    aria-label={course.name}
                    scroll={false}
                    className="tab"
                  >
                    {/* Full names wrap to a second line on a phone; the short ones fit one. */}
                    <span className="sm:hidden">{course.short}</span>
                    <span className="max-sm:hidden">{course.name}</span>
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
        <div className="stack-near" data-testid="leaderboard-leaders">
          <p className="pb-3 text-base text-muted-foreground" data-testid="leaderboard-refresh-note">
            {view.kind === "final" ? "The champion of each course this season." : "The champion of each course right now."} Pick a course to
            see its runner-up, third and full board.
          </p>
          <div className="grid gap-x-column gap-y-group md:grid-cols-3">
            {leaders.map(({ course, top }, index) => (
              <section key={course.id} aria-labelledby={`leaders-${course.id}`} className="flex flex-col gap-3">
                <h2 id={`leaders-${course.id}`} className="text-subtitle">
                  {course.name}
                </h2>
                <PlaceCard row={top[0] ?? null} place={0} openNote={openNote} closed={isFinal} tone={courseTone(index)} className="flex-1" />
                <Link href={leaderboardHref({ season: pickedValue, courseId: course.id }, now)} scroll={false} className="text-link text-sm">
                  See the full {course.name} board
                </Link>
              </section>
            ))}
          </div>
        </div>
      ) : null}
      {!board.rows.length ? (
        leaders ? null : (
        <EmptyState
          icon={Trophy}
          title="No learners on this board yet"
          body={
            view.kind === "final"
              ? "Nobody finished this season on this board."
              : view.kind === "live"
                ? "Complete a lesson or pass a quiz this season to be the first learner here."
                : "Complete a lesson or pass a quiz to become one of the first learners here."
          }
        />
        )
      ) : (
        <>
          {leaders ? (
            // B-15: the overall season board was read for your rank and then thrown away; it now shows under the champions.
            <h2 className="stack-near text-subtitle" data-testid="leaderboard-overall-title">
              All courses together
            </h2>
          ) : null}
          {podium.length ? (
            <div className="stack-near">
              <Podium rows={podium} label="Top learners" openNote={openNote} closed={isFinal} />
            </div>
          ) : null}

          <div className="stack-near">
            <p className="pb-3 text-sm text-muted-foreground" data-testid={leaders ? "leaderboard-overall-note" : "leaderboard-refresh-note"}>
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
