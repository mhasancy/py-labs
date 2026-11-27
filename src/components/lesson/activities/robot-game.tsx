"use client";

/**
 * "Think like a computer": the learner builds a list of moves for a robot on
 * a grid, then runs it. The robot follows the list exactly, one step at a
 * time, the way Python runs lines. Nothing is recorded or scored.
 */
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Bot, BrickWall, CheckCircle2, Lightbulb, Play, RotateCcw, ShieldAlert, Star, Undo2 } from "lucide-react";
import { Button } from "@/components/ui";
import { motionPaused } from "@/components/motion/preferences";
import type { RobotActivity } from "@/content";
import { useMarkWhen } from "./progress";
import { Stepper } from "../deck";

type Move = "forward" | "left" | "right";
type Robot = { x: number; y: number; d: number };
type Outcome = { ok: boolean; text: string; stars?: number } | null;

/** Facing 0 right, 1 down, 2 left, 3 up (screen directions). */
const STEP: [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const START: Robot = { x: 0, y: 0, d: 0 };
const CALL: Record<Move, string> = { forward: "forward()", left: "turn_left()", right: "turn_right()" };
const FACING = ["right", "down", "left", "up"];

/** Where one move takes the robot, or "wall" when it would leave the board or hit a wall square. */
export function moveRobot(robot: Robot, move: Move, size: number, walls: [number, number][]): Robot | "wall" {
  if (move === "left") return { ...robot, d: (robot.d + 3) % 4 };
  if (move === "right") return { ...robot, d: (robot.d + 1) % 4 };
  const x = robot.x + STEP[robot.d][0];
  const y = robot.y + STEP[robot.d][1];
  if (x < 0 || y < 0 || x >= size || y >= size) return "wall";
  if (walls.some(([wx, wy]) => wx === x && wy === y)) return "wall";
  return { ...robot, x, y };
}

/** Fewest moves that reach the goal (breadth-first search over square and facing), or null when none does. */
export function fewestMoves(size: number, goal: [number, number], walls: [number, number][]): number | null {
  const seen = new Set(["0,0,0"]);
  let frontier: Robot[] = [START];
  for (let moves = 0; moves <= size * size * 4; moves += 1) {
    if (frontier.some((robot) => robot.x === goal[0] && robot.y === goal[1])) return moves;
    const next: Robot[] = [];
    for (const robot of frontier) {
      for (const move of ["forward", "left", "right"] as Move[]) {
        const after = moveRobot(robot, move, size, walls);
        if (after === "wall") continue;
        const id = `${after.x},${after.y},${after.d}`;
        if (!seen.has(id)) {
          seen.add(id);
          next.push(after);
        }
      }
    }
    if (!next.length) return null;
    frontier = next;
  }
  return null;
}

/** 3 stars for the fewest moves, 2 for up to two extra, 1 for any other win. */
export function robotStars(steps: number, best: number): number {
  return steps <= best ? 3 : steps <= best + 2 ? 2 : 1;
}

function Stars({ count, label }: { count: number; label?: boolean }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={label ? `${count} of 3 stars` : undefined} role={label ? "img" : undefined}>
      {[0, 1, 2].map((at) => (
        <Star key={at} aria-hidden="true" className={`h-3.5 w-3.5 ${at < count ? "fill-current text-highlight-text" : "text-muted-foreground"}`} />
      ))}
    </span>
  );
}

export function RobotGame({ activity }: { activity: RobotActivity }) {
  const size = activity.size ?? 5;
  const maxSteps = activity.maxSteps ?? 12;
  // Rows per program column: three columns hold every allowed step.
  const [level, setLevel] = useState(0);
  const [program, setProgram] = useState<Move[]>([]);
  const [robot, setRobot] = useState<Robot>(START);
  const [running, setRunning] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [hint, setHint] = useState(false);
  // Best star count per solved level.
  const [solved, setSolved] = useState<Record<number, number>>({});
  useMarkWhen(activity.id, Object.keys(solved).length === activity.levels.length);
  const timer = useRef<number | null>(null);
  const current = activity.levels[level];
  const walls = useMemo(() => current.walls ?? [], [current]);
  const best = useMemo(() => fewestMoves(size, current.goal, walls), [size, current.goal, walls]);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const reset = (nextLevel = level) => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    setLevel(nextLevel);
    setProgram([]);
    setRobot(START);
    setRunning(false);
    setActive(null);
    setOutcome(null);
    setHint(false);
  };

  const add = (move: Move) => {
    if (running || program.length >= maxSteps) return;
    setProgram((previous) => [...previous, move]);
    setRobot(START);
    setActive(null);
    setOutcome(null);
  };

  const run = () => {
    if (running || !program.length) return;
    setRunning(true);
    setOutcome(null);
    const delay = motionPaused() ? 0 : 320;
    let state = START;
    setRobot(state);
    const finish = (result: Outcome) => {
      setRunning(false);
      setActive(null);
      setOutcome(result);
      if (result?.ok) {
        const stars = best === null ? 1 : robotStars(program.length, best);
        setSolved((previous) => ({ ...previous, [level]: Math.max(previous[level] ?? 0, stars) }));
      }
    };
    const step = (index: number) => {
      if (index >= program.length) {
        const won = state.x === current.goal[0] && state.y === current.goal[1];
        finish(
          won
            ? {
                ok: true,
                stars: best === null ? 1 : robotStars(program.length, best),
                text:
                  best !== null && program.length > best
                    ? `You did it in ${program.length} steps! Can you do it in ${best}?`
                    : `You did it in ${program.length} ${program.length === 1 ? "step" : "steps"}, the fewest possible!`,
              }
            : { ok: false, text: "The robot ran every step but did not land on the star. Change one step and try again." },
        );
        return;
      }
      setActive(index);
      const next = moveRobot(state, program[index], size, walls);
      if (next === "wall") {
        finish({ ok: false, text: `Bump! Step ${index + 1} walks into a wall. A computer never guesses, so fix that step.` });
        return;
      }
      state = next;
      setRobot(next);
      timer.current = window.setTimeout(() => step(index + 1), delay);
    };
    timer.current = window.setTimeout(() => step(0), delay);
  };

  return (
    <div className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <Stepper
        index={level}
        count={activity.levels.length}
        noun="Level"
        title={
          <>
            {current.title}
            {solved[level] ? (
              <span className="ml-2 inline-flex align-middle">
                <Stars count={solved[level]} label />
              </span>
            ) : null}
          </>
        }
        onChange={(next) => reset(next)}
        disabled={running}
      />

      {/* From md the board and the moves panel share row 1 and stretch to one height; the caption sits in row 2 under the board. */}
      <div className="grid gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:gap-x-10 md:gap-y-3">
        <div className="flex flex-col items-center gap-3 md:contents">
          <div
            role="img"
            aria-label={`Board: robot at column ${robot.x}, row ${robot.y}, facing ${FACING[robot.d]}. Star at column ${current.goal[0]}, row ${current.goal[1]}.`}
            className="grid w-fit content-center gap-1.5 rounded-2xl border border-border bg-muted p-3 sm:gap-2 sm:p-4 md:col-start-1 md:row-start-1"
            style={{ gridTemplateColumns: `1rem repeat(${size}, auto)` }}
          >
            <span />
            {Array.from({ length: size }, (_, column) => (
              <span key={`c${column}`} className="text-center font-mono text-xs text-muted-foreground">
                {column}
              </span>
            ))}
            {Array.from({ length: size * size }, (_, cell) => {
              const x = cell % size;
              const y = Math.floor(cell / size);
              const here = robot.x === x && robot.y === y;
              const goal = current.goal[0] === x && current.goal[1] === y;
              const wall = walls.some(([wx, wy]) => wx === x && wy === y);
              return (
                <Fragment key={cell}>
                  {x === 0 ? <span className="self-center font-mono text-xs text-muted-foreground">{y}</span> : null}
                  <div
                    className={`relative flex h-11 w-11 items-center justify-center rounded-xl border transition-colors duration-(--motion-quick) ease-crisp sm:h-12 sm:w-12 ${
                      here
                        ? "border-primary bg-primary text-primary-foreground"
                        : goal
                          ? "border-highlight-border bg-highlight-subtle"
                          : wall
                            ? "border-border bg-popover"
                            : "border-border-subtle bg-card"
                    }`}
                  >
                    {here ? (
                      <>
                        <Bot className="h-5 w-5" aria-hidden="true" />
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 flex items-center justify-end transition-transform duration-(--motion-quick) ease-crisp"
                          style={{ transform: `rotate(${robot.d * 90}deg)` }}
                        >
                          <Play className="mr-0.5 h-2.5 w-2.5 fill-current" />
                        </span>
                      </>
                    ) : goal ? (
                      <Star className="h-5 w-5 fill-current text-highlight-text" aria-hidden="true" />
                    ) : wall ? (
                      <BrickWall className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                    ) : null}
                  </div>
                </Fragment>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground md:col-start-1 md:row-start-2">The robot starts top left, facing right.</p>
        </div>

        <div className="space-y-4 rounded-2xl border border-border bg-muted p-4 sm:p-5 md:col-start-2 md:row-start-1">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-primary-text">1. Add moves</p>
            <div className="flex flex-wrap gap-2">
              {(["forward", "left", "right"] as Move[]).map((move) => (
                <button
                  key={move}
                  type="button"
                  disabled={running || program.length >= maxSteps}
                  onClick={() => add(move)}
                  className="press min-h-11 rounded-lg border border-border bg-card px-3 font-mono text-sm text-syn-builtin transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9"
                >
                  {CALL[move]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-primary-text">
                2. Your program ({program.length}/{maxSteps})
              </p>
              <div className="flex gap-1">
                <Button type="button" size="sm" variant="ghost" disabled={running || !program.length} onClick={() => setProgram((previous) => previous.slice(0, -1))}>
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" /> Undo
                </Button>
                <Button type="button" size="sm" variant="ghost" disabled={running || !program.length} onClick={() => reset()}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Clear
                </Button>
              </div>
            </div>
            {/* Three rows, filled top to bottom then across: 1-3, 4-6, 7-9, 10-12 as columns. */}
            <div role="group" aria-label="Your program" className="min-h-24 rounded-xl border border-border bg-popover p-3 font-mono text-code leading-relaxed">
              {program.length ? (
                <ol
                  className="grid grid-flow-col grid-rows-3 gap-x-4 gap-y-0.5"
                  style={{ gridTemplateColumns: `repeat(${Math.ceil(maxSteps / 3)}, minmax(0, 1fr))` }}
                >
                  {program.map((move, index) => (
                    <li
                      key={index}
                      aria-current={active === index ? "step" : undefined}
                      className={`flex min-w-0 gap-2 rounded px-1 ${active === index ? "bg-primary-subtle" : ""}`}
                    >
                      <span className="w-5 shrink-0 text-right text-muted-foreground">{index + 1}</span>
                      <span className="truncate text-syn-builtin">{CALL[move]}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="font-sans text-sm text-muted-foreground">Tap the moves above to write your program.</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
            <Button type="button" onClick={run} disabled={running || !program.length} data-testid="button-robot-run">
              <Play className="h-4 w-4" aria-hidden="true" /> {running ? "Running" : "3. Run it"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setHint((shown) => !shown)} aria-expanded={hint}>
              <Lightbulb className="h-4 w-4" aria-hidden="true" /> {hint ? "Hide hint" : "Hint"}
            </Button>
          </div>
          {hint ? (
            <p className="slide-up rounded-lg border border-highlight-border bg-highlight-subtle p-3 text-sm leading-relaxed text-foreground">{current.hint}</p>
          ) : null}

          <div role="status" aria-live="polite">
            {outcome ? (
              <div
                className={`pop-in flex flex-wrap items-start gap-2 rounded-xl border p-3 text-sm leading-relaxed ${
                  outcome.ok ? "border-success-border bg-success-subtle text-success-text" : "border-danger-border bg-danger-subtle text-danger-text"
                }`}
                data-testid="text-robot-outcome"
              >
                {outcome.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
                <span className="flex-1 font-semibold">
                  {outcome.stars ? (
                    <span className="pop-in mr-2 inline-flex align-middle">
                      <Stars count={outcome.stars} label />
                    </span>
                  ) : null}
                  {outcome.text}
                </span>
                {outcome.ok && level < activity.levels.length - 1 ? (
                  <Button type="button" size="sm" onClick={() => reset(level + 1)}>
                    Next level <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
