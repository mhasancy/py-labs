// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/lab" }));
vi.mock("@/app/actions/learn", () => ({ revealExerciseHint: vi.fn(), revealExerciseSolution: vi.fn() }));

const runPython = vi.fn();
const gradeExercise = vi.fn();
vi.mock("@/lib/python", () => ({
  runPython: (...args: unknown[]) => runPython(...args),
  gradeExercise: (...args: unknown[]) => gradeExercise(...args),
  isPythonPrepared: () => true,
  onRuntimeState: () => () => undefined,
  prewarmPython: () => undefined,
}));

const NAME_ERROR = 'Traceback (most recent call last):\n  File "your code", line 1, in <module>\nNameError: name \'score\' is not defined';

beforeEach(() => {
  runPython.mockReset();
  gradeExercise.mockReset();
});
afterEach(cleanup);

describe("error help under a failed Run (WI-11)", () => {
  it("shows a closed 'What does this mean?' panel when a Try it card fails", async () => {
    runPython.mockResolvedValue({ ok: false, output: "", error: NAME_ERROR, errorLine: 1 });
    const { CodeCard } = await import("@/components/code");
    render(<CodeCard code="print(score)" />);
    fireEvent.click(screen.getByTestId("button-run"));
    const help = await screen.findByTestId("error-help");
    expect(help.getAttribute("data-kind")).toBe("NameError");
    expect(help.hasAttribute("open")).toBe(false);
    expect(help.textContent).toContain("What does this mean?");
    expect(help.textContent).toContain("Python does not know this name yet");
    // Python's own message stays above the help.
    const output = screen.getByTestId("text-output");
    expect(output.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(output.textContent).toContain("NameError");
  });

  it("shows no help when the Run succeeds", async () => {
    runPython.mockResolvedValue({ ok: true, output: "42\n", error: "", errorLine: null });
    const { CodeCard } = await import("@/components/code");
    render(<CodeCard code="print(42)" />);
    fireEvent.click(screen.getByTestId("button-run"));
    await waitFor(() => expect(screen.getByTestId("text-output").textContent).toContain("42"));
    expect(screen.queryByTestId("error-help")).toBeNull();
  });

  it("shows no help when the Run is stopped", async () => {
    runPython.mockResolvedValue({ ok: false, output: "", error: "Execution stopped.", errorLine: null, cancelled: true });
    const { CodeCard } = await import("@/components/code");
    render(<CodeCard code="while True: pass" />);
    fireEvent.click(screen.getByTestId("button-run"));
    await waitFor(() => expect(runPython).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId("button-run").textContent).toContain("Run"));
    expect(screen.queryByTestId("error-help")).toBeNull();
  });

  it("explains an empty input box on a card that calls input()", async () => {
    runPython.mockResolvedValue({
      ok: false,
      output: "Name? ",
      error: 'Traceback (most recent call last):\n  File "your code", line 1, in <module>\nEOFError: EOF when reading a line',
      errorLine: 1,
    });
    const { CodeCard } = await import("@/components/code");
    render(<CodeCard code={'name = input("Name? ")'} />);
    fireEvent.click(screen.getByTestId("button-run"));
    const help = await screen.findByTestId("error-help");
    expect(help.textContent).toContain("This program asks for input");
    expect(help.textContent).toContain("Type one answer per line in the Input for input() box, then press Run again.");
  });

  it("shows the help in the Lab when the learner's code raises an error", async () => {
    gradeExercise.mockResolvedValue({
      passed: false,
      output: "",
      message: "Your code raised an error before the checks could run.",
      errorLine: 1,
      error: NAME_ERROR,
    });
    const { ExerciseCard } = await import("@/components/code");
    const exercise = { starter: "print(score)", tests: "assert True", hintCount: 0 } as never;
    render(<ExerciseCard exercise={exercise} exerciseId="ex-1" passed={false} onResult={() => undefined} />);
    fireEvent.click(screen.getByTestId("button-check"));
    const help = await screen.findByTestId("error-help");
    expect(help.textContent).toContain("Python said: NameError: name 'score' is not defined");
    expect(help.textContent).toContain("Check the spelling, or create the variable first.");
  });

  it("shows no help in the Lab when a check fails without an error", async () => {
    gradeExercise.mockResolvedValue({ passed: false, output: "1\n", message: "Print 2, not 1.", errorLine: null });
    const { ExerciseCard } = await import("@/components/code");
    const exercise = { starter: "print(1)", tests: "assert False, 'Print 2, not 1.'", hintCount: 0 } as never;
    render(<ExerciseCard exercise={exercise} exerciseId="ex-2" passed={false} onResult={() => undefined} />);
    fireEvent.click(screen.getByTestId("button-check"));
    await screen.findByText("Print 2, not 1.");
    expect(screen.queryByTestId("error-help")).toBeNull();
  });
});
