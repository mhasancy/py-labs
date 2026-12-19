import { describe, expect, it } from "vite-plus/test";
import { addIndentGuides, type CmEditor, type CmOverlay } from "@/lib/editor";

/** A minimal CodeMirror 5 StringStream for one line. */
function stream(line: string) {
  return {
    string: line, pos: 0,
    sol() { return this.pos === 0; },
    eol() { return this.pos >= this.string.length; },
    current() { return ""; },
    peek() { return this.string.charAt(this.pos) || undefined; },
    next() { return this.string.charAt(this.pos++) || undefined; },
    skipToEnd() { this.pos = this.string.length; },
    match(pattern: string | RegExp) {
      const rest = this.string.slice(this.pos);
      if (typeof pattern === "string") {
        if (!rest.startsWith(pattern)) return null;
        this.pos += pattern.length;
        return true;
      }
      const found = rest.match(pattern);
      if (!found || found.index !== 0) return null;
      this.pos += found[0].length;
      return found;
    },
  };
}

function styles(overlay: CmOverlay, line: string): (string | null)[] {
  const s = stream(line);
  const out: (string | null)[] = [];
  while (!s.eol()) {
    const before = s.pos;
    out.push(overlay.token(s as never));
    expect(s.pos, "an overlay must move forward on every call").toBeGreaterThan(before);
  }
  return out;
}

describe("editor indent guides", () => {
  it("adds a stateless overlay, which CodeMirror 5 requires", () => {
    let added: CmOverlay | undefined;
    addIndentGuides({ addOverlay: (mode: CmOverlay) => { added = mode; } } as unknown as CmEditor);
    expect(added).toBeDefined();
    // CodeMirror 5 throws "Overlays may not be stateful" for a startState, and the editor never starts.
    expect("startState" in added!).toBe(false);
    expect(styles(added!, "        print(x)")).toEqual(["indent-guide", "indent-guide", null]);
    expect(styles(added!, "\tif x:")).toEqual(["indent-guide", null]);
    expect(styles(added!, "  x = 1")).toEqual([null, null]);
    expect(styles(added!, "x = '    '")).toEqual([null]);
  });
  it("never stops the editor when the overlay is refused", () => {
    expect(() => addIndentGuides({ addOverlay: () => { throw new Error("refused"); } } as unknown as CmEditor)).not.toThrow();
  });
});
