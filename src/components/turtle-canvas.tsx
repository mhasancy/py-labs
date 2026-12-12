/**
 * The drawing of a Playground run that used turtle (see lib/turtle.ts). The
 * canvas keeps turtle's own look, a white page with black ink by default,
 * whatever the site theme, because the program chose those colours. y points
 * up, as in turtle, and the view fits the whole drawing.
 */
import type { TurtleDrawing } from "@/lib/turtle";

const MIN_HALF = 110;
const PAD = 20;

export function turtleBounds(drawing: TurtleDrawing): { x: number; y: number; width: number; height: number } {
  let [minX, maxX, minY, maxY] = [-MIN_HALF, MIN_HALF, -MIN_HALF, MIN_HALF];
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
  // In SVG y points down, so the top of the view is -maxY.
  return { x: minX - PAD, y: -maxY - PAD, width: maxX - minX + 2 * PAD, height: maxY - minY + 2 * PAD };
}

const path = (points: [number, number][]) => points.map(([x, y]) => `${x},${-y}`).join(" ");

export function TurtleCanvas({ drawing }: { drawing: TurtleDrawing }) {
  const box = turtleBounds(drawing);
  const arrow = Math.max(box.width, box.height) / 40;
  const lines = drawing.shapes.filter((shape) => shape.kind === "line").length;
  return (
    <figure className="m-0 shrink-0 px-4 pt-2 pb-3" data-testid="turtle-drawing">
      <svg
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
        role="img"
        aria-label={`Turtle drawing with ${lines} ${lines === 1 ? "line" : "lines"}`}
        className="block h-auto max-h-96 w-full rounded-md border border-border"
      >
        <rect x={box.x} y={box.y} width={box.width} height={box.height} fill={drawing.background} />
        {drawing.shapes.map((shape, index) => {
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
        {drawing.turtles.map(([x, y, heading], index) => (
          <polygon key={`turtle-${index}`} points="1,0 -0.6,0.5 -0.6,-0.5" fill="black" stroke="white" strokeWidth={0.08}
            transform={`translate(${x} ${-y}) rotate(${-heading}) scale(${arrow})`} data-testid="turtle-pointer" />
        ))}
      </svg>
      <figcaption className="pt-1 text-xs text-muted-foreground">
        Turtle drawing, shown all at once.
        {drawing.capped ? " This drawing is long, so only its first 3,000 points are shown." : null}
      </figcaption>
    </figure>
  );
}
