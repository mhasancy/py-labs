// @vitest-environment jsdom
/**
 * Enter after a line keeps the right indent in the pylabs-python editor mode.
 * A one-line string with mismatched quotes, as in print("Comes later'), never
 * ends, so the bracket before it never closed and every later line lined up
 * under it (10 spaces after `else :` on the live Playground, 2026-12-14).
 * Runs the real vendored CodeMirror 5 and Python mode.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vite-plus/test";
import { definePythonMode, PYTHON_MODE } from "@/lib/editor";

type Stream = { pos: number; start: number; eol: () => boolean };
type Mode = { token: (stream: Stream, state: unknown) => string | null; indent: (state: unknown, textAfter: string) => number; blankLine?: (state: unknown) => void };
type CM = {
  getMode: (config: unknown, name: string) => Mode;
  startState: (mode: Mode) => unknown;
  StringStream: new (line: string, tabSize: number) => Stream;
};

function load(path: string) {
  // UMD files: with no module system they attach to the global CodeMirror.
  new Function("module", "exports", "define", readFileSync(path, "utf8"))(undefined, undefined, undefined);
}

let cm: CM;
beforeAll(() => {
  load("public/codemirror/5.65.16/lib/codemirror.js");
  load("public/codemirror/5.65.16/mode/python/python.js");
  cm = (window as unknown as { CodeMirror: CM }).CodeMirror;
  definePythonMode(cm as never);
});

/** The indent the mode gives a new line typed after `source`. */
function indentAfter(source: string): number {
  const mode = cm.getMode({ indentUnit: 4 }, PYTHON_MODE);
  const state = cm.startState(mode);
  for (const line of source.split("\n")) {
    if (line === "") { mode.blankLine?.(state); continue; }
    const stream = new cm.StringStream(line, 4);
    while (!stream.eol()) {
      mode.token(stream, state);
      stream.start = stream.pos;
    }
  }
  return mode.indent(state, "");
}

const PROGRAM = `storedLetter = "g"
letter = input("Input a letter ")
letter = letter.lower()

if letter > storedLetter:
    print("Comes later')
elif letter < storedLetter:
    print("Comes earlier')
else :`;

describe("pylabs-python indent", () => {
  it("indents one level after else, even after a string with mismatched quotes", () => {
    expect(indentAfter(PROGRAM)).toBe(4);
  });
  it("indents one level after else when the quotes match", () => {
    expect(indentAfter(PROGRAM.replaceAll("')", '")'))).toBe(4);
  });
  it("still lines up under an open bracket that is really open", () => {
    expect(indentAfter("total = sum([1, 2,")).toBe("total = sum([".length);
  });
  it("keeps a bracket open across a string that ends properly", () => {
    expect(indentAfter('print("a",')).toBe("print(".length);
  });
  it("is back at the left edge after a triple-quoted string inside a call", () => {
    expect(indentAfter('print("""hello\nworld""")\nx = 1')).toBe(0);
  });
});
