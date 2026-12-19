// @vitest-environment jsdom
/**
 * Step through (WI-20). The tracer program runs under the machine's CPython,
 * which stands in for the browser's Pyodide (both run the same settrace
 * events); the component is tested in jsdom with runPython mocked. Not a real
 * browser, the runner or a screen reader: the @python Playwright spec covers
 * the runner locally.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { STEP_LIMITS, STEP_MESSAGES, buildTraceProgram, parseTrace, stepSourceProblem, traceMarker, type StepTrace } from "@/lib/step-through";
import { StepThrough, recordSteps } from "@/components/step-through";
import { runPython } from "@/lib/python";

vi.mock("@/lib/python", () => ({ runPython: vi.fn() }));

const hasPython = spawnSync("python3", ["--version"]).status === 0;
const MARKER = "@@pylabs-trace-test@@";

/** Runs the tracer for `source` under CPython and returns its stdout. */
const pythonOut = (source: string, marker = MARKER) => execFileSync("python3", ["-I", "-c", buildTraceProgram(source, marker)], { encoding: "utf8" });
const trace = (source: string): StepTrace => {
  const parsed = parseTrace(pythonOut(source), MARKER);
  if (!parsed) throw new Error("trace did not parse");
  return parsed;
};
const varsAt = (step: StepTrace["steps"][number]) => Object.fromEntries(step.vars);

describe.skipIf(!hasPython)("tracer under CPython", () => {
  it("records a loop line by line with each value in order", () => {
    const result = trace("total = 0\nfor i in range(3):\n    total += i\nprint(total)\n");
    expect(result.steps.map((step) => step.line)).toEqual([1, 2, 3, 2, 3, 2, 3, 2, 4, null]);
    const totals = result.steps.filter((step) => step.line === 2).map((step) => varsAt(step).total);
    expect(totals).toEqual(["0", "0", "1", "3"]);
    expect(result.steps.at(-1)?.outputLength).toBe(2);
    expect(result).toMatchObject({ output: "3\n", stopped: null, error: null });
  });

  it("shows a function's own variables while it runs, then the caller's again", () => {
    const result = trace("def square(n):\n    r = n * n\n    return r\n\nx = square(4)\nprint(x)\n");
    const inside = result.steps.filter((step) => step.scope === "square");
    expect(inside.map((step) => step.line)).toEqual([2, 3]);
    expect(varsAt(inside[0])).toEqual({ n: "4" });
    expect(varsAt(inside[1])).toEqual({ n: "4", r: "16" });
    expect(inside[1].changed).toEqual(["r"]);
    const after = result.steps.find((step) => step.line === 6);
    expect(varsAt(after!)).toMatchObject({ square: "function square()", x: "16" });
    // Returning to the main program marks only what the call assigned there.
    expect(after!.changed).toEqual(["x"]);
  });

  it("follows a list as it changes", () => {
    const result = trace("nums = [1, 2]\nnums.append(3)\nnums[0] = 9\n");
    expect(result.steps.map((step) => varsAt(step).nums)).toEqual([undefined, "[1, 2]", "[1, 2, 3]", "[9, 2, 3]"]);
  });

  it("ends on the line that raised, with the error", () => {
    const result = trace("a = 1\nb = 0\nc = a / b\n");
    expect(result.error).toEqual({ type: "ZeroDivisionError", message: "division by zero", line: 3 });
    expect(result.steps.at(-1)).toMatchObject({ line: null });
  });

  it("stops a 1000-step loop at 300 steps", () => {
    const result = trace("n = 0\nwhile n < 1000:\n    n += 1\n");
    expect(result.steps).toHaveLength(STEP_LIMITS.steps);
    expect(result.stopped).toBe("steps");
  });

  it("stops at input() even when it is built at run time", () => {
    const result = trace("name = eval('in' + 'put')('Name? ')\nprint(name)\n");
    expect(result.stopped).toBe("input");
    expect(result.output).toBe("");
  });

  it("reports a syntax error on its line", () => {
    expect(trace("x = (1\n").error).toMatchObject({ type: "SyntaxError", line: 1 });
  });

  it("keeps printed text that looks like the result from passing as it", () => {
    const fake = `print(${JSON.stringify(`${MARKER}{"steps":[]}`)})\n`;
    const result = trace(fake);
    expect(result.output).toContain(MARKER);
    expect(result.steps.length).toBeGreaterThan(0);
  });

  it("matches the stated output of every worked example that offers Step through", () => {
    let flagged = 0;
    for (const id of ["for-loop", "while-break-continue", "functions", "function-arguments", "recursion"]) {
      const lesson = JSON.parse(readFileSync(`src/content/lessons/${id}.json`, "utf8"));
      for (const example of lesson.enriched.worked_examples) {
        if (!example.stepThrough) continue;
        flagged += 1;
        const result = trace(example.code);
        expect(result).toMatchObject({ stopped: null, error: null });
        expect(result.output.trim()).toBe(example.output.trim());
      }
    }
    expect(flagged).toBe(5);
  });
});

describe("parseTrace", () => {
  const good = { steps: [{ l: 1, f: null, s: { x: "1" }, d: [], o: 0 }, { l: null, f: null, s: {}, d: [], o: 2 }], out: "1\n", stop: null, err: null };
  const wrap = (body: unknown) => `${MARKER}${JSON.stringify(body)}\n`;

  it("reads a well-formed result", () => {
    expect(parseTrace(wrap(good), MARKER)?.steps).toHaveLength(2);
  });

  it("refuses a missing marker, bad JSON and wrong shapes", () => {
    expect(parseTrace(JSON.stringify(good), MARKER)).toBeNull();
    expect(parseTrace(`${MARKER}{not json`, MARKER)).toBeNull();
    for (const bad of [
      { ...good, steps: "steps" },
      { ...good, steps: [{ ...good.steps[0], l: "1" }] },
      { ...good, steps: [{ ...good.steps[0], s: { x: 1 } }] },
      { ...good, steps: [{ ...good.steps[0], o: -1 }] },
      { ...good, stop: "forever" },
      { ...good, err: { t: 1, m: "", l: null } },
      { ...good, out: 3 },
    ]) {
      expect(parseTrace(wrap(bad), MARKER)).toBeNull();
    }
  });

  it("refuses more steps or variables than the limits allow", () => {
    const many = { ...good, steps: Array.from({ length: STEP_LIMITS.steps + 2 }, () => good.steps[0]) };
    expect(parseTrace(wrap(many), MARKER)).toBeNull();
    const wide = { ...good, steps: [{ ...good.steps[0], s: Object.fromEntries(Array.from({ length: STEP_LIMITS.variables + 1 }, (_, i) => [`v${i}`, "1"])) }] };
    expect(parseTrace(wrap(wide), MARKER)).toBeNull();
  });
});

describe("before a run", () => {
  it("names empty, long and input() programs without running them", () => {
    expect(stepSourceProblem("  \n")).toBe("empty");
    expect(stepSourceProblem(Array.from({ length: STEP_LIMITS.lines + 1 }, (_, i) => `x = ${i}`).join("\n"))).toBe("lines");
    expect(stepSourceProblem("name = input('Name? ')")).toBe("input");
    expect(stepSourceProblem("# input() is not called here\nprint(1)")).toBeNull();
    expect(stepSourceProblem("print(len('x'))")).toBeNull();
  });

  it("uses a fresh random marker for each run", () => {
    expect(traceMarker()).not.toBe(traceMarker());
    expect(traceMarker()).toMatch(/^@@pylabs-trace-[0-9a-f]{24}@@$/);
  });

  it("keeps the content validator's line limit equal to the tracer's", () => {
    expect(readFileSync("script/validate-lessons.mjs", "utf8")).toContain(`const STEP_THROUGH_MAX_LINES = ${STEP_LIMITS.lines};`);
  });
});

describe("StepThrough", () => {
  const source = "total = 0\nfor i in range(2):\n    total += i\nprint(total)\n";
  const steps = [
    { l: 1, f: null, s: {}, d: [], o: 0 },
    { l: 2, f: null, s: { total: "0" }, d: [], o: 0 },
    { l: 3, f: null, s: { i: "0" }, d: [], o: 0 },
    { l: 4, f: null, s: { total: "1" }, d: [], o: 0 },
    { l: null, f: null, s: {}, d: [], o: 2 },
  ];

  beforeEach(() => {
    vi.mocked(runPython).mockReset();
  });
  afterEach(cleanup);

  /** The mocked runner echoes the marker the component chose. */
  const answerWith = (body: object) =>
    vi.mocked(runPython).mockImplementation(async (program: string) => {
      const marker = /"(@@pylabs-trace-[0-9a-f]+@@)"/.exec(program)?.[1] ?? "";
      return { ok: true, output: `${marker}${JSON.stringify(body)}\n`, error: null } as unknown as Awaited<ReturnType<typeof runPython>>;
    });

  it("moves with Next, Back and the arrow keys and marks what changed", async () => {
    answerWith({ steps, out: "1\n", stop: null, err: null });
    render(<StepThrough source={source} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("text-step-position").textContent).toBe("Step 1 of 5: line 1"));
    fireEvent.click(screen.getByTestId("button-step-next"));
    expect(screen.getByTestId("text-step-position").textContent).toBe("Step 2 of 5: line 2");
    expect(screen.getByTestId("step-current-line").getAttribute("aria-current")).toBe("step");
    // WP-22: the code is coloured with the editor's token classes.
    expect(screen.getByRole("list", { name: "Your code" }).querySelector("[class^='cm-']")).not.toBeNull();
    expect(screen.getByTestId("row-step-var-total").textContent).toContain("(changed)");
    fireEvent.keyDown(screen.getByTestId("step-through"), { key: "ArrowRight" });
    fireEvent.keyDown(screen.getByTestId("step-through"), { key: "ArrowRight" });
    expect(screen.getByTestId("row-step-var-total").textContent).toContain("1");
    fireEvent.keyDown(screen.getByTestId("step-through"), { key: "ArrowLeft" });
    expect(screen.getByTestId("text-step-position").textContent).toBe("Step 3 of 5: line 3");
    fireEvent.click(screen.getByTestId("button-step-back"));
    fireEvent.click(screen.getByTestId("button-step-back"));
    expect(screen.getByTestId("button-step-back")).toHaveProperty("disabled", true);
  });

  it("shows the friendly line when the program was stopped at 300 steps", async () => {
    answerWith({ steps, out: "1\n", stop: "steps", err: null });
    render(<StepThrough source={source} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("input-step-slider")).toBeTruthy());
    fireEvent.change(screen.getByTestId("input-step-slider"), { target: { value: "5" } });
    expect(screen.getByTestId("text-step-stopped").textContent).toContain(STEP_MESSAGES.steps);
  });

  it("explains input() without running anything", async () => {
    render(<StepThrough source={"name = input('Name? ')\n"} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("text-step-error").textContent).toBe(STEP_MESSAGES.input));
    expect(runPython).not.toHaveBeenCalled();
  });

  it("refuses output that the runner did not mark", async () => {
    vi.mocked(runPython).mockResolvedValue({ ok: true, output: `@@pylabs-trace-000000000000000000000000@@${JSON.stringify({ steps, out: "", stop: null, err: null })}`, error: null } as unknown as Awaited<ReturnType<typeof runPython>>);
    const recording = await recordSteps(source);
    expect(recording.state).toBe("failed");
  });

  it("closes with the Close button", async () => {
    answerWith({ steps, out: "1\n", stop: null, err: null });
    const onClose = vi.fn();
    render(<StepThrough source={source} onClose={onClose} />);
    fireEvent.click(screen.getByTestId("button-close-step-through"));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
