"use client";

/**
 * Diagram activity (WI-6): boxes and arrows drawn as inline SVG from lesson
 * data, in the design tokens only, so it follows both themes. Back and Next
 * (or the arrow keys) light up the boxes and arrows each step talks about.
 * The SVG carries the authored text alternative, and "Read as text" shows it
 * with every arrow written out. Nothing here is scored or saved.
 */
import { useId, useState, type KeyboardEvent } from "react";
import { ArrowLeft, RotateCcw, StepForward } from "lucide-react";
import type { DiagramActivity, DiagramArrow, DiagramBox } from "@/content";
import { Button, Progress } from "@/components/ui";
import { BlockLabel } from "../section";
import { inlineCode } from "../text";
import { useMarkWhen } from "./progress";

/** Grid cell and box sizes in SVG units; two columns fit a 390px phone at full size. */
export const CELL_W = 172;
export const CELL_H = 88;
export const BOX_W = 156;
export const BOX_H = 48;
const DIAMOND_H = 64;
/** Caps the drawing near its natural size, so text stays about 14px on a wide screen. */
const WIDTH_CLASS: Record<number, string> = { 1: "max-w-3xs", 2: "max-w-sm", 3: "max-w-lg" };
const LANE = 7;
const HEAD = 9;

type Point = { x: number; y: number };
export type PlacedBox = DiagramBox & { cx: number; cy: number; w: number; h: number };
export type PlacedArrow = DiagramArrow & { key: string; points: Point[]; head: Point[]; labelAt: Point };

const center = (box: DiagramBox): Point => ({ x: box.col * CELL_W + CELL_W / 2, y: box.row * CELL_H + CELL_H / 2 });

/** Where the line from a box's centre towards `toward` leaves the box's edge. */
function edgePoint(box: PlacedBox, toward: Point): Point {
  const dx = toward.x - box.cx;
  const dy = toward.y - box.cy;
  const hw = box.w / 2;
  const hh = box.h / 2;
  if (dx === 0 && dy === 0) return { x: box.cx, y: box.cy };
  const t = box.shape === "decision" ? 1 / (Math.abs(dx) / hw + Math.abs(dy) / hh) : Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: box.cx + dx * t, y: box.cy + dy * t };
}

/** A triangle pointing from `from` to the tip `to`. */
function arrowHead(from: Point, to: Point): Point[] {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const ux = (to.x - from.x) / length;
  const uy = (to.y - from.y) / length;
  const back = { x: to.x - ux * HEAD, y: to.y - uy * HEAD };
  return [to, { x: back.x - uy * (HEAD / 2), y: back.y + ux * (HEAD / 2) }, { x: back.x + uy * (HEAD / 2), y: back.y - ux * (HEAD / 2) }];
}

/** Box positions and arrow paths, in SVG units. Pure, so tests can check the geometry. */
export function diagramLayout(activity: Pick<DiagramActivity, "boxes" | "arrows">) {
  const boxes: PlacedBox[] = activity.boxes.map((box) => ({ ...box, ...cxcy(center(box)), w: BOX_W, h: box.shape === "decision" ? DIAMOND_H : BOX_H }));
  const byId = new Map(boxes.map((box) => [box.id, box]));
  const lastRow = Math.max(...boxes.map((box) => box.row));
  const arrows: PlacedArrow[] = activity.arrows.map((arrow) => {
    const from = byId.get(arrow.from)!;
    const to = byId.get(arrow.to)!;
    let points: Point[];
    let labelAt: Point;
    if (arrow.side) {
      // Out of the side of one box, along a lane beside the boxes, into the side of the other.
      const sign = arrow.side === "right" ? 1 : -1;
      const startX = from.cx + (sign * from.w) / 2;
      const endX = to.cx + (sign * to.w) / 2;
      const laneX = sign > 0 ? Math.max(startX, endX) + LANE : Math.min(startX, endX) - LANE;
      points = [
        { x: startX, y: from.cy },
        { x: laneX, y: from.cy },
        { x: laneX, y: to.cy },
        { x: endX + sign * 2, y: to.cy },
      ];
      labelAt = { x: laneX - sign * 4, y: (from.cy + to.cy) / 2 };
    } else {
      const start = edgePoint(from, { x: to.cx, y: to.cy });
      const tip = edgePoint(to, { x: from.cx, y: from.cy });
      const length = Math.hypot(tip.x - start.x, tip.y - start.y) || 1;
      // Stop just short of the box so the head does not touch its outline.
      const end = { x: tip.x - ((tip.x - start.x) / length) * 2, y: tip.y - ((tip.y - start.y) / length) * 2 };
      points = [start, end];
      labelAt = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
      if (from.row === to.row) {
        // The gap between two boxes in a row is too narrow for text, so the label sits just under it (over it on the last row).
        labelAt = { x: labelAt.x, y: from.cy + (from.row === lastRow ? -1 : 1) * (BOX_H / 2 + 10) };
      }
    }
    const last = points.at(-1)!;
    return { ...arrow, key: `${arrow.from}>${arrow.to}`, points, head: arrowHead(points.at(-2)!, last), labelAt };
  });
  const width = (Math.max(...boxes.map((box) => box.col)) + 1) * CELL_W;
  const height = (lastRow + 1) * CELL_H;
  return { boxes, arrows, width, height };
}

function cxcy(point: Point) {
  return { cx: point.x, cy: point.y };
}

const pointList = (points: Point[]) => points.map((point) => `${point.x},${point.y}`).join(" ");

function BoxShape({ box, lit }: { box: PlacedBox; lit: boolean }) {
  const paint = lit ? "fill-primary-subtle stroke-primary" : "fill-card stroke-border";
  const { cx, cy, w, h } = box;
  if (box.shape === "decision") {
    return <polygon points={pointList([{ x: cx, y: cy - h / 2 }, { x: cx + w / 2, y: cy }, { x: cx, y: cy + h / 2 }, { x: cx - w / 2, y: cy }])} className={paint} strokeWidth={lit ? 2.5 : 1.5} />;
  }
  return (
    <rect
      x={cx - w / 2}
      y={cy - h / 2}
      width={w}
      height={h}
      rx={box.shape === "pill" ? h / 2 : 8}
      className={paint}
      strokeWidth={lit ? 2.5 : 1.5}
      strokeDasharray={box.shape === "value" ? "5 4" : undefined}
    />
  );
}

/** The boxes and arrows as plain sentences, for "Read as text". */
export function diagramSentences(activity: Pick<DiagramActivity, "boxes" | "arrows">): string[] {
  const label = new Map(activity.boxes.map((box) => [box.id, box.label]));
  return activity.arrows.map((arrow) => `${label.get(arrow.from)} leads to ${label.get(arrow.to)}${arrow.label ? ` (${arrow.label})` : ""}.`);
}

export function DiagramStepper({ activity }: { activity: DiagramActivity }) {
  const [step, setStep] = useState(-1);
  const titleId = useId();
  const descId = useId();
  const { boxes, arrows, width, height } = diagramLayout(activity);
  const current = step >= 0 ? activity.steps[step] : null;
  const lit = new Set(current?.focus ?? []);
  const last = activity.steps.length - 1;
  useMarkWhen(activity.id, step === last);

  const move = (to: number) => setStep(Math.max(-1, Math.min(last, to)));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      move(step + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(step - 1);
    }
  };

  return (
    <div className="space-y-4 rounded-lg border border-border p-panel" role="group" aria-label={`${activity.title}, diagram`} onKeyDown={onKeyDown} data-testid={`diagram-${activity.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-foreground tabular-nums" data-testid="text-diagram-step">
          {step < 0 ? "The whole picture" : `Step ${step + 1} of ${activity.steps.length}`}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => setStep(-1)} disabled={step < 0}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restart
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => move(step - 1)} disabled={step < 0} data-testid="button-diagram-back">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back
          </Button>
          <Button type="button" size="sm" onClick={() => move(step + 1)} disabled={step === last} data-testid="button-diagram-next">
            <StepForward className="h-3.5 w-3.5" aria-hidden="true" /> Next
          </Button>
        </div>
      </div>
      <Progress value={((step + 1) / activity.steps.length) * 100} label="Diagram steps" />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-labelledby={`${titleId} ${descId}`}
          className={`mx-auto block h-auto w-full ${WIDTH_CLASS[width / CELL_W] ?? "max-w-lg"}`}
        >
          <title id={titleId}>{activity.title}</title>
          <desc id={descId}>{activity.alt}</desc>
          {arrows.map((arrow) => {
            const on = lit.has(arrow.key);
            return (
              <g key={arrow.key} data-lit={on || undefined}>
                <polyline points={pointList(arrow.points)} fill="none" className={on ? "stroke-primary" : "stroke-muted-foreground"} strokeWidth={on ? 2.5 : 1.5} strokeLinejoin="round" />
                <polygon points={pointList(arrow.head)} className={on ? "fill-primary" : "fill-muted-foreground"} />
                {arrow.label ? (
                  <text
                    x={arrow.labelAt.x}
                    y={arrow.labelAt.y}
                    textAnchor={arrow.side === "right" ? "end" : arrow.side === "left" ? "start" : "middle"}
                    dominantBaseline="middle"
                    paintOrder="stroke"
                    strokeWidth={5}
                    strokeLinejoin="round"
                    className={`stroke-background text-sm font-semibold ${on ? "fill-primary-text" : "fill-muted-foreground"}`}
                  >
                    {arrow.label}
                  </text>
                ) : null}
              </g>
            );
          })}
          {boxes.map((box) => {
            const on = lit.has(box.id);
            return (
              <g key={box.id} data-lit={on || undefined}>
                <BoxShape box={box} lit={on} />
                <text x={box.cx} y={box.cy} textAnchor="middle" dominantBaseline="central" className={`fill-foreground text-sm ${box.code ? "font-mono" : "font-semibold"}`}>
                  {box.label}
                </text>
              </g>
            );
          })}
        </svg>
        <div role="status" aria-live="polite" className="min-h-20 rounded-md border border-highlight-border bg-highlight-subtle p-4">
          <BlockLabel tone="highlight">{step < 0 ? "Start here" : "What happens"}</BlockLabel>
          <p key={step} className="pop-in mt-1.5 text-base text-foreground">
            {current ? inlineCode(current.note) : "Read the whole picture first, then press Next to go through it one step at a time."}
          </p>
        </div>
      </div>
      <details className="text-sm text-muted-foreground">
        <summary className="tap cursor-pointer font-medium text-foreground">Read as text</summary>
        <div className="mt-2 space-y-2">
          <p className="text-base text-foreground">{activity.alt}</p>
          <ul className="list-disc space-y-1 pl-4">
            {diagramSentences(activity).map((sentence) => (
              <li key={sentence}>{sentence}</li>
            ))}
          </ul>
        </div>
      </details>
    </div>
  );
}
