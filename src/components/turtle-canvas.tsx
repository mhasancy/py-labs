"use client";

/**
 * The drawing of a Playground run that used turtle (see lib/turtle.ts). The
 * canvas keeps turtle's own look, a white page with black ink by default,
 * whatever the site theme, because the program chose those colours. y points
 * up, as in turtle, and the view is centred on the drawing.
 *
 * After a run the turtle draws its path line by line, the way turtle does on a
 * computer. Paused motion (reduced motion, or "Pause motion" in the footer)
 * shows the finished drawing at once.
 */
import { useEffect, useMemo, useState } from "react";
import { useMotionPaused } from "@/components/motion/preferences";
import type { TurtleDrawing, TurtleShape } from "@/lib/turtle";

const MIN_HALF = 110;
const PAD = 20;
/** Drawing speed in turtle units a second, and the shortest and longest animation. */
const SPEED = 320;
const MIN_MS = 900;
const MAX_MS = 6000;

type Point = [number, number];

export function turtleBounds(drawing: TurtleDrawing): { x: number; y: number; width: number; height: number } {
  let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
  const take = (x: number, y: number, reach = 0) => {
    minX = Math.min(minX, x - reach);
    maxX = Math.max(maxX, x + reach);
    minY = Math.min(minY, y - reach);
    maxY = Math.max(maxY, y + reach);
  };
  for (const shape of drawing.shapes) {
    if (shape.kind === "line" || shape.kind === "fill") for (const [x, y] of shape.points) take(x, y);
    else if (shape.kind === "dot") take(shape.x, shape.y, shape.size / 2);
    else take(shape.x, shape.y, shape.size);
  }
  for (const [x, y] of drawing.turtles) take(x, y);
  if (minX === Infinity) [minX, maxX, minY, maxY] = [0, 0, 0, 0];
  // Centre the view on the drawing, at least MIN_HALF each way, so a drawing
  // that starts at the origin and goes one way still sits in the middle.
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const halfX = Math.max((maxX - minX) / 2, MIN_HALF);
  const halfY = Math.max((maxY - minY) / 2, MIN_HALF);
  // In SVG y points down, so the top of the view is -(cy + halfY).
  return { x: cx - halfX - PAD, y: -(cy + halfY) - PAD, width: 2 * (halfX + PAD), height: 2 * (halfY + PAD) };
}

const path = (points: Point[]) => points.map(([x, y]) => `${x},${-y}`).join(" ");
const distance = ([ax, ay]: Point, [bx, by]: Point) => Math.hypot(bx - ax, by - ay);

/** Where each shape starts on the drawing's timeline, in turtle units of line drawn. */
export function turtleTimeline(shapes: TurtleShape[]): { starts: number[]; total: number } {
  const starts: number[] = [];
  let total = 0;
  for (const shape of shapes) {
    starts.push(total);
    if (shape.kind === "line") for (let i = 1; i < shape.points.length; i++) total += distance(shape.points[i - 1], shape.points[i]);
  }
  return { starts, total };
}

/** The part of a line drawn after `length` units, and the heading of the segment being drawn. */
export function partialLine(points: Point[], length: number): { points: Point[]; heading: number } {
  const drawn: Point[] = [points[0]];
  let left = length;
  let heading = 0;
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1];
    const to = points[i];
    const step = distance(from, to);
    heading = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
    if (left >= step) {
      drawn.push(to);
      left -= step;
      continue;
    }
    const share = step === 0 ? 0 : left / step;
    drawn.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]);
    break;
  }
  return { points: drawn, heading };
}

/** The shapes as far as `progress` along the timeline, and where the turtle is. */
function framed(drawing: TurtleDrawing, starts: number[], progress: number) {
  if (progress === Infinity) return { shapes: drawing.shapes, turtles: drawing.turtles };
  const shapes: TurtleShape[] = [];
  let tip: [number, number, number] | null = null;
  drawing.shapes.forEach((shape, index) => {
    if (starts[index] > progress) return;
    if (shape.kind !== "line") {
      shapes.push(shape);
      return;
    }
    const part = partialLine(shape.points, progress - starts[index]);
    const end = part.points[part.points.length - 1];
    tip = [end[0], end[1], part.heading];
    if (part.points.length > 1) shapes.push({ ...shape, points: part.points });
  });
  return { shapes, turtles: tip ? [tip] : drawing.turtles.slice(0, 1) };
}

export function TurtleCanvas({ drawing }: { drawing: TurtleDrawing }) {
  const box = turtleBounds(drawing);
  const arrow = Math.max(box.width, box.height) / 40;
  const lines = drawing.shapes.filter((shape) => shape.kind === "line").length;
  const { starts, total } = useMemo(() => turtleTimeline(drawing.shapes), [drawing]);
  const paused = useMotionPaused();
  const [progress, setProgress] = useState(Infinity);
  const [replay, setReplay] = useState(0);

  useEffect(() => {
    if (paused || total === 0) {
      setProgress(Infinity);
      return;
    }
    const duration = Math.min(MAX_MS, Math.max(MIN_MS, (total / SPEED) * 1000));
    let frame = 0;
    let begin: number | null = null;
    const tick = (now: number) => {
      begin ??= now;
      const share = Math.min(1, (now - begin) / duration);
      setProgress(share >= 1 ? Infinity : share * total);
      if (share < 1) frame = requestAnimationFrame(tick);
    };
    setProgress(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [drawing, paused, total, replay]);

  const drawingNow = progress !== Infinity;
  const view = framed(drawing, starts, progress);

  return (
    <figure className="m-0 shrink-0 px-4 pt-2 pb-3" data-testid="turtle-drawing">
      <svg
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
        role="img"
        aria-label={`Turtle drawing with ${lines} ${lines === 1 ? "line" : "lines"}`}
        className="block h-auto max-h-96 w-full rounded-md border border-border"
      >
        <rect x={box.x} y={box.y} width={box.width} height={box.height} fill={drawing.background} />
        {view.shapes.map((shape, index) => {
          if (shape.kind === "line") {
            return (
              <polyline key={index} points={path(shape.points)} fill="none" stroke={shape.color} strokeWidth={shape.width}
                strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            );
          }
          if (shape.kind === "fill") return <polygon key={index} points={path(shape.points)} fill={shape.color} stroke="none" />;
          if (shape.kind === "dot") return <circle key={index} cx={shape.x} cy={-shape.y} r={shape.size / 2} fill={shape.color} />;
          return (
            <text key={index} x={shape.x} y={-shape.y} fill={shape.color} fontSize={shape.size} textAnchor={shape.align}>
              {shape.text}
            </text>
          );
        })}
        {view.turtles.map(([x, y, heading], index) => (
          <polygon key={`turtle-${index}`} points="1,0 -0.6,0.5 -0.6,-0.5" fill="black" stroke="white" strokeWidth={0.08}
            transform={`translate(${x} ${-y}) rotate(${-heading}) scale(${arrow})`} data-testid="turtle-pointer" />
        ))}
      </svg>
      <figcaption className="flex flex-wrap items-center gap-x-3 pt-1 text-xs text-muted-foreground">
        <span>{drawingNow ? "The turtle is drawing…" : "Turtle drawing."}</span>
        {!paused && total > 0 && !drawingNow ? (
          <button type="button" className="text-link font-semibold text-primary-text" onClick={() => setReplay((count) => count + 1)} data-testid="turtle-replay">
            Draw it again
          </button>
        ) : null}
        {drawing.capped ? <span>This drawing is long, so only its first 3,000 points are shown.</span> : null}
      </figcaption>
    </figure>
  );
}
