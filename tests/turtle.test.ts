import { describe, expect, it } from "vite-plus/test";
import { cleanTurtleTraceback, safeTurtleColor, splitTurtleOutput, TURTLE_MARK, TURTLE_WRAPPER_LINE, usesTurtle, wrapTurtleSource } from "@/lib/turtle";
import { partialLine, turtleBounds, turtleTimeline } from "@/components/turtle-canvas";

const drawing = { v: 1, bg: "white", shapes: [["l", "red", 2, [[0, 0], [50, 0], [50, 50]]], ["f", "url(https://example.com/x)", [[0, 0], [10, 0], [10, 10]]], ["d", 5, 5, 10, "blue"], ["t", 0, 0, "hi", "black", "center", 14]], turtles: [[50, 50, 90]], capped: false };
const marked = `${TURTLE_MARK}${JSON.stringify(drawing)}\n`;

describe("turtle in the Playground", () => {
  it("knows a program that imports turtle", () => {
    expect(usesTurtle("import turtle\nt = turtle.Turtle()")).toBe(true);
    expect(usesTurtle("from turtle import *")).toBe(true);
    expect(usesTurtle("  import turtle")).toBe(true);
    expect(usesTurtle("print('import turtle')")).toBe(false);
    expect(usesTurtle("import turtles")).toBe(false);
  });

  it("runs the learner's code on its own, compiled as <exec>, on the wrapper line", () => {
    const source = 'print("a \\"quoted\\" line")\nimport turtle';
    const lines = wrapTurtleSource(source).split("\n");
    expect(lines[TURTLE_WRAPPER_LINE - 1]).toBe(`    exec(compile(${JSON.stringify(source)}, "<exec>", "exec"), {"__name__": "__main__"})`);
    expect(lines[TURTLE_WRAPPER_LINE]).toBe("finally:");
    expect(wrapTurtleSource(source)).toContain('_pylabs_sys.modules["turtle"] = _pylabs_turtle');
  });

  it("takes the marked line out of the output and reads the drawing", () => {
    const { text, drawing: read } = splitTurtleOutput(`hello\n\n${marked}`);
    expect(text).toBe("hello\n");
    expect(read?.shapes.map((shape) => shape.kind)).toEqual(["line", "fill", "dot", "text"]);
    expect(read?.turtles).toEqual([[50, 50, 90]]);
  });

  it("leaves output without a drawing alone, and hides a half-streamed mark", () => {
    expect(splitTurtleOutput("just text\n")).toEqual({ text: "just text\n", drawing: null });
    expect(splitTurtleOutput(`hello\n${TURTLE_MARK}{"v":1,"sha`)).toEqual({ text: "hello", drawing: null });
    expect(splitTurtleOutput(`hello\n${TURTLE_MARK}not json\n`).drawing).toBeNull();
  });

  it("lets a program use only plain colours, never a link", () => {
    const read = splitTurtleOutput(marked).drawing!;
    expect(read.shapes[1]).toMatchObject({ kind: "fill", color: "black" });
    expect(safeTurtleColor("Red")).toBe("red");
    expect(safeTurtleColor("#ff8800")).toBe("#ff8800");
    expect(safeTurtleColor("rgb(1,2,3)")).toBe("rgb(1,2,3)");
    expect(safeTurtleColor("url(#x)", "black")).toBe("black");
    expect(safeTurtleColor("red;stroke:url(x)", "black")).toBe("black");
  });

  it("shows the learner's frames only in an error", () => {
    const error = [
      "Traceback (most recent call last):",
      `  File "your code", line ${TURTLE_WRAPPER_LINE}, in <module>`,
      '    exec(compile("...", "<exec>", "exec"), {"__name__": "__main__"})',
      "    ~~~~^^^^^",
      '  File "your code", line 3, in <module>',
      '  File "<turtle>", line 160, in color',
      '  File "<turtle>", line 18, in _color',
      "TypeError: a colour is a name like 'red' or three numbers (r, g, b)",
    ].join("\n");
    expect(cleanTurtleTraceback(error)).toBe([
      "Traceback (most recent call last):",
      '  File "your code", line 3, in <module>',
      "TypeError: a colour is a name like 'red' or three numbers (r, g, b)",
    ].join("\n"));
  });

  it("fits the whole drawing in view, with y pointing up", () => {
    const read = splitTurtleOutput(marked).drawing!;
    const box = turtleBounds(read);
    expect(box.x).toBeLessThan(-100);
    expect(box.y).toBeLessThan(-100);
    expect(box.width).toBeGreaterThan(200);
    const far = turtleBounds({ ...read, shapes: [{ kind: "line", color: "black", width: 1, points: [[0, 0], [0, 500]] }] });
    expect(far.y).toBeLessThanOrEqual(-500);
  });

  it("centres the view on the drawing, not on the turtle's starting point", () => {
    // A star drawn from the origin lies to the right of it; the view's middle is the star's middle.
    const star = { background: "white", shapes: [{ kind: "line" as const, color: "orange", width: 1, points: [[0, 0], [150, 0], [28.6, -88.2], [75, 54.5], [121.4, -88.2], [0, 0]] as [number, number][] }], turtles: [[0, 0, 0]] as [number, number, number][], capped: false };
    const box = turtleBounds(star);
    expect(box.x + box.width / 2).toBeCloseTo(75, 5);
    expect(-(box.y + box.height / 2)).toBeCloseTo((54.5 - 88.2) / 2, 5);
  });

  it("draws a line a piece at a time along its length", () => {
    const line: [number, number][] = [[0, 0], [100, 0], [100, 50]];
    const shapes = [
      { kind: "line" as const, color: "black", width: 1, points: line },
      { kind: "dot" as const, color: "red", size: 5, x: 100, y: 50 },
    ];
    expect(turtleTimeline(shapes)).toEqual({ starts: [0, 150], total: 150 });
    expect(partialLine(line, 50)).toEqual({ points: [[0, 0], [50, 0]], heading: 0 });
    expect(partialLine(line, 125)).toEqual({ points: [[0, 0], [100, 0], [100, 25]], heading: 90 });
  });
});
