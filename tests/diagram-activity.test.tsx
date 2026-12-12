// @vitest-environment jsdom
/**
 * Diagram activity (WI-6): the validator, the pure layout and the stepper.
 * Every authored diagram is checked for overlaps, since a label on top of a
 * box or a line through the wrong box would make the picture lie.
 */
import { readdirSync, readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DiagramActivity } from "@/content";

vi.mock("server-only", () => ({}));

const { checkedActivities, DIAGRAM_LIMITS } = await import("../script/content/activities.mjs");
const { diagramLayout, diagramSentences, DiagramStepper, BOX_W, CELL_W } = await import("@/components/lesson/activities/diagram");

const authored: { lesson: string; diagram: DiagramActivity }[] = readdirSync("content/lessons")
  .filter((name) => name.endsWith(".json"))
  .flatMap((name) => {
    const data = JSON.parse(readFileSync(`content/lessons/${name}`, "utf8"));
    const activities: { type: string }[] = (data.enriched_content ?? data).activities ?? [];
    return activities.filter((activity) => activity.type === "diagram").map((diagram) => ({ lesson: name.replace(/\.json$/, ""), diagram: diagram as DiagramActivity }));
  });

const small: DiagramActivity = {
  type: "diagram",
  id: "picture-it",
  nav: "Picture it",
  title: "A tiny diagram",
  alt: "One box leads to another box, and that is the whole of this test picture.",
  boxes: [
    { id: "a", label: "x = 1", col: 0, row: 0, code: true },
    { id: "b", label: "Yes?", col: 0, row: 1, shape: "decision" },
    { id: "c", label: "Done", col: 1, row: 1, shape: "pill" },
  ],
  arrows: [
    { from: "a", to: "b" },
    { from: "b", to: "c", label: "No" },
    { from: "b", to: "a", side: "left" },
  ],
  steps: [
    { note: "First `x` is set.", focus: ["a"] },
    { note: "Then the question.", focus: ["a>b", "b"] },
    { note: "Then it ends.", focus: ["b>c", "c"] },
  ],
};

type Rect = { x0: number; y0: number; x1: number; y1: number };
const boxRect = (box: { cx: number; cy: number; w: number; h: number }): Rect => ({ x0: box.cx - box.w / 2, y0: box.cy - box.h / 2, x1: box.cx + box.w / 2, y1: box.cy + box.h / 2 });
const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
/** A generous estimate of 14px semibold text: 8.5 units a character, 16 tall. */
const labelRect = (at: { x: number; y: number }, text: string, anchor: "start" | "middle" | "end"): Rect => {
  const width = text.length * 8.5;
  const x0 = anchor === "middle" ? at.x - width / 2 : anchor === "start" ? at.x : at.x - width;
  return { x0, y0: at.y - 8, x1: x0 + width, y1: at.y + 8 };
};
type Placed = { cx: number; cy: number; w: number; h: number; shape?: string };
/** Is the point inside the box's drawn shape (a diamond for a decision), by more than a pixel? */
const inside = (box: Placed, x: number, y: number) =>
  box.shape === "decision" ? Math.abs(x - box.cx) / (box.w / 2 - 1) + Math.abs(y - box.cy) / (box.h / 2 - 1) < 1 : Math.abs(x - box.cx) < box.w / 2 - 1 && Math.abs(y - box.cy) < box.h / 2 - 1;
/** Does the label's rectangle touch the box's drawn shape? Sampled on a grid, which is plenty at this size. */
function labelOnBox(r: Rect, box: Placed): boolean {
  if (box.shape !== "decision") return overlaps(r, boxRect(box));
  for (let i = 0; i <= 20; i++) for (let j = 0; j <= 4; j++) if (inside(box, r.x0 + ((r.x1 - r.x0) * i) / 20, r.y0 + ((r.y1 - r.y0) * j) / 4)) return true;
  return false;
}
/** Does the segment p-q enter the box's drawn shape (touching its edge does not count)? */
function segmentHits(p: { x: number; y: number }, q: { x: number; y: number }, box: Placed): boolean {
  for (let i = 0; i <= 200; i++) if (inside(box, p.x + ((q.x - p.x) * i) / 200, p.y + ((q.y - p.y) * i) / 200)) return true;
  return false;
}

describe("diagram validator", () => {
  it("accepts a well formed diagram and every authored one", () => {
    expect(checkedActivities([small], "x")).toBeTruthy();
    expect(authored.length).toBeGreaterThanOrEqual(12);
    for (const { lesson, diagram } of authored) expect(checkedActivities([diagram], lesson), lesson).toBeTruthy();
  });

  it("refuses diagrams that would draw wrongly or say too little", () => {
    const bad = (change: Partial<DiagramActivity>) => () => checkedActivities([{ ...small, ...change }], "x");
    expect(bad({ alt: "Too short." })).toThrow(/alt/);
    expect(bad({ boxes: [small.boxes[0]] })).toThrow(/2 to 12 boxes/);
    expect(bad({ boxes: [...small.boxes, { id: "d", label: "Clash", col: 0, row: 0 }] })).toThrow(/shares/);
    expect(bad({ boxes: [...small.boxes, { id: "d", label: "Far", col: DIAGRAM_LIMITS.cols, row: 0 }] })).toThrow(/col/);
    expect(bad({ boxes: [...small.boxes, { id: "d", label: "x".repeat(DIAGRAM_LIMITS.label + 1), col: 1, row: 0 }] })).toThrow(/label/);
    expect(bad({ boxes: [...small.boxes, { id: "d", label: "Odd", col: 1, row: 0, shape: "star" as never }] })).toThrow(/shape/);
    expect(bad({ arrows: [{ from: "a", to: "nope" }] })).toThrow(/arrow/);
    expect(bad({ arrows: [{ from: "a", to: "a" }] })).toThrow(/arrow/);
    expect(bad({ arrows: [small.arrows[0], small.arrows[0]] })).toThrow(/repeat/);
    expect(bad({ arrows: [{ from: "a", to: "b", label: "x".repeat(DIAGRAM_LIMITS.arrowLabel + 1) }] })).toThrow(/label/);
    expect(bad({ steps: [] })).toThrow(/steps/);
    expect(bad({ steps: [{ note: "n", focus: ["nope"] }] })).toThrow(/focus/);
    expect(bad({ steps: [{ note: "n", focus: ["a>c"] }] })).toThrow(/focus/);
  });
});

describe("diagram layout", () => {
  it("places boxes on the grid and ends arrows at box edges with a head", () => {
    const { boxes, arrows, width, height } = diagramLayout(small);
    expect(width).toBe(2 * CELL_W);
    expect(height).toBeGreaterThan(0);
    expect(boxes.find((box) => box.id === "a")).toMatchObject({ cx: CELL_W / 2, w: BOX_W });
    const down = arrows.find((arrow) => arrow.key === "a>b")!;
    expect(down.points).toHaveLength(2);
    expect(down.points[0].y).toBeCloseTo(boxes[0].cy + boxes[0].h / 2);
    expect(down.head[0]).toEqual(down.points[1]);
    const back = arrows.find((arrow) => arrow.key === "b>a")!;
    expect(back.points).toHaveLength(4);
    expect(Math.min(...back.points.map((point) => point.x))).toBeGreaterThanOrEqual(0);
  });

  it("keeps every authored diagram inside its frame, with no label on a box or a line and no line through a box", () => {
    for (const { lesson, diagram } of authored) {
      const { boxes, arrows, width, height } = diagramLayout(diagram);
      const frame = { x0: 0, y0: 0, x1: width, y1: height };
      for (const box of boxes) {
        const rect = boxRect(box);
        expect(rect.x0 >= frame.x0 && rect.x1 <= frame.x1 && rect.y0 >= frame.y0 && rect.y1 <= frame.y1, `${lesson} ${box.id} in frame`).toBe(true);
        expect(box.label.length * 8.5, `${lesson} ${box.id} label fits`).toBeLessThanOrEqual(box.w - 4);
      }
      const labels: Rect[] = [];
      for (const arrow of arrows) {
        for (const point of arrow.points) expect(point.x >= 0 && point.x <= width && point.y >= 0 && point.y <= height, `${lesson} ${arrow.key} in frame`).toBe(true);
        for (const box of boxes) {
          if (box.id === arrow.from || box.id === arrow.to) continue;
          for (let i = 1; i < arrow.points.length; i++) expect(segmentHits(arrow.points[i - 1], arrow.points[i], box), `${lesson} ${arrow.key} crosses ${box.id}`).toBe(false);
        }
        if (!arrow.label) continue;
        const rect = labelRect(arrow.labelAt, arrow.label, arrow.side === "right" ? "end" : arrow.side === "left" ? "start" : "middle");
        for (const box of boxes) expect(labelOnBox(rect, box), `${lesson} label "${arrow.label}" on ${box.id}`).toBe(false);
        for (const other of labels) expect(overlaps(rect, other), `${lesson} label "${arrow.label}" on another label`).toBe(false);
        const asBox: Placed = { cx: (rect.x0 + rect.x1) / 2, cy: arrow.labelAt.y, w: rect.x1 - rect.x0, h: 16 };
        for (const line of arrows) {
          if (line === arrow) continue;
          for (let i = 1; i < line.points.length; i++) expect(segmentHits(line.points[i - 1], line.points[i], asBox), `${lesson} label "${arrow.label}" on ${line.key}`).toBe(false);
        }
        labels.push(rect);
      }
    }
  });

  it("writes every arrow as a sentence for the text view", () => {
    expect(diagramSentences(small)).toEqual(["x = 1 leads to Yes?.", "Yes? leads to Done (No).", "Yes? leads to x = 1."]);
  });
});

describe("diagram stepper", () => {
  it("renders an accessible picture, the text alternative and the step controls", () => {
    const html = renderToStaticMarkup(<DiagramStepper activity={small} />);
    expect(html).toContain('role="img"');
    expect(html).toContain(`<desc`);
    expect(html).toContain(small.alt);
    expect(html).toContain("Read as text");
    expect(html).toContain("Yes? leads to Done (No).");
    expect(html).toContain("The whole picture");
    expect(html).toContain('data-testid="button-diagram-next"');
    expect(html).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
  });

  afterEach(cleanup);

  it("steps with buttons and the arrow keys and lights the named parts", async () => {
    const { container } = render(<DiagramStepper activity={small} />);
    const status = () => screen.getByTestId("text-diagram-step").textContent;
    const next = screen.getByTestId("button-diagram-next") as HTMLButtonElement;
    await act(async () => fireEvent.click(next));
    expect(status()).toBe("Step 1 of 3");
    expect(screen.getByRole("status").textContent).toContain("First x is set.");
    const group = screen.getByRole("group", { name: /diagram$/ });
    await act(async () => fireEvent.keyDown(group, { key: "ArrowRight" }));
    expect(status()).toBe("Step 2 of 3");
    expect(container.querySelectorAll("[data-lit]")).toHaveLength(2);
    await act(async () => fireEvent.keyDown(group, { key: "ArrowRight" }));
    await act(async () => fireEvent.keyDown(group, { key: "ArrowRight" }));
    expect(status()).toBe("Step 3 of 3");
    expect(next.disabled).toBe(true);
    await act(async () => fireEvent.keyDown(group, { key: "ArrowLeft" }));
    expect(status()).toBe("Step 2 of 3");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Restart/ })));
    expect(status()).toBe("The whole picture");
  });
});
