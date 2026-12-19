// @vitest-environment jsdom
/**
 * The Playground editor starts with the real vendored CodeMirror 5: the
 * pylabs-python mode with bracket colours and the indent-guide overlay. On
 * 2026-12-19 a stateful overlay made CodeMirror throw, the editor never
 * started and the Playground showed plain code with no colours or line numbers.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vite-plus/test";
import { addIndentGuides, definePythonMode, PYTHON_MODE, type CmEditor } from "@/lib/editor";

type Token = { string: string; type: string | null };
type Editor = CmEditor & { getLineTokens: (line: number) => Token[] };
type CM = ((host: HTMLElement, options: Record<string, unknown>) => Editor) & { defineMode: unknown };

function load(path: string) {
  new Function("module", "exports", "define", readFileSync(path, "utf8"))(undefined, undefined, undefined);
}

let cm: CM;
beforeAll(() => {
  // jsdom has no layout; CodeMirror only needs these to exist.
  document.createRange = () => ({ setStart() {}, setEnd() {}, getBoundingClientRect: () => ({ right: 0 }), getClientRects: () => ({ length: 0 }) }) as unknown as Range;
  load("public/codemirror/5.65.16/lib/codemirror.js");
  load("public/codemirror/5.65.16/mode/python/python.js");
  cm = (window as unknown as { CodeMirror: CM }).CodeMirror;
  definePythonMode(cm as never);
});

describe("the Playground editor on real CodeMirror", () => {
  it("starts with the indent guides and colours each kind of bracket", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const editor = cm(host, { value: "def f(a):\n    return [a, {1: (a)}]\n", mode: PYTHON_MODE, lineNumbers: true });
    // CodeMirror itself must take the overlay: addIndentGuides hides a refusal, so watch the real call.
    const real = editor.addOverlay!.bind(editor);
    let refused: unknown = null;
    editor.addOverlay = (mode) => { try { real(mode); } catch (error) { refused = error; throw error; } };
    addIndentGuides(editor);
    expect(refused).toBeNull();
    const tokens = editor.getLineTokens(1).filter((token) => token.string.trim());
    const kind = (text: string) => tokens.filter((token) => token.string === text).map((token) => token.type);
    expect(kind("[")).toEqual(["bracket-square"]);
    expect(kind("{")).toEqual(["bracket-curly"]);
    expect(kind("(")).toEqual(["bracket-round"]);
    expect(kind(")")).toEqual(["bracket-round"]);
    expect(tokens.find((token) => token.string === "return")?.type).toBe("keyword");
  });
});
