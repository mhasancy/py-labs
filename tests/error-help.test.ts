import { describe, expect, it } from "vitest";
import { errorKind, explainError } from "@/lib/error-help";

const traceback = (last: string) =>
  `Traceback (most recent call last):\n  File "your code", line 3, in <module>\n${last}`;

describe("explainError (WI-11)", () => {
  const cases: [string, string, string][] = [
    ["SyntaxError", "SyntaxError: expected ':'", "Python could not read this line"],
    ["IndentationError", "IndentationError: unexpected indent", "The spaces at the start of a line are off"],
    ["NameError", "NameError: name 'score' is not defined", "Python does not know this name yet"],
    ["TypeError", "TypeError: can only concatenate str (not \"int\") to str", "These two values do not work together"],
    ["ValueError", "ValueError: invalid literal for int() with base 10: 'hello'", "The type is right but the value is not"],
    ["ZeroDivisionError", "ZeroDivisionError: division by zero", "You divided by zero"],
    ["IndexError", "IndexError: list index out of range", "That position is not in the list"],
    ["KeyError", "KeyError: 'age'", "That key is not in the dictionary"],
    ["AttributeError", "AttributeError: 'int' object has no attribute 'upper'", "This value does not have that method"],
    ["ModuleNotFoundError", "ModuleNotFoundError: No module named 'numpie'", "Python cannot find that module"],
    ["EOFError", "EOFError: EOF when reading a line", "This program asks for input"],
    ["RecursionError", "RecursionError: maximum recursion depth exceeded", "The function called itself too many times"],
    ["FileNotFoundError", "FileNotFoundError: [Errno 44] No such file or directory: 'notes.txt'", "That file is not there"],
  ];

  it.each(cases)("explains %s in plain words", (kind, last, title) => {
    const help = explainError(traceback(last));
    expect(help).toMatchObject({ kind, title });
    expect(help?.text.length).toBeGreaterThan(0);
    expect(help?.tip.length).toBeGreaterThan(0);
  });

  it("gives the EOFError help with the input tip from the copy bank", () => {
    const help = explainError(traceback("EOFError: EOF when reading a line"));
    expect(`${help?.title}. ${help?.tip}`).toBe("This program asks for input. Type one answer per line in the Input for input() box, then press Run again.");
  });

  it("puts Python's suggested name in the NameError tip", () => {
    const help = explainError(traceback("NameError: name 'scroe' is not defined. Did you mean: 'score'?"));
    expect(help?.tip).toBe("Check the spelling, or create the variable first. Python suggests score.");
    expect(explainError(traceback("NameError: name 'score' is not defined"))?.tip).toBe(
      "Check the spelling, or create the variable first.",
    );
  });

  it("returns the time limit entry for a run that ran out of time", () => {
    expect(explainError("Execution exceeded its active time limit.", { timedOut: true })).toMatchObject({
      kind: "time limit",
      title: "The program took too long",
    });
    expect(explainError("Execution timed out (5 second active execution limit).", { timedOut: true })?.kind).toBe("time limit");
  });

  it("does not blame a slow program when Python itself was slow to start or input waited", () => {
    expect(explainError("Python startup timed out. Check the runner connection and try again.", { timedOut: true })).toBeNull();
    expect(explainError("Input wait timed out. Run again when ready.", { timedOut: true })).toBeNull();
  });

  it("treats unavailable input as the input help", () => {
    expect(explainError("Interactive input is not available in this browser.", { inputUnavailable: true })?.kind).toBe("EOFError");
  });

  it("returns null for an error it has no copy for", () => {
    expect(explainError(traceback("UnicodeDecodeError: 'utf-8' codec can't decode byte"))).toBeNull();
    expect(explainError(traceback("StopIteration"))).toBeNull();
    expect(explainError("Python could not start.")).toBeNull();
    expect(explainError("")).toBeNull();
  });

  it("reads the last error when a traceback holds two", () => {
    const two = [
      "Traceback (most recent call last):",
      '  File "your code", line 2, in <module>',
      "KeyError: 'age'",
      "",
      "During handling of the above exception, another exception occurred:",
      "",
      "Traceback (most recent call last):",
      '  File "your code", line 4, in <module>',
      "ZeroDivisionError: division by zero",
    ].join("\n");
    expect(errorKind(two)).toBe("ZeroDivisionError");
    expect(explainError(two)?.kind).toBe("ZeroDivisionError");
  });

  it("keeps the copy free of em dashes", () => {
    for (const [, last] of cases) {
      const help = explainError(traceback(last));
      expect(`${help?.title}${help?.text}${help?.tip}`).not.toContain(String.fromCharCode(0x2014));
    }
  });
});
