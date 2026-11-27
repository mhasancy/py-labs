"use client";

/**
 * "Draw with code": a turtle pen follows a loop. The learner picks a shape or
 * moves the sliders, and both the Python code and the drawing change at once.
 * The drawing is simulated here (Python's turtle opens its own window, which
 * the in-page runner cannot), so the page says so.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CheckCircle2, Circle, RotateCcw, Target } from "lucide-react";
import { Button } from "@/components/ui";
import { highlightPython } from "@/components/python-code";
import { motionPaused } from "@/components/motion/preferences";
import type { TurtleActivity, TurtleShape } from "@/content";
import { useMarkWhen } from "./progress";
import { Stepper } from "../deck";

type Point = [number, number];
const CANVAS = 280;

/** The turtle's path for a shape: heading 0 points right, `right` turns clockwise on screen. */
export function turtlePath(shape: Pick<TurtleShape, "move" | "repeat" | "size" | "turn">): Point[] {
  let x = 0;
  let y = 0;
  let heading = 0;
  const points: Point[] = [[0, 0]];
  const forward = (distance: number) => {
    x += distance * Math.cos((heading * Math.PI) / 180);
    y += distance * Math.sin((heading * Math.PI) / 180);
    points.push([x, y]);
  };
  for (let i = 0; i < shape.repeat; i += 1) {
    if (shape.move === "forward") {
      forward(shape.size);
      heading += shape.turn;
    } else if (shape.move === "square") {
      for (let side = 0; side < 4; side += 1) {
        forward(shape.size);
        heading += 90;
      }
      heading += shape.turn;
    } else {
      // turtle.circle(r) walks a full circle turning left; 36 short steps draw it smoothly.
      const step = (2 * Math.PI * shape.size) / 36;
      for (let part = 0; part < 36; part += 1) {
        forward(step);
        heading -= 10;
      }
      heading -= shape.turn;
    }
  }
  return points;
}

/** The Python that draws a shape. */
export function turtleCode(shape: Pick<TurtleShape, "move" | "repeat" | "size" | "turn">): string {
  const head = `import turtle\nt = turtle.Turtle()\n\nfor i in range(${shape.repeat}):\n`;
  if (shape.move === "forward") return `${head}    t.forward(${shape.size})\n    t.right(${shape.turn})`;
  if (shape.move === "circle") return `${head}    t.circle(${shape.size})\n    t.left(${shape.turn})`;
  return `${head}    for side in range(4):\n        t.forward(${shape.size})\n        t.right(90)\n    t.right(${shape.turn})`;
}

/** Scales a path to fit the canvas with a margin, centred. */
function fit(points: Point[]): Point[] {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const span = Math.max(maxX - minX, maxY - minY, 1);
  const scale = (CANVAS - 64) / span;
  const offsetX = (CANVAS - (maxX - minX) * scale) / 2;
  const offsetY = (CANVAS - (maxY - minY) * scale) / 2;
  return points.map(([x, y]) => [offsetX + (x - minX) * scale, offsetY + (y - minY) * scale]);
}

function Slider({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  const id = useId();
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <label htmlFor={id} className="font-semibold text-foreground">
          {label}
        </label>
        <span className="min-w-8 text-right font-mono tabular-nums text-syn-number">{value}</span>
      </div>
      <input id={id} type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-full accent-primary" />
    </div>
  );
}

export function TurtleDraw({ activity }: { activity: TurtleActivity }) {
  const [shape, setShape] = useState<TurtleShape>(activity.shapes[0]);
  const [preset, setPreset] = useState(0);
  const [replay, setReplay] = useState(0);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const points = useMemo(() => fit(turtlePath(shape)), [shape]);
  const code = turtleCode(shape);
  // A challenge stays ticked once met, even after the sliders move on.
  const [achieved, setAchieved] = useState<ReadonlySet<number>>(() => new Set());
  useEffect(() => {
    const met = (activity.challenges ?? []).flatMap((challenge, index) =>
      challenge.move === shape.move && challenge.repeat === shape.repeat && challenge.turn === shape.turn ? [index] : [],
    );
    if (met.some((index) => !achieved.has(index))) setAchieved((previous) => new Set([...previous, ...met]));
  }, [shape, activity.challenges, achieved]);
  useMarkWhen(activity.id, achieved.size > 0);

  useEffect(() => {
    const node = canvas.current;
    const context = node?.getContext("2d");
    if (!node || !context) return;
    const palette = getComputedStyle(document.documentElement);
    const ink = palette.getPropertyValue("--primary").trim();
    const dots = palette.getPropertyValue("--border").trim();
    const total = points.length - 1;
    const duration = motionPaused() ? 0 : Math.min(2200, 280 * Math.min(total, 6) + total * 4);
    let frame = 0;
    let started: number | null = null;
    const draw = (now: number) => {
      if (started === null) started = now;
      const progress = duration === 0 ? 1 : Math.min(1, (now - started) / duration);
      const reached = progress * total;
      context.clearRect(0, 0, CANVAS, CANVAS);
      context.fillStyle = dots;
      // Centred dot grid: 10..270 sits evenly inside the 280px canvas.
      for (let gx = 10; gx < CANVAS; gx += 30) for (let gy = 10; gy < CANVAS; gy += 30) context.fillRect(gx - 1, gy - 1, 2, 2);
      context.strokeStyle = ink;
      context.lineWidth = 3;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.beginPath();
      context.moveTo(points[0][0], points[0][1]);
      const whole = Math.floor(reached);
      for (let i = 1; i <= whole; i += 1) context.lineTo(points[i][0], points[i][1]);
      let tip = points[whole];
      if (whole < total) {
        const next = points[whole + 1];
        const part = reached - whole;
        tip = [tip[0] + (next[0] - tip[0]) * part, tip[1] + (next[1] - tip[1]) * part];
        context.lineTo(tip[0], tip[1]);
      }
      context.stroke();
      context.fillStyle = ink;
      context.beginPath();
      context.arc(tip[0], tip[1], 5, 0, Math.PI * 2);
      context.fill();
      if (progress < 1) frame = window.requestAnimationFrame(draw);
    };
    frame = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(frame);
  }, [points, replay]);

  const update = (change: Partial<TurtleShape>) => setShape((previous) => ({ ...previous, ...change }));

  return (
    <div className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <Stepper
        index={preset}
        count={activity.shapes.length}
        noun="Shape"
        title={activity.shapes[preset]?.label}
        onChange={(index) => {
          setPreset(index);
          setShape(activity.shapes[index]);
        }}
      />
      <div className="grid items-start gap-5 md:grid-cols-[auto_minmax(0,1fr)] md:gap-x-8">
        {/* Picture on the left; the numbers and the code they write sit beside it. */}
        <div className="mx-auto w-full max-w-72 space-y-3 md:mx-0 md:w-72">
          <div className="rounded-2xl border border-border bg-muted p-2">
            <canvas
              ref={canvas}
              width={CANVAS}
              height={CANVAS}
              role="img"
              aria-label={`The turtle's drawing: repeat ${shape.repeat} times, size ${shape.size}, turn ${shape.turn} degrees.`}
              className="block aspect-square w-full rounded-xl border border-border-subtle bg-card"
            />
          </div>
          {/* Outside the picture, so it never covers the drawing. */}
          <Button type="button" size="sm" variant="outline" onClick={() => setReplay((count) => count + 1)} className="w-full">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Draw again
          </Button>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Real Python opens the turtle in its own window, so here the drawing is a preview of what the code does.
          </p>
        </div>

        {/* Sliders and code side by side on wide screens, so the whole activity fits one 1366x768 view. */}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
          <div className="space-y-3 rounded-xl border border-border bg-muted p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-primary-text">Change the numbers</p>
            <Slider label="Repeat (range)" value={shape.repeat} min={1} max={36} onChange={(repeat) => update({ repeat })} />
            <Slider label={shape.move === "circle" ? "Circle size" : "Line length"} value={shape.size} min={10} max={160} onChange={(size) => update({ size })} />
            <Slider label="Turn (degrees)" value={shape.turn} min={0} max={180} onChange={(turn) => update({ turn })} />
          </div>
          <pre role="region" aria-label="Turtle code" tabIndex={0} className="cm-s-PyLabs h-full overflow-x-auto rounded-xl border border-border bg-muted p-4 font-mono text-code leading-relaxed text-syn-fg">
            {highlightPython(code)}
          </pre>
          {activity.challenges?.length ? (
            <div className="space-y-2 rounded-xl border border-highlight-border bg-highlight-subtle p-4 lg:col-span-2">
              <p className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-highlight-text">
                <span className="flex items-center gap-2">
                  <Target className="h-3.5 w-3.5" aria-hidden="true" /> Challenges
                </span>
                <span aria-live="polite">
                  {achieved.size} of {activity.challenges.length}
                </span>
              </p>
              <ul className="space-y-1.5">
                {activity.challenges.map((challenge, index) => (
                  <li key={challenge.text} className="flex items-start gap-2 text-sm text-foreground">
                    {achieved.has(index) ? (
                      <CheckCircle2 className="pop-in mt-0.5 h-4 w-4 shrink-0 text-success-text" aria-label="Done" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    )}
                    <span className={achieved.has(index) ? "font-semibold text-success-text" : ""}>{challenge.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
